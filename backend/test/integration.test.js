// Runs against a real PostgreSQL when TEST_DATABASE_URL is set (see CI). The AI provider is mocked.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DATABASE_URL = process.env.TEST_DATABASE_URL;
const SECRET = "integration-test-secret-0123456789abcdef";

test("API integration", { skip: !DATABASE_URL && "TEST_DATABASE_URL not set", timeout: 60000 }, async (t) => {
  const { default: pg } = await import("pg");
  const { default: jwt } = await import("jsonwebtoken");
  const { activatePaidSession } = await import("../src/lib/billing.js");
  const db = new pg.Pool({ connectionString: DATABASE_URL });
  t.after(() => db.end());
  await db.query(await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"));

  let aiStatus = 200, aiText = "ok";
  const ai = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => { res.writeHead(aiStatus, { "Content-Type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content: aiText } }] })); });
  });
  await new Promise(r => ai.listen(0, "127.0.0.1", r));
  t.after(() => ai.close());

  const port = 18787;
  const server = spawn(process.execPath, [fileURLToPath(new URL("../src/server.js", import.meta.url))], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, NODE_ENV: "test", PORT: String(port), DATABASE_URL, JWT_SECRET: SECRET, EMAIL_VERIFICATION_REQUIRED: "false", FREE_MONTHLY_AI_REQUESTS: "4", AI_PROVIDER: "openai-compatible", AI_BASE_URL: `http://127.0.0.1:${ai.address().port}`, AI_API_KEY: "test", AI_MODEL: "test", CORS_ORIGINS: "http://localhost:5173" }
  });
  t.after(() => server.kill());
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) { try { await fetch(base + "/health"); break; } catch { await new Promise(r => setTimeout(r, 100)); } }

  let token;
  const call = async (path, { method = "GET", body, headers = {}, auth = token } = {}) => {
    const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: "Bearer " + auth } : {}), ...headers }, body: typeof body === "string" ? body : body && JSON.stringify(body) });
    return { status: res.status, headers: res.headers, data: await res.json().catch(() => null) };
  };
  const email = `it-${Date.now()}@example.com`;
  const registered = await call("/v1/auth/register", { method: "POST", body: { email, password: "a-long-password" } });
  assert.equal(registered.status, 201);
  token = registered.data.token;
  const userId = registered.data.user.id;
  const used = async () => (await call("/v1/account/usage")).data.used;

  await t.test("portal can delete across origins, unknown origins get 403", async () => {
    const preflight = await call("/v1/library/analyses/x", { method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "DELETE" } });
    assert.match(preflight.headers.get("access-control-allow-methods"), /DELETE/);
    assert.equal((await call("/health", { headers: { Origin: "https://evil.example" } })).status, 403);
  });
  await t.test("bad ids and bad JSON are client errors", async () => {
    assert.equal((await call("/v1/library/analyses/not-a-uuid", { method: "DELETE" })).status, 404);
    assert.equal((await call("/v1/library/collections", { method: "POST", body: "{oops" })).status, 400);
  });
  await t.test("a failed AI call does not consume quota", async () => {
    aiStatus = 500;
    const failed = await call("/v1/page/reviews", { method: "POST", body: { reviews: [{ text: "Good" }] } });
    assert.equal(failed.status, 502);
    assert.equal(await used(), 0);
    aiStatus = 200;
  });
  await t.test("large page signals are trimmed, not rejected", async () => {
    aiText = '{"summary":"s","records":[]}';
    const links = Array.from({ length: 100 }, (_, i) => ({ label: "x".repeat(250), url: "https://example.com/" + i }));
    const res = await call("/v1/page/extract", { method: "POST", body: { url: "https://example.com", content: "word ".repeat(20), signals: { links, lists: [Array(80).fill("y".repeat(300))] } } });
    assert.equal(res.status, 200);
  });
  await t.test("AI cleanup removes duplicates", async () => {
    aiText = '{"summary":"s","records":[{"a":" x "},{"a":"x"}]}';
    const res = await call("/v1/page/transform", { method: "POST", body: { operation: "clean", records: [{ a: " x " }, { a: "x" }] } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.data.transformation.records, [{ a: "x" }]);
  });
  await t.test("free quota is enforced", async () => {
    aiText = "summary";
    const body = { method: "POST", body: { reviews: [{ rating: 5, text: "Good" }] } };
    assert.equal((await call("/v1/page/reviews", body)).status, 200);
    assert.equal((await call("/v1/page/reviews", body)).status, 200);
    assert.equal((await call("/v1/page/reviews", body)).status, 429);
  });
  await t.test("renewal keeps remaining days and lower plans are refused", async () => {
    const pay = async (plan) => {
      const { rows } = await db.query("INSERT INTO checkout_payments(user_id,plan,external_session_id,amount_xof,status) VALUES($1,$2,gen_random_uuid(),100,'pending') RETURNING id,plan,external_session_id", [userId, plan]);
      const client = await db.connect();
      try { await client.query("BEGIN"); const end = await activatePaidSession(client, rows[0], userId); await client.query("COMMIT"); return end; }
      finally { client.release(); }
    };
    const first = await pay("business");
    const second = await pay("business");
    assert.ok(second - first > 29 * 86400000);
    assert.equal((await call("/v1/account/usage")).data.plan, "business");
    assert.equal((await call("/v1/billing/checkout", { method: "POST", body: { plan: "pro" } })).status, 409);
  });
  await t.test("Google connection must be confirmed by the account that started it", async () => {
    const pending = sub => jwt.sign({ sub, purpose: "google-sheets-pending", token: "encrypted" }, SECRET, { issuer: "webintel-ai", expiresIn: "5m" });
    assert.equal((await call("/v1/integrations/google/confirm", { method: "POST", body: { pending: pending("00000000-0000-0000-0000-000000000000") } })).status, 403);
    assert.equal((await call("/v1/integrations/google/confirm", { method: "POST", body: { pending: pending(userId) } })).status, 200);
    assert.equal((await call("/v1/account/usage", { auth: pending(userId) })).status, 401);
  });
});

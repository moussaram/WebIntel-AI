import test from "node:test";
import assert from "node:assert/strict";
import { generateAI } from "../src/lib/ai.js";

const originalEnv = {
  AI_PROVIDER: process.env.AI_PROVIDER,
  AI_API_KEY: process.env.AI_API_KEY,
  AI_MODEL: process.env.AI_MODEL,
  AI_MAX_OUTPUT_TOKENS: process.env.AI_MAX_OUTPUT_TOKENS,
  AI_BASE_URL: process.env.AI_BASE_URL
};

function setGoogleEnv() {
  process.env.AI_PROVIDER = "google-ai-studio";
  process.env.AI_API_KEY = "test-key";
  process.env.AI_MODEL = "gemini-test";
  process.env.AI_MAX_OUTPUT_TOKENS = "777";
  delete process.env.AI_BASE_URL;
}

test("Google AI Studio request maps system/user roles and returns candidate text", async (t) => {
  setGoogleEnv();
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), options, body: JSON.parse(options.body) };
    return { ok: true, status: 200, json: async () => ({
      candidates: [{ content: { parts: [{ text: "  Gemini answer  " }] } }]
    }) };
  };

  const answer = await generateAI([
    { role: "system", content: "system instruction" },
    { role: "user", content: "question" },
    { role: "assistant", content: "previous answer" }
  ], { temperature: 0.1 });

  assert.equal(answer, "Gemini answer");
  assert.match(captured.url, /models\/gemini-test:generateContent/);
  assert.equal(captured.options.headers["x-goog-api-key"], "test-key");
  assert.deepEqual(captured.body.systemInstruction.parts, [{ text: "system instruction" }]);
  assert.deepEqual(captured.body.contents.map((item) => item.role), ["user", "model"]);
  assert.equal(captured.body.generationConfig.temperature, 0.1);
  assert.equal(captured.body.generationConfig.maxOutputTokens, 777);
});

test("Google provider reports rate limiting as HTTP 429", async (t) => {
  setGoogleEnv();
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => ({ ok: false, status: 429 });
  await assert.rejects(generateAI([{ role: "user", content: "question" }]), (error) => error.status === 429);
});

test("Google provider treats empty or safety-blocked output as an upstream error", async (t) => {
  setGoogleEnv();
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ candidates: [] }) });
  await assert.rejects(generateAI([{ role: "user", content: "question" }]), (error) => error.status === 502);
});

test("Google provider fails safely when API credentials are absent", async () => {
  setGoogleEnv();
  delete process.env.AI_API_KEY;
  await assert.rejects(generateAI([{ role: "user", content: "question" }]), (error) => error.status === 503);
});

test.after(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

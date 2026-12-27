const crypto = require("node:crypto");

const sign = (body, secret) => crypto.createHmac("sha256", secret).update(body).digest("base64url");

function makeKey(email, expires, secret) {
  const body = Buffer.from(JSON.stringify({ email, expires })).toString("base64url");
  return body + "." + sign(body, secret);
}

function readKey(key, secret) {
  const [body, signature] = String(key).split(".");
  if (!body || !signature) return null;
  const a = Buffer.from(signature), b = Buffer.from(sign(body, secret));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const data = JSON.parse(Buffer.from(body, "base64url"));
  return data.expires > Date.now() ? data : null;
}

module.exports = { makeKey, readKey };

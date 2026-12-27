// Usage: LICENSE_SECRET=... node make-key.js client@example.com 1   (months)
const { makeKey } = require("./keys");
const [email, months = "1"] = process.argv.slice(2);
const secret = process.env.LICENSE_SECRET;
if (!email || !secret || secret.length < 32) { console.error("Need an email and LICENSE_SECRET (32+ characters)."); process.exit(1); }
const expires = new Date();
expires.setMonth(expires.getMonth() + Number(months));
console.log(makeKey(email, expires.getTime(), secret));

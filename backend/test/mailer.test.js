import test from "node:test";
import assert from "node:assert/strict";
import {mailConfigured} from "../src/lib/mailer.js";

test("mailer requires SMTP host, port and sender",()=>{delete process.env.SMTP_HOST;delete process.env.SMTP_PORT;delete process.env.EMAIL_FROM;assert.equal(mailConfigured(),false);});
test("mailer reports configured when required SMTP settings exist",()=>{process.env.SMTP_HOST="smtp.example.test";process.env.SMTP_PORT="587";process.env.EMAIL_FROM="WebIntel AI <noreply@example.test>";assert.equal(mailConfigured(),true);delete process.env.SMTP_HOST;delete process.env.SMTP_PORT;delete process.env.EMAIL_FROM;});

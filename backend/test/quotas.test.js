import test from "node:test";
import assert from "node:assert/strict";
import { monthlyLimit } from "../src/lib/quotas.js";
test("free plan limit is configurable and defaults to 25",()=>{delete process.env.FREE_MONTHLY_AI_REQUESTS;assert.equal(monthlyLimit("free"),25);});
test("pro plan limit is configurable and defaults to 1000",()=>{delete process.env.PRO_MONTHLY_AI_REQUESTS;assert.equal(monthlyLimit("pro"),1000);});
test("quota env settings are respected",()=>{process.env.FREE_MONTHLY_AI_REQUESTS="8";assert.equal(monthlyLimit("free"),8);delete process.env.FREE_MONTHLY_AI_REQUESTS;});

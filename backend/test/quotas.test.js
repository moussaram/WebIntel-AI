import test from "node:test";
import assert from "node:assert/strict";
import { monthlyLimit } from "../src/lib/quotas.js";
test("free plan limit defaults to 10",()=>{delete process.env.FREE_MONTHLY_AI_REQUESTS;assert.equal(monthlyLimit("free"),10);});
test("pro plan limit defaults to 1000",()=>{delete process.env.PRO_MONTHLY_AI_REQUESTS;assert.equal(monthlyLimit("pro"),1000);});
test("business plan limit defaults to 5000",()=>{delete process.env.BUSINESS_MONTHLY_AI_REQUESTS;assert.equal(monthlyLimit("business"),5000);});
test("quota env settings are respected",()=>{process.env.FREE_MONTHLY_AI_REQUESTS="8";process.env.PRO_MONTHLY_AI_REQUESTS="1200";process.env.BUSINESS_MONTHLY_AI_REQUESTS="9000";assert.equal(monthlyLimit("free"),8);assert.equal(monthlyLimit("pro"),1200);assert.equal(monthlyLimit("business"),9000);delete process.env.FREE_MONTHLY_AI_REQUESTS;delete process.env.PRO_MONTHLY_AI_REQUESTS;delete process.env.BUSINESS_MONTHLY_AI_REQUESTS;});

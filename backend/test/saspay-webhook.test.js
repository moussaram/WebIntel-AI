import test from "node:test";import assert from "node:assert/strict";import crypto from "node:crypto";import {verifySasPaySignature} from "../src/lib/saspay-webhook.js";
const secret="test-signing-secret";const body=Buffer.from(JSON.stringify({event:"transaction.success",data:{id:"txn-test"}}));const timestamp=String(Math.floor(Date.now()/1000));const signature=crypto.createHmac("sha256",secret).update(timestamp+"."+body.toString("utf8")).digest("hex");
test("accepts valid timestamped body signature",()=>assert.equal(verifySasPaySignature({rawBody:body,signature,timestamp,secret}),true));
test("rejects a modified body",()=>assert.equal(verifySasPaySignature({rawBody:Buffer.from(body.toString()+" "),signature,timestamp,secret}),false));
test("rejects stale timestamp",()=>assert.equal(verifySasPaySignature({rawBody:body,signature,timestamp:String(Number(timestamp)-301),secret}),false));
test("rejects malformed signature header",()=>assert.equal(verifySasPaySignature({rawBody:body,signature:"invalid",timestamp,secret}),false));

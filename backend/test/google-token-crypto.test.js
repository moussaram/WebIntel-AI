import test from "node:test";
import assert from "node:assert/strict";
import {encryptGoogleRefreshToken,decryptGoogleRefreshToken} from "../src/lib/google-token-crypto.js";

const key="4a".repeat(32);
test("encrypts and decrypts Google refresh tokens",()=>{process.env.GOOGLE_TOKEN_ENCRYPTION_KEY=key;const token="google-refresh-token-secret";const encrypted=encryptGoogleRefreshToken(token);assert.notEqual(encrypted,token);assert.equal(decryptGoogleRefreshToken(encrypted),token);});
test("rejects tampered ciphertext",()=>{process.env.GOOGLE_TOKEN_ENCRYPTION_KEY=key;const encrypted=encryptGoogleRefreshToken("refresh-token");const chars=encrypted.split("");chars[chars.length-3]=chars[chars.length-3]==="A"?"B":"A";assert.throws(()=>decryptGoogleRefreshToken(chars.join("")));});
test("rejects invalid encryption key length",()=>{process.env.GOOGLE_TOKEN_ENCRYPTION_KEY="not-a-32-byte-key";assert.throws(()=>encryptGoogleRefreshToken("token"));});

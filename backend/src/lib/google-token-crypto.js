import {randomBytes,createCipheriv,createDecipheriv} from "node:crypto";

function encryptionKey(){const value=process.env.GOOGLE_TOKEN_ENCRYPTION_KEY||"";const key=Buffer.from(value,"hex");if(key.length!==32)throw Object.assign(new Error("Google token encryption key must be 32 bytes encoded as 64 hex characters"),{status:503});return key;}
export function validateGoogleTokenEncryptionKey(){encryptionKey();}
export function encryptGoogleRefreshToken(token){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",encryptionKey(),iv),encrypted=Buffer.concat([cipher.update(token,"utf8"),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString("base64");}
export function decryptGoogleRefreshToken(value){const buffer=Buffer.from(value,"base64"),iv=buffer.subarray(0,12),tag=buffer.subarray(12,28),encrypted=buffer.subarray(28),decipher=createDecipheriv("aes-256-gcm",encryptionKey(),iv);decipher.setAuthTag(tag);return Buffer.concat([decipher.update(encrypted),decipher.final()]).toString("utf8");}

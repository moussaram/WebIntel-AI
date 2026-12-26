import crypto from "node:crypto";
export function verifySasPaySignature({rawBody,signature,timestamp,secret,nowMs=Date.now(),toleranceSeconds=300}){
 if(!secret||!rawBody||typeof signature!=="string"||!/^[a-f0-9]{64}$/.test(signature)||typeof timestamp!=="string"||!/^\d{10}$/.test(timestamp))return false;
 if(Math.abs(Math.floor(nowMs/1000)-Number(timestamp))>toleranceSeconds)return false;
 const body=Buffer.isBuffer(rawBody)?rawBody.toString("utf8"):String(rawBody);
 const expected=crypto.createHmac("sha256",secret).update(timestamp+"."+body).digest("hex");
 const supplied=Buffer.from(signature),computed=Buffer.from(expected);
 return supplied.length===computed.length&&crypto.timingSafeEqual(supplied,computed);
}

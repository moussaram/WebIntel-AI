import nodemailer from "nodemailer";

export function mailConfigured(){return Boolean(process.env.SMTP_HOST&&process.env.SMTP_PORT&&process.env.EMAIL_FROM);}
export async function sendEmail({to,subject,text,html}){if(!mailConfigured())throw Object.assign(new Error("Email delivery is not configured"),{status:503});const port=Number(process.env.SMTP_PORT);const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port,secure:String(process.env.SMTP_SECURE||"false").toLowerCase()==="true",...(process.env.SMTP_USER&&process.env.SMTP_PASS?{auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}}:{})});return transport.sendMail({from:process.env.EMAIL_FROM,to,subject,text,html});}

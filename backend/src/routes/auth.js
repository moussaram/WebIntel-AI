import {Router} from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {z} from "zod";
import {randomBytes,createHash} from "node:crypto";
import {pool} from "../db.js";
import {mailConfigured,sendEmail} from "../lib/mailer.js";

const router=Router();
const credentials=z.object({email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),password:z.string().min(10).max(128)});
const emailSchema=z.object({email:z.string().trim().email().max(254).transform(v=>v.toLowerCase())});
function token(user){return jwt.sign({sub:user.id,plan:user.plan,token_version:Number(user.token_version||0)},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||"7d",issuer:"webintel-ai",audience:"webintel-ai-users"});}
function opaqueToken(){return randomBytes(32).toString("base64url");}
function tokenHash(value){return createHash("sha256").update(value).digest("hex");}
function apiPublicUrl(){return(process.env.API_PUBLIC_URL||"").replace(/\/+$/,"");}
function portalUrl(){return(process.env.PORTAL_URL||"").replace(/\/+$/,"");}
async function createEmailToken(userId,type,expiry){const raw=opaqueToken();await pool.query("INSERT INTO auth_tokens(user_id,token_hash,token_type,expires_at) VALUES($1,$2,$3,now()+$4::interval)",[userId,tokenHash(raw),type,expiry]);return raw;}
async function sendVerification(user){const api=apiPublicUrl();if(!api)throw Object.assign(new Error("API_PUBLIC_URL is required for verification email"),{status:503});const raw=await createEmailToken(user.id,"email_verification","24 hours"),url=api+"/v1/auth/verify-email?token="+encodeURIComponent(raw);await sendEmail({to:user.email,subject:"Vérifiez votre adresse email — WebIntel AI",text:"Pour vérifier votre email WebIntel AI, ouvrez ce lien (valable 24 heures) : "+url,html:"<p>Bienvenue sur WebIntel AI.</p><p><a href=\""+url+"\">Vérifier mon adresse email</a></p><p>Ce lien expire dans 24 heures. Si vous n’avez pas créé ce compte, ignorez cet email.</p>"});}
async function sendPasswordReset(user){const portal=portalUrl();if(!portal)throw Object.assign(new Error("PORTAL_URL is required for password reset email"),{status:503});const raw=await createEmailToken(user.id,"password_reset","1 hour"),url=portal+"/?reset_token="+encodeURIComponent(raw);await sendEmail({to:user.email,subject:"Réinitialisez votre mot de passe — WebIntel AI",text:"Pour choisir un nouveau mot de passe WebIntel AI, ouvrez ce lien (valable 1 heure) : "+url,html:"<p>Une demande de réinitialisation de mot de passe a été faite pour votre compte WebIntel AI.</p><p><a href=\""+url+"\">Réinitialiser mon mot de passe</a></p><p>Ce lien expire dans une heure. Si vous n’êtes pas à l’origine de la demande, ignorez cet email.</p>"});}
router.post("/register",async(req,res,next)=>{try{
 const parsed=credentials.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"invalid_input",details:parsed.error.issues.map(x=>({field:x.path[0],message:x.message}))});
 const verificationEnabled=String(process.env.EMAIL_VERIFICATION_REQUIRED||"true").toLowerCase()!=="false",smtpReady=mailConfigured();
 if(verificationEnabled&&process.env.NODE_ENV==="production"&&!smtpReady)return res.status(503).json({error:"email_service_unavailable"});
 if(verificationEnabled&&smtpReady&&!apiPublicUrl())return res.status(503).json({error:"email_service_unavailable"});
 const emailVerified=!verificationEnabled||!smtpReady;
 const hash=await bcrypt.hash(parsed.data.password,12);
 const result=await pool.query("INSERT INTO users(email,password_hash,email_verified,plan) VALUES($1,$2,$3,'free') RETURNING id,email,plan,email_verified,token_version,created_at",[parsed.data.email,hash,emailVerified]);
 const user=result.rows[0];
 if(!emailVerified){await sendVerification(user);return res.status(201).json({user:{id:user.id,email:user.email,plan:user.plan,email_verified:false},verification_required:true});}
 return res.status(201).json({user:{id:user.id,email:user.email,plan:user.plan,email_verified:true},token:token(user)});
 }catch(e){if(e.code==="23505")return res.status(409).json({error:"email_already_registered"});next(e);}});
router.post("/login",async(req,res,next)=>{try{
 const parsed=credentials.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"invalid_input"});
 const result=await pool.query("SELECT id,email,COALESCE((SELECT plan FROM subscriptions WHERE user_id=users.id AND status='active' AND current_period_end>now() ORDER BY current_period_end DESC LIMIT 1),'free') AS plan,password_hash,email_verified,token_version,created_at FROM users WHERE email=$1",[parsed.data.email]);
 const user=result.rows[0];if(!user||!(await bcrypt.compare(parsed.data.password,user.password_hash)))return res.status(401).json({error:"invalid_credentials"});
 if(!user.email_verified)return res.status(403).json({error:"email_not_verified"});
 const{password_hash,token_version,...safeUser}=user;return res.json({user:safeUser,token:token(user)});
 }catch(e){next(e);}});
router.post("/resend-verification",async(req,res,next)=>{try{
 const parsed=emailSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"invalid_input"});
 if(!mailConfigured()||!apiPublicUrl())return res.status(503).json({error:"email_service_unavailable"});
 const{rows}=await pool.query("SELECT id,email,email_verified FROM users WHERE email=$1",[parsed.data.email]);
 if(rows[0]&&!rows[0].email_verified)await sendVerification(rows[0]);
 return res.json({sent:true});
 }catch(e){next(e);}});
router.get("/verify-email",async(req,res,next)=>{const portal=portalUrl();if(!portal)return res.status(503).send("Portal URL not configured.");const fail=code=>res.redirect(portal+"/?email_error="+encodeURIComponent(code));try{
 const raw=String(req.query.token||"");if(!raw)return fail("missing_token");
 const client=await pool.connect();try{await client.query("BEGIN");const{rows}=await client.query("SELECT id,user_id FROM auth_tokens WHERE token_hash=$1 AND token_type='email_verification' AND used_at IS NULL AND expires_at>now() FOR UPDATE",[tokenHash(raw)]);if(!rows[0]){await client.query("ROLLBACK");return fail("invalid_or_expired");}await client.query("UPDATE users SET email_verified=true,updated_at=now() WHERE id=$1",[rows[0].user_id]);await client.query("UPDATE auth_tokens SET used_at=now() WHERE id=$1",[rows[0].id]);await client.query("COMMIT");}catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
 return res.redirect(portal+"/?email_verified=1");
 }catch(e){next(e);}});
router.post("/forgot-password",async(req,res,next)=>{try{
 const parsed=emailSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"invalid_input"});
 if(!mailConfigured()||!portalUrl())return res.status(503).json({error:"email_service_unavailable"});
 const{rows}=await pool.query("SELECT id,email FROM users WHERE email=$1",[parsed.data.email]);if(rows[0])await sendPasswordReset(rows[0]);
 return res.json({sent:true});
 }catch(e){next(e);}});
router.post("/reset-password",async(req,res,next)=>{try{
 const parsed=z.object({token:z.string().min(20).max(200),password:z.string().min(10).max(128)}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"invalid_input"});
 const hash=await bcrypt.hash(parsed.data.password,12),client=await pool.connect();try{await client.query("BEGIN");const{rows}=await client.query("SELECT id,user_id FROM auth_tokens WHERE token_hash=$1 AND token_type='password_reset' AND used_at IS NULL AND expires_at>now() FOR UPDATE",[tokenHash(parsed.data.token)]);if(!rows[0]){await client.query("ROLLBACK");return res.status(400).json({error:"invalid_or_expired_reset_token"});}await client.query("UPDATE users SET password_hash=$1,token_version=token_version+1,updated_at=now() WHERE id=$2",[hash,rows[0].user_id]);await client.query("UPDATE auth_tokens SET used_at=now() WHERE user_id=$1 AND token_type='password_reset' AND used_at IS NULL",[rows[0].user_id]);await client.query("COMMIT");}catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
 return res.json({reset:true});
 }catch(e){next(e);}});
export default router;

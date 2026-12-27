import jwt from "jsonwebtoken";
import { pool } from "../db.js";
export async function requireAuth(req,res,next){
 const header=req.get("authorization")||"",match=header.match(/^Bearer\s+(.+)$/i);
 if(!match)return res.status(401).json({error:"auth_required"});
 try{
  const claims=jwt.verify(match[1],process.env.JWT_SECRET,{issuer:"webintel-ai",audience:"webintel-ai-users"});
  if(!claims.sub)return res.status(401).json({error:"invalid_token"});
  const result=await pool.query("SELECT id,email,email_verified,token_version,COALESCE((SELECT plan FROM subscriptions WHERE user_id=users.id AND status='active' AND current_period_end>now() ORDER BY current_period_end DESC LIMIT 1),'free') AS plan FROM users WHERE id=$1",[claims.sub]);
  if(!result.rowCount)return res.status(401).json({error:"invalid_token"});
  if(Number(claims.token_version||0)!==Number(result.rows[0].token_version))return res.status(401).json({error:"session_revoked"});
  if(!result.rows[0].email_verified)return res.status(403).json({error:"email_not_verified"});
  req.user={id:result.rows[0].id,email:result.rows[0].email,plan:result.rows[0].plan,emailVerified:result.rows[0].email_verified};next();
 }catch(e){if(e.name==="JsonWebTokenError"||e.name==="TokenExpiredError"||e.name==="NotBeforeError")return res.status(401).json({error:"invalid_token"});next(e);}
}

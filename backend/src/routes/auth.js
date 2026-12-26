import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { pool } from "../db.js";
const router=Router();
const credentials=z.object({email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),password:z.string().min(10).max(128)});
function token(user){return jwt.sign({sub:user.id,plan:user.plan},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||"7d",issuer:"webintel-ai",audience:"webintel-ai-users"});}
router.post("/register",async(req,res,next)=>{try{
 const parsed=credentials.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"invalid_input",details:parsed.error.issues.map(x=>({field:x.path[0],message:x.message}))});
 const hash=await bcrypt.hash(parsed.data.password,12);
 const result=await pool.query("INSERT INTO users(email,password_hash,plan) VALUES($1,$2,'free') RETURNING id,email,plan,created_at",[parsed.data.email,hash]);
 const user=result.rows[0];return res.status(201).json({user,token:token(user)});
 }catch(e){if(e.code==="23505")return res.status(409).json({error:"email_already_registered"});next(e);}});
router.post("/login",async(req,res,next)=>{try{
 const parsed=credentials.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:"invalid_input"});
 const result=await pool.query("SELECT id,email,plan,password_hash,created_at FROM users WHERE email=$1",[parsed.data.email]);
 const user=result.rows[0];if(!user||!(await bcrypt.compare(parsed.data.password,user.password_hash)))return res.status(401).json({error:"invalid_credentials"});
 const {password_hash,...safeUser}=user;return res.json({user:safeUser,token:token(user)});
 }catch(e){next(e);}});
export default router;

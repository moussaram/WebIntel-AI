import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required');
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.NODE_ENV==='production'?{rejectUnauthorized:true}:undefined});
try{const schema=await readFile(new URL('./db/schema.sql',import.meta.url),'utf8');await pool.query(schema);console.log('WebIntel schema applied.');}catch(error){console.error('Migration failed:',error.message);process.exitCode=1;}finally{await pool.end();}
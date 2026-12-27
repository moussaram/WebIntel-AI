import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { z } from 'zod';
import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';

const app = express();
const port = Number(process.env.PORT || 4000);
const jwtSecret = process.env.JWT_SECRET;
if (!process.env.DATABASE_URL || !jwtSecret || jwtSecret.length < 32) {
  throw new Error('DATABASE_URL and JWT_SECRET (at least 32 characters) are required.');
}
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined });
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: (process.env.WEB_ORIGIN || 'http://localhost:5173').split(',').map(s=>s.trim()), credentials: true }));
app.use(express.json({ limit: '1mb', verify: (req,_res,buf) => { req.rawBody = Buffer.from(buf); } }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: 'draft-7', legacyHeaders: false }));

const plans = {
  free: { quota: Number(process.env.FREE_MONTHLY_ANALYSES || 10), price: 0 },
  pro: { quota: Number(process.env.PRO_MONTHLY_ANALYSES || 500), price: Number(process.env.PRO_PRICE_XOF || 5000) },
  business: { quota: Number(process.env.BUSINESS_MONTHLY_ANALYSES || 5000), price: Number(process.env.BUSINESS_PRICE_XOF || 15000) }
};
const emailSchema = z.string().email().max(254).transform(v=>v.toLowerCase());
const authSchema = z.object({ email: emailSchema, password: z.string().min(8).max(128), fullName: z.string().trim().min(1).max(100).optional() });
const tokenFor = user => jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: '7d', issuer: 'webintel-ai' });
const auth = async (req,res,next) => {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentification requise.' });
    const claims = jwt.verify(header.slice(7), jwtSecret, { issuer: 'webintel-ai' });
    const { rows } = await pool.query('SELECT id,email,full_name FROM users WHERE id=$1', [claims.sub]);
    if (!rows[0]) return res.status(401).json({ error: 'Session invalide.' });
    req.user = rows[0]; next();
  } catch { return res.status(401).json({ error: 'Session invalide ou expirée.' }); }
};
const activePlan = async userId => {
  const { rows } = await pool.query("SELECT plan FROM subscriptions WHERE user_id=$1 AND status='active' AND (ends_at IS NULL OR ends_at>now()) ORDER BY created_at DESC LIMIT 1", [userId]);
  return rows[0]?.plan || 'free';
};

app.get('/api/health', async (_req,res) => {
  try { await pool.query('SELECT 1'); res.json({ status:'ok', database:'connected' }); }
  catch { res.status(503).json({ status:'unavailable', database:'unavailable' }); }
});
app.get('/api/plans', (_req,res)=>res.json({ plans: Object.entries(plans).map(([name,p])=>({name,monthlyAnalyses:p.quota,priceXof:p.price})) }));

app.post('/api/auth/register', async (req,res) => {
  const parsed = authSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error:'Données invalides.', details:parsed.error.flatten() });
  try {
    const hash = await bcrypt.hash(parsed.data.password, 12);
    const { rows } = await pool.query('INSERT INTO users(email,password_hash,full_name) VALUES($1,$2,$3) RETURNING id,email,full_name', [parsed.data.email,hash,parsed.data.fullName || '']);
    await pool.query("INSERT INTO subscriptions(user_id,plan,status) VALUES($1,'free','active')", [rows[0].id]);
    return res.status(201).json({ user:rows[0], token:tokenFor(rows[0]) });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error:'Cette adresse email est déjà utilisée.' });
    return res.status(500).json({ error:'Inscription impossible.' });
  }
});
app.post('/api/auth/login', async (req,res) => {
  const parsed = z.object({email:emailSchema,password:z.string().min(1).max(128)}).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:'Données invalides.'});
  const { rows } = await pool.query('SELECT id,email,full_name,password_hash FROM users WHERE email=$1',[parsed.data.email]);
  if (!rows[0] || !(await bcrypt.compare(parsed.data.password,rows[0].password_hash))) return res.status(401).json({error:'Identifiants incorrects.'});
  const user = {id:rows[0].id,email:rows[0].email,full_name:rows[0].full_name};
  res.json({user,token:tokenFor(user)});
});
app.get('/api/me',auth,async (req,res)=>{
  const plan = await activePlan(req.user.id);
  const { rows } = await pool.query("SELECT count(*)::int AS used FROM analyses WHERE user_id=$1 AND created_at >= date_trunc('month',now())",[req.user.id]);
  res.json({user:req.user,plan,usage:{used:rows[0].used,limit:plans[plan].quota,remaining:Math.max(0,plans[plan].quota-rows[0].used)}});
});

const analyzeSchema = z.object({url:z.string().url().max(2048),title:z.string().max(500).default(''),text:z.string().min(40).max(24000),structured:z.record(z.unknown()).optional()});
function heuristic(text,title,structured={}) {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  const points = sentences.map(s=>s.trim()).filter(s=>s.length>35).slice(0,5);
  return { overview: title || points.slice(0,2).join(' ').slice(0,700), keyPoints:points, emails:structured.emails||[], phones:structured.phones||[], links:structured.links||[], lists:structured.lists||[], tables:structured.tables||[], prices:structured.prices||[], jsonLd:structured.jsonLd||[], wordCount:text.trim().split(/\s+/).length, mode:'local-heuristic' };
}
async function aiAnalyze(text,title,structured={}) {
  if (!process.env.AI_API_URL || !process.env.AI_API_KEY || !process.env.AI_MODEL) return heuristic(text,title,structured);
  const response = await fetch(process.env.AI_API_URL, { method:'POST', headers:{'Authorization':`Bearer ${process.env.AI_API_KEY}`,'Content-Type':'application/json'}, body:JSON.stringify({model:process.env.AI_MODEL,temperature:0.2,messages:[{role:'system',content:'Extract page intelligence. Return only valid JSON with overview, keyPoints, entities, emails, phones, links, prices, categories, lists, tables, products, companies. Use supplied extracted signals first. Never invent or infer missing data.'},{role:'user',content:`Title: ${title}\nExtracted visible data (JSON): ${JSON.stringify(structured)}\nPage text:\n${text}`}]), signal:AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error('Le fournisseur IA est indisponible.');
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Réponse IA vide.');
  let parsed; try { parsed=JSON.parse(content); } catch { throw new Error('La réponse IA ne respecte pas le format JSON attendu.'); }
  return {...parsed,mode:'ai'};
}
app.post('/api/analyses',auth,async (req,res)=>{
  const parsed=analyzeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:'Page ou texte invalide.',details:parsed.error.flatten()});
  let reservedId=null, used=0;
  try {
    const plan=await activePlan(req.user.id);
    const limit=plans[plan].quota;
    const reservation=await pool.connect();
    try {
      await reservation.query('BEGIN');
      await reservation.query('SELECT pg_advisory_xact_lock(hashtext($1))',[req.user.id]);
      const counted=await reservation.query("SELECT count(*)::int AS used FROM analyses WHERE user_id=$1 AND created_at >= date_trunc('month',now())",[req.user.id]);
      used=counted.rows[0].used;
      if(used>=limit){await reservation.query('ROLLBACK');return res.status(429).json({error:'Quota mensuel atteint.',code:'QUOTA_EXCEEDED',plan,limit,used,upgradeUrl:'/pricing'});}
      const held=await reservation.query("INSERT INTO analyses(user_id,page_url,page_title,result) VALUES($1,$2,$3,$4) RETURNING id,created_at",[req.user.id,parsed.data.url,parsed.data.title,JSON.stringify({state:'processing'})]);
      reservedId=held.rows[0].id;
      await reservation.query('COMMIT');
    }catch(e){await reservation.query('ROLLBACK');throw e;}finally{reservation.release();}
    const result=await aiAnalyze(parsed.data.text,parsed.data.title,parsed.data.structured||{});
    const saved=await pool.query('UPDATE analyses SET result=$1 WHERE id=$2 AND user_id=$3 RETURNING id,created_at',[JSON.stringify(result),reservedId,req.user.id]);
    res.status(201).json({analysis:{...saved.rows[0],result},usage:{used:used+1,limit,remaining:Math.max(0,limit-used-1)}});
  } catch(e) { if(reservedId)await pool.query('DELETE FROM analyses WHERE id=$1 AND user_id=$2 AND result->>\'state\'=\'processing\'',[reservedId,req.user.id]).catch(()=>{});res.status(502).json({error:e.message || 'Analyse impossible.'}); }
});
app.get('/api/analyses',auth,async (req,res)=>{
  const limit=Math.min(100,Math.max(1,Number(req.query.limit)||25));
  const {rows}=await pool.query('SELECT id,page_url,page_title,result,created_at FROM analyses WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2',[req.user.id,limit]);
  res.json({analyses:rows});
});
app.get('/api/analyses/export',auth,async(req,res)=>{
  const format=String(req.query.format||'csv').toLowerCase();
  if(!['csv','json','xlsx'].includes(format))return res.status(400).json({error:'Format pris en charge : csv, json ou xlsx.'});
  const {rows}=await pool.query('SELECT id,page_url,page_title,result,created_at FROM analyses WHERE user_id=$1 ORDER BY created_at DESC LIMIT 5000',[req.user.id]);
  const keys=[...new Set(rows.flatMap(row=>Object.keys(row.result||{})))];
  const records=rows.map(row=>({id:row.id,page_url:row.page_url,page_title:row.page_title,created_at:row.created_at.toISOString(),...Object.fromEntries(keys.map(key=>[key,typeof row.result?.[key]==='string'?row.result[key]:JSON.stringify(row.result?.[key]??'')]))}));
  if(format==='json'){res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Content-Disposition','attachment; filename="webintel-analyses.json"');return res.send(JSON.stringify(records,null,2));}
  if(format==='csv'){
    const columns=['id','page_url','page_title','created_at',...keys];
    const quote=value=>{const s=String(value??'');return /[",\\r\\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
    const csv=[columns.map(quote).join(','),...records.map(row=>columns.map(col=>quote(row[col])).join(','))].join('\\r\\n');
    res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition','attachment; filename="webintel-analyses.csv"');return res.send('\\uFEFF'+csv);
  }
  const ExcelJS=(await import('exceljs')).default;
  const workbook=new ExcelJS.Workbook();const sheet=workbook.addWorksheet('Analyses');
  const columns=['id','page_url','page_title','created_at',...keys];
  sheet.columns=columns.map(key=>({header:key,key,width:Math.min(48,Math.max(16,key.length+3))}));
  sheet.addRows(records);sheet.getRow(1).font={bold:true};sheet.views=[{state:'frozen',ySplit:1}];
  const buffer=await workbook.xlsx.writeBuffer();
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition','attachment; filename="webintel-analyses.xlsx"');return res.send(Buffer.from(buffer));
});
app.patch('/api/analyses/:id/result',auth,async(req,res)=>{
  const parsed=z.object({result:z.record(z.unknown())}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Résultat JSON invalide.'});
  const result={...parsed.data.result};
  for(const key of ['emails','phones','links','prices','keyPoints','entities','categories']){
    if(Array.isArray(result[key])){const seen=new Set();result[key]=result[key].filter(item=>{const normalized=(typeof item==='string'?item:JSON.stringify(item)).trim().toLowerCase();if(seen.has(normalized))return false;seen.add(normalized);return true;});}
  }
  const {rows}=await pool.query('UPDATE analyses SET result=$1 WHERE id=$2 AND user_id=$3 RETURNING id,result,created_at',[JSON.stringify(result),req.params.id,req.user.id]);
  if(!rows[0])return res.status(404).json({error:'Analyse introuvable.'});
  res.json({analysis:rows[0],deduplicated:true});
});
app.delete('/api/analyses/:id',auth,async(req,res)=>{
  const {rowCount}=await pool.query('DELETE FROM analyses WHERE id=$1 AND user_id=$2',[req.params.id,req.user.id]);
  if(!rowCount)return res.status(404).json({error:'Analyse introuvable.'});
  res.status(204).end();
});

app.post('/api/billing/checkout',auth,async(req,res)=>{
  const parsed=z.object({plan:z.enum(['pro','business'])}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Plan invalide.'});
  if(!process.env.SASPAY_API_KEY)return res.status(503).json({error:'SasPay n’est pas configuré.'});
  const plan=parsed.data.plan, amount=plans[plan].price;
  if(!Number.isSafeInteger(amount)||amount<=0)return res.status(503).json({error:'Tarif du plan non configuré.'});
  const key=randomUUID();
  try {
    const {rows}=await pool.query("INSERT INTO payments(user_id,plan,amount_xof,status,idempotency_key) VALUES($1,$2,$3,'pending',$4) RETURNING id",[req.user.id,plan,amount,key]);
    const base=(process.env.SASPAY_API_BASE||'https://sandbox-api.saspay.me/api/v1').replace(/\/$/,'');
    const upstream=await fetch(base+'/checkout-sessions/',{method:'POST',headers:{Authorization:`Bearer ${process.env.SASPAY_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({amount:amount.toFixed(2),currency:'XOF',description:`WebIntel AI ${plan.toUpperCase()} subscription`,customer_email:req.user.email,customer_name:req.user.full_name,return_url:process.env.SASPAY_RETURN_URL}),signal:AbortSignal.timeout(20000)});
    const body=await upstream.json();
    const session=body?.data;
    if(!upstream.ok||!body.success||!session?.checkout_url||!session?.id){await pool.query("UPDATE payments SET status='failed',updated_at=now() WHERE id=$1",[rows[0].id]);return res.status(502).json({error:'SasPay n’a pas créé la session de paiement.'});}
    await pool.query('UPDATE payments SET provider_payment_id=$1,checkout_url=$2,updated_at=now() WHERE id=$3',[session.id,session.checkout_url,rows[0].id]);
    res.status(201).json({checkoutUrl:session.checkout_url,paymentId:session.id,status:session.status});
  } catch { res.status(502).json({error:'Erreur de communication avec SasPay.'}); }
});


app.post('/api/billing/verify/:paymentId',auth,async(req,res)=>{
  const paymentId=req.params.paymentId;
  const {rows}=await pool.query('SELECT id,user_id,plan,status,provider_payment_id FROM payments WHERE provider_payment_id=$1 AND user_id=$2',[paymentId,req.user.id]);
  if(!rows[0])return res.status(404).json({error:'Paiement introuvable.'});
  if(rows[0].status==='success')return res.json({status:'success',plan:rows[0].plan,activated:true});
  if(!process.env.SASPAY_API_KEY)return res.status(503).json({error:'SasPay non configuré.'});
  try {
    const base=(process.env.SASPAY_API_BASE||'https://sandbox-api.saspay.me/api/v1').replace(/\/$/,'');
    const upstream=await fetch(base+'/checkout-sessions/'+encodeURIComponent(paymentId)+'/status/',{headers:{Authorization:`Bearer ${process.env.SASPAY_API_KEY}`},signal:AbortSignal.timeout(20000)});
    const body=await upstream.json();
    const sessionStatus=body?.data||body;
    const state=String(sessionStatus?.transaction_status||sessionStatus?.status||'').toUpperCase();
    if(!upstream.ok||!sessionStatus)return res.status(502).json({error:'Impossible de vérifier la session de checkout auprès de SasPay.'});
    if(state!=='SUCCESS'&&state!=='PAID'){
      const local=state==='FAILED'?'failed':state==='CANCELLED'?'cancelled':'pending';
      await pool.query('UPDATE payments SET status=$1,updated_at=now() WHERE id=$2 AND status=\'pending\'',[local,rows[0].id]);
      return res.json({status:local,activated:false,message:'Le paiement n’est pas encore confirmé.'});
    }
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      const locked=await client.query('SELECT id,user_id,plan,status FROM payments WHERE id=$1 FOR UPDATE',[rows[0].id]);
      if(locked.rows[0].status!=='success'){
        await client.query("UPDATE payments SET status='success',updated_at=now() WHERE id=$1",[rows[0].id]);
        await client.query("UPDATE subscriptions SET status='expired' WHERE user_id=$1 AND status='active' AND plan<>'free'",[req.user.id]);
        await client.query("INSERT INTO subscriptions(user_id,plan,status,starts_at,ends_at,provider,provider_payment_id) VALUES($1,$2,'active',now(),now()+interval '1 month','saspay',$3)",[req.user.id,rows[0].plan,paymentId]);
      }
      await client.query('COMMIT');
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
    return res.json({status:'success',plan:rows[0].plan,activated:true});
  }catch(e){return res.status(502).json({error:e.message||'Erreur de vérification SasPay.'});}
});


app.post('/api/webhooks/saspay',async(req,res)=>{
  const secret=process.env.SASPAY_WEBHOOK_SECRET;
  const signature=req.get('X-Webhook-Signature')||'';
  const timestamp=req.get('X-Webhook-Timestamp')||'';
  const eventHeader=req.get('X-Webhook-Event')||'';
  if(!secret||!req.rawBody||!signature||!timestamp)return res.status(401).json({error:'Webhook non configuré ou signature manquante.'});
  const ts=Number(timestamp);
  if(!Number.isInteger(ts)||Math.abs(Date.now()/1000-ts)>300)return res.status(401).json({error:'Timestamp du webhook invalide ou expiré.'});
  const expected=createHmac('sha256',secret).update(timestamp+'.').update(req.rawBody).digest('hex');
  const a=Buffer.from(expected,'utf8'),b=Buffer.from(signature,'utf8');
  if(a.length!==b.length||!timingSafeEqual(a,b))return res.status(401).json({error:'Signature webhook invalide.'});
  const event=String(req.body?.event||eventHeader);
  if(event!=='transaction.success')return res.status(200).json({received:true,processed:false});
  const transactionId=String(req.body?.data?.id||'');
  if(!transactionId)return res.status(400).json({error:'Identifiant transaction manquant dans événement validé.'});
  try{
    const {rows}=await pool.query("SELECT id,user_id,plan,provider_payment_id FROM payments WHERE status='pending' ORDER BY created_at DESC LIMIT 50");
    const base=(process.env.SASPAY_API_BASE||'https://sandbox-api.saspay.me/api/v1').replace(/\/$/,'');
    let matched=null;
    for(const payment of rows){
      const check=await fetch(base+'/checkout-sessions/'+encodeURIComponent(payment.provider_payment_id)+'/status/',{headers:{Authorization:`Bearer ${process.env.SASPAY_API_KEY}`},signal:AbortSignal.timeout(12000)});
      if(!check.ok)continue;
      const statusBody=await check.json();
      const s=statusBody?.data||statusBody;
      if(String(s?.transaction_status||'').toUpperCase()==='SUCCESS'&&String(s?.transaction_id||'')===transactionId){matched=payment;break;}
    }
    if(!matched)return res.status(200).json({received:true,processed:false,message:'Événement signé reçu; aucune session locale correspondante pour le moment.'});
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      const locked=await client.query('SELECT id,user_id,plan,status,provider_payment_id FROM payments WHERE id=$1 FOR UPDATE',[matched.id]);
      if(locked.rows[0]?.status!=='success'){
        await client.query("UPDATE payments SET status='success',updated_at=now() WHERE id=$1",[matched.id]);
        await client.query("UPDATE subscriptions SET status='expired' WHERE user_id=$1 AND status='active' AND plan<>'free'",[matched.user_id]);
        await client.query("INSERT INTO subscriptions(user_id,plan,status,starts_at,ends_at,provider,provider_payment_id) VALUES($1,$2,'active',now(),now()+interval '1 month','saspay',$3) ON CONFLICT(provider_payment_id) DO NOTHING",[matched.user_id,matched.plan,matched.provider_payment_id]);
      }
      await client.query('COMMIT');
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
    return res.status(200).json({received:true,processed:true});
  }catch(e){return res.status(500).json({error:'Traitement du webhook temporairement indisponible.'});}
});

app.use((err,_req,res,_next)=>{ console.error(err); res.status(500).json({error:'Erreur interne.'}); });
app.listen(port,()=>console.log(`WebIntel API listening on port ${port}`));
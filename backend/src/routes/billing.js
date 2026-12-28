import {Router} from "express";import {verifySasPaySignature} from "../lib/saspay-webhook.js";import {z} from "zod";import {pool} from "../db.js";import {requireAuth} from "../middleware/auth.js";import {monthlyLimit} from "../lib/quotas.js";import {activatePaidSession,PLAN_RANK} from "../lib/billing.js";
const router=Router();
function providerConfig(){const key=process.env.SASPAY_API_KEY,base=(process.env.SASPAY_API_BASE||"https://sandbox-api.saspay.me/api/v1").replace(/\/+$/,"");if(!key||!/^https:\/\/(sandbox-api|api)\.saspay\.me\/api\/v1$/.test(base))throw Object.assign(new Error("SasPay config unavailable"),{status:503});const sandbox=base.startsWith("https://sandbox-api.");if(sandbox&&!key.startsWith("sk_test_")||!sandbox&&!key.startsWith("sk_live_"))throw Object.assign(new Error("SasPay API key does not match selected environment"),{status:503});return{key,base};}
async function saspay(path,options={}){const{key,base}=providerConfig();const response=await fetch(base+path,{...options,headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json",...(options.headers||{})},signal:AbortSignal.timeout(30000)});const data=await response.json().catch(()=>({}));if(!response.ok||data.success===false)throw Object.assign(new Error("SasPay API request failed"),{status:response.status>=500?502:503});return data.data||data;}
router.get("/plans",(_req,res)=>res.json({plans:[{name:"free",monthlyRequests:monthlyLimit("free"),priceXof:"0.00"},{name:"pro",monthlyRequests:monthlyLimit("pro"),priceXof:process.env.SASPAY_PRO_PRICE_XOF||"2500.00"},{name:"business",monthlyRequests:monthlyLimit("business"),priceXof:process.env.SASPAY_BUSINESS_PRICE_XOF||"15000.00"}]}));
router.post("/checkout",requireAuth,async(req,res,next)=>{let client;let transactionOpen=false;try{
 const request=z.object({plan:z.enum(["pro","business"]).default("pro")}).safeParse(req.body||{});if(!request.success)return res.status(400).json({error:"invalid_plan"});const plan=request.data.plan;
 if(PLAN_RANK[plan]<PLAN_RANK[req.user.plan])return res.status(409).json({error:"higher_plan_active"});
 const price=(plan==="business"?process.env.SASPAY_BUSINESS_PRICE_XOF:process.env.SASPAY_PRO_PRICE_XOF)||"",portal=(process.env.PORTAL_URL||"").trim();if(!/^\d+\.\d{2}$/.test(price)||!portal)return res.status(503).json({error:"billing_not_configured"});
 const portalUrl=new URL(portal);if(!(portalUrl.protocol==="https:"||(portalUrl.protocol==="http:"&&portalUrl.hostname==="localhost")))return res.status(503).json({error:"portal_url_must_be_https"});
 const returnUrl=new URL(portalUrl.href);returnUrl.searchParams.set("billing_return","1");
 client=await pool.connect();await client.query("BEGIN");transactionOpen=true;await client.query("SELECT id FROM users WHERE id=$1 FOR UPDATE",[req.user.id]);
 const existing=await client.query("SELECT id,external_session_id,checkout_url,amount_xof FROM checkout_payments WHERE user_id=$1 AND plan=$2 AND status='pending' AND created_at>now()-interval '2 hours' ORDER BY created_at DESC LIMIT 1",[req.user.id,plan]);
 if(existing.rowCount){await client.query("COMMIT");transactionOpen=false;return res.json({checkout_url:existing.rows[0].checkout_url,session_id:existing.rows[0].external_session_id,reused:true});}
 const body={amount:price,currency:"XOF",description:"WebIntel AI "+plan.toUpperCase()+" — accès 30 jours",country:"BJ",customer_email:req.user.email||"",customer_name:(req.user.email||"WebIntel user").split("@")[0],return_url:returnUrl.href,metadata:{webintel_user_id:req.user.id,plan,duration_days:30}};
 const session=await saspay("/checkout-sessions/",{method:"POST",body:JSON.stringify(body)});if(!session.id||!session.checkout_url)throw Object.assign(new Error("Invalid checkout response"),{status:502});
 const checkout=new URL(session.checkout_url);if(checkout.protocol!=="https:"||checkout.hostname!=="pay.saspay.me")throw Object.assign(new Error("Invalid checkout URL"),{status:502});
 const created=await client.query("INSERT INTO checkout_payments(user_id,plan,external_session_id,checkout_url,amount_xof,status) VALUES($1,$2,$3,$4,$5,'pending') RETURNING id,external_session_id,checkout_url,amount_xof",[req.user.id,plan,session.id,session.checkout_url,price]);
 await client.query("COMMIT");transactionOpen=false;res.status(201).json({checkout_url:created.rows[0].checkout_url,session_id:created.rows[0].external_session_id,status:"pending"});
 }catch(e){if(client&&transactionOpen)await client.query("ROLLBACK");next(e)}finally{if(client)client.release()}});
async function reconcilePending(userId){const pending=await pool.query("SELECT id,user_id,external_session_id,amount_xof,status,period_end FROM checkout_payments WHERE user_id=$1 AND status='pending' AND created_at>now()-interval '45 days' ORDER BY created_at DESC LIMIT 3",[userId]);for(const session of pending.rows){try{const status=await saspay("/checkout-sessions/"+encodeURIComponent(session.external_session_id)+"/status/");if(status.status==="PAID"&&status.transaction_status==="SUCCESS"){const client=await pool.connect();try{await client.query("BEGIN");const locked=await client.query("SELECT id,user_id,plan,external_session_id,status FROM checkout_payments WHERE id=$1 FOR UPDATE",[session.id]);if(locked.rowCount&&locked.rows[0].status==="pending")await activatePaidSession(client,locked.rows[0],userId);await client.query("COMMIT");}catch(e){await client.query("ROLLBACK");throw e}finally{client.release()}}else if(["FAILED","CANCELLED","EXPIRED"].includes(status.status)){await pool.query("UPDATE checkout_payments SET status=$1 WHERE id=$2 AND status='pending'",[status.status.toLowerCase(),session.id]);}}catch(e){if(e.status===401||e.status===403)throw e;}}
}
router.get("/subscription",requireAuth,async(req,res,next)=>{try{await pool.query("UPDATE subscriptions SET status='expired',updated_at=now() WHERE user_id=$1 AND status='active' AND current_period_end<=now()",[req.user.id]);await reconcilePending(req.user.id);const result=await pool.query("SELECT provider,plan,status,current_period_end,created_at FROM subscriptions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);const effective=await pool.query("SELECT COALESCE((SELECT plan FROM subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>now() ORDER BY current_period_end DESC LIMIT 1),'free') AS plan",[req.user.id]);res.json({plan:effective.rows[0].plan,subscription:result.rows[0]||null});}catch(e){next(e)}});
router.post("/webhook",async(req,res,next)=>{
 const secret=process.env.BILLING_WEBHOOK_SECRET;if(!secret)return res.status(503).json({error:"billing_webhook_not_configured"});
 const signature=req.get("x-webhook-signature")||"",timestamp=req.get("x-webhook-timestamp")||"",eventHeader=req.get("x-webhook-event")||"";
 if(!verifySasPaySignature({rawBody:req.rawBody,signature,timestamp,secret}))return res.status(401).json({error:"invalid_signature"});
 const eventSchema=z.object({event:z.enum(["transaction.created","transaction.success","transaction.failed","transaction.cancelled","settlement.requested","settlement.approved","settlement.success","settlement.failed","settlement.cancelled","wallet_transfer.requested","wallet_transfer.completed","wallet_transfer.rejected","webhook.test"]),data:z.object({id:z.string().min(1).max(250)}).passthrough()}).passthrough();
 const parsed=eventSchema.safeParse(req.body);if(!parsed.success||!eventHeader||eventHeader!==parsed.data.event)return res.status(400).json({error:"invalid_event"});
 try{
  const providerEventId=parsed.data.event+":"+parsed.data.data.id;
  await pool.query("INSERT INTO billing_events(provider,provider_event_id,event_type) VALUES('SasPay',$1,$2) ON CONFLICT(provider,provider_event_id) DO NOTHING",[providerEventId,parsed.data.event]);
  if(parsed.data.event!=="transaction.success")return res.json({received:true,processed:false});
  const transactionId=parsed.data.data.id;
  const paidSessions=await saspay("/checkout-sessions/?status=PAID&page_size=100");
  const sessions=paidSessions.results||paidSessions.data?.results||[];
  const match=sessions.find(session=>{const tx=session?.transaction;const id=typeof tx==="string"?tx:tx?.id||tx?.transaction_id||session?.transaction_id;return String(id||"")===transactionId;});
  if(!match?.id)return res.json({received:true,processed:false,message:"checkout_session_not_mapped"});
  const verified=await saspay("/checkout-sessions/"+encodeURIComponent(match.id)+"/status/");
  if(verified.status!=="PAID"||verified.transaction_status!=="SUCCESS"||String(verified.transaction_id||"")!==transactionId)return res.json({received:true,processed:false,message:"provider_status_not_confirmed"});
  const local=await pool.query("SELECT id,user_id,plan,external_session_id,status FROM checkout_payments WHERE external_session_id=$1 AND status='pending'",[match.id]);
  if(!local.rowCount)return res.json({received:true,processed:false,message:"local_checkout_not_pending"});
  const payment=local.rows[0],client=await pool.connect();
  try{await client.query("BEGIN");const locked=await client.query("SELECT id,user_id,plan,external_session_id,status FROM checkout_payments WHERE id=$1 FOR UPDATE",[payment.id]);if(locked.rowCount&&locked.rows[0].status==="pending")await activatePaidSession(client,locked.rows[0],payment.user_id);await client.query("COMMIT");}
  catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  return res.json({received:true,processed:true});
 }catch(e){next(e)}
});
export default router;

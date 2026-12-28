import { pool } from "../db.js";
export function monthlyLimit(plan) {
  if (plan === "business") return Number(process.env.BUSINESS_MONTHLY_AI_REQUESTS || 5000);
  if (plan === "pro") return Number(process.env.PRO_MONTHLY_AI_REQUESTS || 1000);
  return Number(process.env.FREE_MONTHLY_AI_REQUESTS || 10);
}
export async function reserveRequest(userId, plan) {
  const limit = monthlyLimit(plan);
  if (limit < 1) return { allowed: false, limit };
  const result = await pool.query(`INSERT INTO monthly_usage(user_id, month_key, request_count)
    VALUES ($1, date_trunc('month', now())::date, 1)
    ON CONFLICT (user_id, month_key) DO UPDATE SET request_count = monthly_usage.request_count + 1
    WHERE monthly_usage.request_count < $2
    RETURNING request_count`, [userId, limit]);
  if (!result.rowCount) return { allowed: false, limit };
  return { allowed: true, used: result.rows[0].request_count, limit };
}
export async function getUsage(userId, plan) {
 const result=await pool.query("SELECT request_count FROM monthly_usage WHERE user_id=$1 AND month_key=date_trunc('month', now())::date",[userId]);
 return {used:Number(result.rows[0]?.request_count||0),limit:monthlyLimit(plan),plan};
}

// Gives the unit back when the AI provider failed: users only pay for answers.
export async function releaseRequest(userId) {
  await pool.query("UPDATE monthly_usage SET request_count = request_count - 1 WHERE user_id=$1 AND month_key=date_trunc('month', now())::date AND request_count > 0", [userId]);
}
export async function withQuota(user, work) {
  const quota = await reserveRequest(user.id, user.plan);
  if (!quota.allowed) return { allowed: false, limit: quota.limit };
  try {
    return { allowed: true, value: await work(), usage: { used: quota.used, limit: quota.limit } };
  } catch (error) {
    await releaseRequest(user.id).catch(e => console.error("Quota release failed", e.message));
    throw error;
  }
}

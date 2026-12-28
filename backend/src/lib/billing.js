const DAY = 24 * 60 * 60 * 1000;
export const PLAN_RANK = { free: 0, pro: 1, business: 2 };

// Must run inside a transaction that already locked the checkout row.
export async function activatePaidSession(client, session, userId, paidAt = new Date()) {
  const plan = session.plan || "pro";
  await client.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [userId]);
  const current = await client.query("SELECT plan,current_period_end FROM subscriptions WHERE user_id=$1 AND status='active' AND current_period_end>now() ORDER BY current_period_end DESC LIMIT 1", [userId]);
  const active = current.rows[0];
  // Same plan: add 30 days after the current end. Other plan: start now.
  const start = active?.plan === plan ? new Date(active.current_period_end) : paidAt;
  const end = new Date(start.getTime() + 30 * DAY);
  await client.query("UPDATE checkout_payments SET status='paid',paid_at=$1,period_end=$2 WHERE id=$3 AND user_id=$4", [paidAt, end, session.id, userId]);
  await client.query("UPDATE subscriptions SET status='expired',updated_at=now() WHERE user_id=$1 AND status='active' AND external_subscription_id<>$2", [userId, session.external_session_id]);
  await client.query("INSERT INTO subscriptions(user_id,provider,plan,external_subscription_id,status,current_period_end) VALUES($1,'SasPay',$2,$3,'active',$4) ON CONFLICT(external_subscription_id) DO UPDATE SET user_id=EXCLUDED.user_id,plan=EXCLUDED.plan,status='active',current_period_end=EXCLUDED.current_period_end,updated_at=now()", [userId, plan, session.external_session_id, end]);
  await client.query("UPDATE users SET plan=$1,updated_at=now() WHERE id=$2", [plan, userId]);
  return end;
}

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 email_verified BOOLEAN NOT NULL DEFAULT true,
 token_version INTEGER NOT NULL DEFAULT 0 CHECK(token_version>=0),
 plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','business')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_plan_check;
ALTER TABLE users ADD CONSTRAINT users_plan_check CHECK (plan IN ('free','pro','business'));
CREATE TABLE IF NOT EXISTS auth_tokens (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash TEXT NOT NULL UNIQUE,
 token_type TEXT NOT NULL CHECK(token_type IN ('email_verification','password_reset')),
 expires_at TIMESTAMPTZ NOT NULL,
 used_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_tokens_user_type_idx ON auth_tokens(user_id,token_type,expires_at DESC);

CREATE TABLE IF NOT EXISTS monthly_usage (
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 month_key DATE NOT NULL,
 request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
 PRIMARY KEY(user_id,month_key)
);
CREATE INDEX IF NOT EXISTS monthly_usage_month_idx ON monthly_usage(month_key);
-- Entitlements are assigned only after server-side payment status verification.
-- Never update users.plan from client requests.
CREATE TABLE IF NOT EXISTS saved_analyses (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 url TEXT NOT NULL,
 summary TEXT NOT NULL,
 content_type TEXT NOT NULL DEFAULT 'webpage',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS saved_analyses_user_created_idx ON saved_analyses(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS collections (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 120),
 description TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(user_id,name)
);
CREATE TABLE IF NOT EXISTS collection_items (
 collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
 analysis_id UUID NOT NULL REFERENCES saved_analyses(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(collection_id,analysis_id)
);
CREATE TABLE IF NOT EXISTS subscriptions (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 provider TEXT NOT NULL,
 plan TEXT NOT NULL DEFAULT 'pro' CHECK(plan IN ('pro','business')),
 external_subscription_id TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL CHECK(status IN ('active','cancelled','expired','pending')),
 current_period_end TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_user_status_idx ON subscriptions(user_id,status);
CREATE TABLE IF NOT EXISTS google_integrations (
 user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 refresh_token_encrypted TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 provider TEXT NOT NULL,
 provider_event_id TEXT NOT NULL,
 event_type TEXT NOT NULL,
 processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(provider,provider_event_id)
);
CREATE TABLE IF NOT EXISTS checkout_payments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 provider TEXT NOT NULL DEFAULT 'SasPay',
 plan TEXT NOT NULL DEFAULT 'pro' CHECK(plan IN ('pro','business')),
 external_session_id UUID NOT NULL UNIQUE,
 amount_xof NUMERIC(12,2) NOT NULL CHECK(amount_xof>0),
 status TEXT NOT NULL CHECK(status IN ('pending','paid','failed','cancelled','expired')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 paid_at TIMESTAMPTZ,
 period_end TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS checkout_payments_user_status_idx ON checkout_payments(user_id,status,created_at DESC);

ALTER TABLE checkout_payments ADD COLUMN IF NOT EXISTS checkout_url TEXT;

ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'pro';
ALTER TABLE checkout_payments ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'pro';
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='subscriptions_plan_check') THEN
  ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_plan_check CHECK(plan IN ('pro','business'));
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='checkout_payments_plan_check') THEN
  ALTER TABLE checkout_payments ADD CONSTRAINT checkout_payments_plan_check CHECK(plan IN ('pro','business'));
 END IF;
END $$;

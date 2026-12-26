CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS monthly_usage (
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 month_key DATE NOT NULL,
 request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
 PRIMARY KEY(user_id,month_key)
);
CREATE INDEX IF NOT EXISTS monthly_usage_month_idx ON monthly_usage(month_key);
-- Subscription/payment activation must be performed only by a verified server-side payment webhook.
-- Do not update users.plan from client requests.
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
 external_subscription_id TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL CHECK(status IN ('active','cancelled','expired','pending')),
 current_period_end TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_user_status_idx ON subscriptions(user_id,status);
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
 external_session_id UUID NOT NULL UNIQUE,
 amount_xof NUMERIC(12,2) NOT NULL CHECK(amount_xof>0),
 status TEXT NOT NULL CHECK(status IN ('pending','paid','failed','cancelled','expired')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 paid_at TIMESTAMPTZ,
 period_end TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS checkout_payments_user_status_idx ON checkout_payments(user_id,status,created_at DESC);
\nALTER TABLE checkout_payments ADD COLUMN IF NOT EXISTS checkout_url TEXT;\n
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

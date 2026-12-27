## SasPay integration guardrails

- Use official SasPay docs and OpenAPI; never invent request fields, statuses, or event types.
- Base URL: sandbox https://sandbox-api.saspay.me/api/v1; production https://api.saspay.me/api/v1.
- API calls only from backend. Keep SASPAY_API_KEY secret, never in extension, portal, source, or logs.
- Hosted checkout POST /checkout-sessions/ expects amount as a decimal string, currency XOF, customer email/name; optional country BJ, return_url, metadata.
- Hosted checkout session creation does not document support for Idempotency-Key; deduplicate pending session creation server-side.
- Confirm a paid session with backend GET /checkout-sessions/{id}/status/; only grant entitlement when provider status is PAID and transaction_status SUCCESS. Do not trust redirect query params.
- SasPay webhooks: verify HMAC SHA-256 on timestamp + "." + exact raw body; headers X-Webhook-Signature, X-Webhook-Timestamp, X-Webhook-Event; reject timestamps beyond 300 seconds. Compare signature in constant time.
- Webhook events use envelope {event,data}; transaction success event type is transaction.success. Store idempotency key based on event type + transaction data ID.
- Pro purchase is a one-time hosted checkout for 30 days in current implementation, with manual renewal. Recurring automatic subscription is not implemented.
- Sandbox tests first. Never switch to sk_live_ without owner approval and verified merchant setup.

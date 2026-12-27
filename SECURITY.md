# Security policy — WebIntel AI (draft)
## Supported version
The current development branch is pre-release. No production SLA is offered.
## Reporting a vulnerability
Please do not publish credentials, tokens, personal data, or exploit details in public issues. A private security contact must be configured by the maintainer before public launch. Until that contact is added, keep the report private through the repository owner’s available GitHub security reporting channel.
## Security controls in current code
- Passwords hashed with bcrypt; JWT bearer auth with issuer/audience validation.
- User records and plan are loaded server-side for protected requests.
- Zod request validation, JSON payload caps, rate limiting, restricted CORS.
- AI provider secrets remain server-side; user-submitted webpage text is treated as untrusted prompt data.
- Billing webhook scaffold uses HMAC SHA-256 validation and provider event idempotency.
## Known launch blockers
- No production deployment or security audit has been completed.
- Provider-specific SaaSPay signature/event integration must be validated against official docs and sandbox.
- Token storage in portal localStorage requires production authentication lifecycle review.
- Data retention, account deletion and a public security contact must be defined before release.

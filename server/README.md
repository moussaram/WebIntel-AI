# Server (licenses and AI summaries)
1. Deploy this folder as a Node web service with HTTPS. Start command: `node index.js`.
2. Set `LICENSE_SECRET` (32+ random characters) and `AI_API_KEY` as environment variables. Never commit them.
3. After a customer pays, create a key: `LICENSE_SECRET=... node make-key.js client@example.com 1`.
4. In the extension Settings, set the backend URL and paste the key.

Payments are manual for now: connect a payment provider webhook once one is chosen.
A key cannot be revoked before it expires (changing the secret revokes all keys).
Free-plan limits are enforced in the extension only, so a technical user can bypass them. AI calls are protected by the server.

# Production CSP — report-only rollout

The existing SEO build generates a default Content-Security-Policy-Report-Only
header. It now uses a purpose-specific policy for the production app, preserving
the existing behavior of respecting separately configured CSP headers.

- Production API and HeyCatch: connections only.
- Google Analytics: Google-documented non-advertising script/connection/image
  origins. Existing consent and HeyCatch masking are unchanged.
- Cloudflare Turnstile: script and frame access.
- FlagCDN: images only. Same-origin assets include the Oracle portrait.
- Dynamic inline CSS is allowed for application styling, not inline JavaScript.
- No localhost, global wildcard, unsafe-eval or unsafe-inline JavaScript.

Unknown external image/media origins, custom checkout flows and other integrations
must be inventoried in report-only testing. Do not switch to enforcement until
registration, login, billing, consent, player cards, export, saved media and
Oracle leaderboards have been tested and the required origins verified.
This is a source-allowlist policy, not a complete nonce/hash-based strict CSP.

The leaderboard API retains the five-second aggregation limit, authentication,
rate limit and concurrency cap. Failed queries log only a metric, category,
numeric driver code (when present) and elapsed milliseconds. Mongo code 50
indicates a query timeout; actual production logs must confirm the failure.

No database migration is required.

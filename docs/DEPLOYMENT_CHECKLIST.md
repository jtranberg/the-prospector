# The Prospector – Production Deployment Checklist

**Version:** 1.0
**Platform:** The Prospector SaaS
**Company:** App Intelligence
**Last Updated:** December 28, 2026

---

# Pre-Deployment

## Code Quality

* [ ] All code committed to Git
* [ ] No merge conflicts
* [ ] ESLint passes
* [ ] Build completes successfully
* [ ] No console errors
* [ ] No unused imports
* [ ] Environment variables verified

---

# Automated Testing

Deployment is **not permitted** unless all automated tests pass.

Run:

```bash
npm test -- --run
npm run build
```

Current minimum requirements:

* [x] Auth Lifecycle Tests
* [x] Auth Edge Case Tests
* [x] Prospect API Tests
* [x] Health Check Tests

**Targeted December milestone checks** (run in the application repository):

```bash
node --test tests/prospector-score.node.mjs tests/prospector-score-cache.node.mjs tests/prospector-goalie.node.mjs tests/public-read-optimization.node.mjs tests/prospector-network.node.mjs
npm test -- --run src/api/tests/prospects.test.js src/api/tests/network.test.js
```

Record actual full-suite totals from the current run instead of relying on historical counts.

---

# Backend Verification

Verify:

* [ ] Athlete and auth MongoDB connections
* [ ] Optional Network database connected when feature enabled; relationship unique index present
* [ ] JWT authentication
* [ ] Password reset
* [ ] Delete My Data
* [ ] Protected routes
* [ ] API Health endpoint
* [ ] Request logging
* [ ] Error handler enabled

Health endpoint:

```
GET /api/health
```

Expected response after the optional Network feature is configured and enabled:

```json
{
  "ok": true,
  "service": "The Prospector API",
  "networkDatabase": "Connected"
}
```

---

# Frontend Verification

Confirm:

* [ ] Login
* [ ] Logout
* [ ] Register
* [ ] Forgot Password
* [ ] Reset Password
* [ ] Change Password
* [ ] Delete My Data
* [ ] Dashboard loads
* [ ] Prospect search
* [ ] Prospect enrichment
* [ ] Hockey card display
* [ ] Export card
* [ ] World Map
* [ ] Google Search links
* [ ] Manual prospect data entry
* [ ] Skater and goalie card, score and export checks
* [ ] Version-aware database recruiting summary; goalie excluded from skater ranking
* [ ] Eligible adult follow, refresh persistence, unfollow and refresh
* [ ] Youth/unknown-age/opted-out profile has no Network panel
* [ ] Private follower identities and small-count aggregates not exposed

---

# Trust & Compliance

Verify documentation is accessible:

* [ ] Privacy Policy
* [ ] Terms of Service
* [ ] Cookie Policy
* [ ] Trust Center
* [ ] Security
* [ ] Responsible AI
* [ ] Accessibility
* [ ] Data Sources
* [ ] Compliance
* [ ] Release Notes
* [ ] System Architecture
* [ ] About

---

# Security

Confirm:

* [ ] JWT_AUTH_SECRET configured
* [ ] MongoDB credentials secured
* [ ] MONGODB_NETWORK_URI stored server-side only; separate database namespace, no VITE_ URI or Git secret
* [ ] Network outage is isolated; configured network cleanup failure does not report account deletion as successful
* [ ] HTTPS enabled
* [ ] CORS configured
* [ ] Password hashing (bcrypt)
* [ ] Authentication middleware enabled
* [ ] Error responses do not expose sensitive information

---

# Performance

Verify:

* [ ] API startup successful
* [ ] Database indexes present
* [ ] Search performs correctly
* [ ] Pagination working
* [ ] Dashboard loads quickly
* [ ] No failed network requests

---

# Production Environment

Confirm:

* [ ] Render deployment healthy
* [ ] Netlify deployment healthy
* [ ] Environment variables configured
* [ ] API reachable
* [ ] Frontend connected to production API

---

# Launch Approval

Deployment may proceed only if:

* [ ] Build succeeds
* [ ] All automated tests pass
* [ ] Manual verification completed
* [ ] No critical issues remain
* [ ] Version number updated
* [ ] Release notes updated

---

# Prior production baseline and December development verification

**Database**

* 261,000+ hockey prospects across 109 countries (December local snapshot)
* Global prospect intelligence platform
* World map visualization
* Elite enrichment
* Hockey card exports
* Google search integration

**Authentication**

* Registration
* Login
* Logout
* Password change
* Forgot password
* Password reset
* Delete My Data (account and associated network cleanup)

**Testing**

* Local targeted scoring, cache and network tests reported passing; full-suite totals and live deployment to be verified
* API health monitoring
* Request logging
* Global error handling

---

**Deployment Rule**

> **The Prospector must never be deployed unless the full automated test suite passes successfully.**

---

© App Intelligence – The Prospector

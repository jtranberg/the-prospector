# Prospector Security Test Matrix

**Project:** Dave Hall's Prospector  
**Version:** 1.0  
**Created:** July 2026

---

# Objective

Verify that Prospector is secure for production deployment by testing
authentication, authorization, API security, database separation,
input validation, deployment configuration, and SaaS tenant isolation.

Every test should receive one of the following statuses:

- ⬜ Not Tested
- 🟡 Needs Investigation
- ✅ Pass
- ❌ Fail
- 🔧 Fixed

---

# Test Environment

Frontend:
- Netlify Production
- Netlify Preview

Backend:
- Render API

Database:
- MongoDB Atlas
- Users Database
- Prospects Database

Accounts:

| Account | Role |
|----------|------|
| Admin | Administrator |
| User A | Standard User |
| User B | Standard User |

---

# Section 1 - Authentication

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| Login with valid credentials | Success | ⬜ | |
| Invalid password | Generic error only | ⬜ | |
| Unknown email | Generic error only | ⬜ | |
| Missing JWT | 401 Unauthorized | ⬜ | |
| Invalid JWT | 401 Unauthorized | ⬜ | |
| Expired JWT | 401 Unauthorized | ⬜ | |
| Logout | Token becomes unusable | ⬜ | |
| Password hash returned by API | NEVER | ⬜ | |

---

# Section 2 - Authorization

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| User accesses own profile | Allowed | ⬜ | |
| User accesses another profile | Denied | ⬜ | |
| User edits own profile | Allowed | ⬜ | |
| User edits another profile | Denied | ⬜ | |
| User promotes self to Admin | Denied | ⬜ | |
| Admin routes require admin role | Yes | ⬜ | |

---

# Section 3 - Prospect API

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| Public search works | Success | ⬜ | |
| Invalid player ID | 404 | ⬜ | |
| Enrichment works | Success | ⬜ | |
| API key exposed | NEVER | ⬜ | |
| Mongo connection exposed | NEVER | ⬜ | |
| Stack trace returned | NEVER | ⬜ | |

---

# Section 4 - Database Separation

Verify complete separation between Users and Prospects.

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| Prospect route returns user data | NEVER | ⬜ | |
| User route returns prospect internals | NEVER | ⬜ | |
| Password hash exposed | NEVER | ⬜ | |
| JWT secret exposed | NEVER | ⬜ | |
| Mongo URI exposed | NEVER | ⬜ | |

---

# Section 5 - SaaS Tenant Isolation

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| User A sees own data | Yes | ⬜ | |
| User A sees User B data | NEVER | ⬜ | |
| User A edits User B notes | Denied | ⬜ | |
| Workspace spoofing | Denied | ⬜ | |
| Manual notes isolated | Yes | ⬜ | |

---

# Section 6 - Input Validation

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| Empty search | Safe | ⬜ | |
| Extremely long search | Safe | ⬜ | |
| HTML input | Escaped | ⬜ | |
| JavaScript input | Escaped | ⬜ | |
| Mongo operators ($ne, $gt, etc.) | Rejected | ⬜ | |
| Unexpected JSON fields | Ignored | ⬜ | |

---

# Section 7 - API Abuse

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| Invalid HTTP methods | 405/404 | ⬜ | |
| Missing Content-Type | Safe | ⬜ | |
| Invalid JSON | Safe error | ⬜ | |
| Large request body | Safe | ⬜ | |
| Repeated requests | Rate limited | ⬜ | |

---

# Section 8 - Deployment

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| HTTPS enforced | Yes | ⬜ | |
| HTTP redirects | Yes | ⬜ | |
| CORS restricted | Yes | ⬜ | |
| .env exposed | NEVER | ⬜ | |
| Source maps exposed | Review | ⬜ | |
| Dev endpoints disabled | Yes | ⬜ | |

---

# Section 9 - Logging

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| Render logs useful | Yes | ⬜ | |
| User sees stack trace | NEVER | ⬜ | |
| Secrets logged | NEVER | ⬜ | |
| Mongo errors sanitized | Yes | ⬜ | |

---

# Section 10 - Performance & Availability

| Test | Expected Result | Status | Notes |
|------|-----------------|--------|------|
| Search under load | Stable | ⬜ | |
| Enrichment timeout | Graceful | ⬜ | |
| Mongo reconnect | Automatic | ⬜ | |
| API restart recovery | Automatic | ⬜ | |

---

# Section 11 - Future Features

When new features are added, they receive their own security review.

Examples:

- Digital Player Card Export
- AI Scouting Reports
- PDF Generation
- Image Uploads
- Team Workspaces
- Notes
- Sharing
- Public Profiles

---

# Security Checklist Before Every Release

- Authentication verified
- Authorization verified
- Input validation verified
- Tenant isolation verified
- API routes verified
- Deployment verified
- Secrets protected
- Database separation verified
- Logging reviewed
- Rate limiting verified

---

# Release Approval

| Item | Status |
|-------|--------|
| Authentication | ⬜ |
| Authorization | ⬜ |
| Database Security | ⬜ |
| API Security | ⬜ |
| Deployment | ⬜ |
| Performance | ⬜ |
| Release Approved | ⬜ |

---

**Goal:** Every production release should complete this checklist before deployment.
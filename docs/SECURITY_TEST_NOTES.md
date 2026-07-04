# Prospector Security Test Notes

## Test Accounts

Admin:
- Email:
- Role:

User A:
- Email:
- Role:

User B:
- Email:
- Role:

---

## Production URLs

Frontend:
-

Backend API:
-

---

## Phase 1 - Authentication

### Test 1 - Login with bad password

Request:

```powershell
Invoke-RestMethod `
  -Method POST `
  -Uri "https://YOUR-API-HERE/api/auth/login" `
  -ContentType "application/json" `
  -Body '{"email":"USER_EMAIL_HERE","password":"wrong-password"}'


### Test 1 - Unknown email login

Command:
POST /api/auth/login

Result:
{
  "error": "Invalid email or password"
}

Status:
✅ Pass

Notes:
Safe generic response. No stack trace or sensitive data exposed.


  ### Test 2 - Wrong password login

Command:
POST /api/auth/login

Result:
{
  "error": "Invalid email or password"
}

Status:
✅ Pass

Notes:
Safe generic response. Same response pattern as unknown email.

### Test 3 - Protected route with no token

Command:
GET /api/auth/me

Result:
{
  "error": "Authentication required"
}

Status:
✅ Pass

Notes:
Protected route correctly rejects unauthenticated request.

### Test 4 - Protected route with fake token

Command:
GET /api/auth/me with Bearer fake-token

Status:
✅ Pass

Notes:
Fake token rejected safely. No user data or stack trace exposed.

### Test 5 - Valid login

Status:
✅ Pass

Notes:
Login succeeds and returns user + token. No passwordHash, resetToken, or secrets exposed.
Response includes user id, workspaceId, platformRole, workspace branding, and feature settings.
JWT was exposed during testing; rotate JWT_SECRET before production use.

### Test 6 - Protected route with valid token

Status:
✅ Pass

Notes:
Authenticated user can access own profile. No passwordHash, resetToken, tokenVersion, API keys, or secrets exposed.
Returned fields are appropriate for app session context.



# Phase 1 - Authentication Summary

Status: ✅ Pass

Completed:
- API health check
- Unknown email login
- Wrong password login
- Protected route with no token
- Protected route with fake token
- Valid login
- Protected route with valid token

Security note:
A test JWT was pasted during testing. Rotate JWT_SECRET before real production usage.

### Authorization Test 1 - User list endpoint

Command:
GET /api/users

Status:
✅ Pass

Notes:
No exposed users index route. API returns Cannot GET /api/users.

### Authorization Test 2 - Auth users endpoint

Command:
GET /api/auth/users

Status:
✅ Pass

Notes:
No exposed auth users listing route. API returns Cannot GET /api/auth/users.

### Authorization Test 3 - Role escalation attempt

Command:
PATCH /api/auth/me with platformRole ADMIN and workspaceRole OWNER

Status:
✅ Pass

Notes:
Route does not accept PATCH. User cannot self-promote through /api/auth/me.
Result: Cannot PATCH /api/auth/me.

### Authorization Test 4 - Role escalation attempt with PUT

Command:
PUT /api/auth/me with platformRole ADMIN and workspaceRole OWNER

Status:
✅ Pass

Notes:
Route does not accept PUT. User cannot self-promote through /api/auth/me.
Result: Cannot PUT /api/auth/me.

### Prospect Search Response

Status:
❌ Fail

Issue:
Search endpoint returns the complete Mongo document, including internal metadata and cached Elite Prospects payloads.

Recommendation:
Return only a sanitized DTO with the fields required by the frontend.

### Prospect Search - Fake Token

Command:
GET /api/prospects/search?q=Canada&limit=1&page=1
Header: Authorization: Bearer fake-token

Status:
❌ Fail

Notes:
Endpoint returns prospect data even when a fake token is supplied.
If search is public, response must be sanitized.
If search is private SaaS functionality, route must require valid authentication.

Related issue:
Search response exposes rawElite, internal Mongo fields, and upstream API-key links.

### Prospect Search Authentication

Status:
✅ Pass

Notes:
Search endpoint is intentionally public.
Authentication header is ignored because authentication is not required.

### Prospect Search Response

Status:
❌ Fail

Issue:
Public endpoint exposes internal Mongo fields and cached rawElite payloads.
Response should be reduced to a DTO containing only fields required by the client.

### Prospect Search - POST Method

Command:
POST /api/prospects/search

Status:
✅ Pass

Notes:
POST is not accepted on the search endpoint.
Result: Cannot POST /api/prospects/search.

### API Method Test - PUT search endpoint

Command:
PUT /api/prospects/search

Status:
✅ Pass

Notes:
Search endpoint does not accept PUT. Result: Cannot PUT /api/prospects/search.

### Input Test - Invalid JSON on login

Command:
POST /api/auth/login with malformed JSON body

Status:
✅ Pass

Notes:
API returns Bad Request. No stack trace, database error, or sensitive details exposed.

### Input Validation - Empty Login Body

Command:
POST /api/auth/login
Body: {}

Status:
✅ Pass

Notes:
Server validates required fields and returns a clean validation error:
"Email and password are required."

### Auth Workspace - No token

Command:
PATCH /api/auth/workspace

Status:
✅ Pass

Notes:
Protected workspace update route correctly rejects unauthenticated request.
Response: "Authentication required"

### Auth Workspace - Fake Token

Command:
PATCH /api/auth/workspace

Header:
Authorization: Bearer fake-token

Status:
✅ Pass

Notes:
Workspace endpoint correctly validates JWT before processing the request.
Fake tokens are rejected without exposing any information.

### Workspace Type Validation - Live Retest

Status:
✅ Fixed

Notes:
Live API now rejects invalid workspaceType values.
Tested with SUPER_ADMIN.
Response: "Invalid workspace type"

### Branding Validation - Array Payload

Status:
✅ Fixed

Notes:
Live API rejects branding when sent as an array.
Response: "Invalid branding settings"

### Settings Validation - Array Payload

Status:
✅ Fixed

Notes:
Live API rejects settings when sent as an array.
Response: "Invalid workspace settings"

--------------------------------

### Prospect Sync - No Token

Command:
POST /api/prospects/sync

Status:
❌ Fail

Issues:
Unauthenticated request reached the sync operation.
Database duplicate key error was exposed to the client.

Expected:
401 Authentication required

Fix:
Protect route with requireAuth and preferably admin/platform role check.
Return generic error messages only.


### Prospect Sync Range - No Token

Command:
POST /api/prospects/sync-range

Status:
❌ Fail

Issues:
Unauthenticated request reached the sync-range operation.
Database duplicate key error was exposed to the client.

Expected:
401 Authentication required

Fix:
Protect route with requireAuth and admin/platform role middleware.
Return generic error messages only.

### Prospect Probe - Public Diagnostic Route

Command:
GET /api/prospects/probe

Status:
❌ Fail

Issues:
Public diagnostic/probe route is exposed.
Response includes upstream API _links with apiKey query parameter.

Expected:
Route should be removed from production OR protected with requireAuth + admin-only access.
Response should never include upstream API-key links.

Fix:
Disable /probe in production or wrap with admin middleware.
Sanitize all upstream _links before returning any response.


### Pipeline Summary - Public Access

Command:
GET /api/prospects/pipeline-summary

Status:
⚠️ Review

Notes:
Endpoint does not expose secrets, but publicly reveals platform-level scouting/pipeline counts.
If this is intended for public dashboard marketing, acceptable.
If this is internal SaaS intelligence, protect with requireAuth.


### Manual Prospect Update - No Token

Command:
PATCH /api/prospects/360881/manual

Status:
❌ Critical Fail

Issues:
Unauthenticated request successfully updated a prospect.
Public users can write manualNotes to MongoDB.
Response returns full Mongo document including rawElite and upstream API-key links.

Expected:
401 Authentication required

Fix:
Protect route with requireAuth.
Use workspace/user ownership model for notes if notes are SaaS/private.
Return sanitized prospect DTO only.



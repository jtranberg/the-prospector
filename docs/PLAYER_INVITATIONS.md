# Player invitations — pilot
Adds the public /invite entry point to the rink and classic homepages, app navigation, and empty database search. All five current individual workspace roles can send and accept. No new public profile is created automatically.

## How it works
1. A visitor prepares the player's name, recipient email and optional photo. A standard invitation does not require a separate email permission checkbox; send only to appropriate recipients. Photo permission and youth guardian confirmation are still required where applicable.
2. A new member registers (existing Turnstile), selects a role and uses existing Stripe checkout. After the verified webhook activates a trial, the billing success screen returns to /invite. Existing members skip checkout. The draft is held for up to two hours in the same tab's session storage. The user explicitly confirms Send after membership becomes active.
3. Resend sends a single email with an invitation link, valid 14 days. The link holds a random token in its URL fragment; only its SHA-256 hash is stored server-side. Optional photo attachment is resized/re-encoded in-browser, permission-gated, size-limited and not retained by the application or added to public profiles. The recipient's mailbox retains any delivered attachment.
4. Recipient signs in with the invited email, starts an existing membership trial if needed, and explicitly accepts. A Player or Family member may also request a profile for verification, attesting that they are the adult player or authorized parent/guardian. Recognition is optional on both sides.
5. The invitation-originated PlayerClaim enters existing admin queue. Verify authority, eligibility, accuracy, existing profiles and public visibility before approval. An exact matching player name prevents automatic new record creation. On a newly approved, consent-backed profile, the existing ProspectCard displays Genesis Contributor name and date; this is attribution, not a separately minted or transferable card.
6. The sender sees sending/sent/failed/accepted status. Five sends per account/day, a unique inviter/recipient/player constraint, and the existing signed JWT/Stripe membership controls prevent anonymous sends and ordinary repeat sends. Email delivery failures need support review rather than automated re-send.

## Setup
Uses existing API environment variables RESEND_API_KEY, EMAIL_FROM, CLIENT_URL, MongoDB connections, Stripe secrets, and TURNSTILE registration configuration. CLIENT_URL should be the canonical HTTPS app origin (not the redirect domain). No new dependencies or env vars. Ensure Mongo auto-indexing or explicitly create the unique indexes on playerinvitations and playerclaims and the TTL counter index on invitationquotas before enabling. Confirm frontend deep links are served by SPA fallback and hockeycards.online redirects to the live app.

Privacy operations: unaccepted records are automatically purged after 30 days via TTL; quota counters after 48 hours. Account deletion removes associated invitation records and Genesis contributor display, and removes the deleting recipient’s pending invitation claims. Retain accepted provenance only as needed to administer verification and credit; process any consent withdrawal promptly through support before a broad rollout. Never treat email delivery as consent to publish a minor's identity, image or biography. Verify guardian authority and recipient permission in the existing claim approval queue. Do not send surprise promotional invitations.

## Verification
Dependency-free policy tests: `node --test tests/invitation-policy.node.mjs`. Full checkout/build and integration tests must be run in the actual repository environment. Before production, use Stripe test mode and controlled recipient addresses:
- New sender selects each role, cancels or completes checkout, and returns to the draft; no email before confirmed trial.
- Active sender sends with and without a permitted photo; unauthorized POST receives 401/403; quota and duplicate sends are rejected.
- Recipient opens link, mismatched account cannot preview/accept, matching email completes checkout and can accept; expired tokens fail.
- Confirm image is only attached to the email; verify recipient choice and admin approval, duplicate name guard, contributor credit with bilateral opt-in and no credit without consent.
- Test pending claim retry, failed delivery status, mobile homepage, and sign-in/checkout return. Test actual frontend build (`npm run build`) and API tests. Do not print flyers until redirect and this workflow are live.

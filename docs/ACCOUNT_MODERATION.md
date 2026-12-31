# Account moderation and subscription integrity

The Subscription Manager (admin only) now includes account-state filtering,
individual moderation controls and bulk selection of eligible unpaid accounts
on the current result page.

- Suspend / reinstate and ban / unban are distinct transitions. They revoke
  existing sessions and never change Stripe billing or the public athlete record.
  Reinstated members must log in again.
- Remove account archives an eligible unpaid account. The email remains
  reserved; existing billing records and the moderation history are retained.
  Removed users are excluded from ordinary user search and trial analytics.
  Select Removed (archive) to review them. There is no restore action for
  archived accounts in this release.
- A linked Stripe trial must be canceled explicitly. The API retrieves the
  subscription and verifies trial status, subscription ID, customer and user
  metadata before sending immediate cancellation. Paid, Ambassador, lifetime and
  linked-subscription accounts are not eligible for archival.
- For abandoned registrations with no linked subscription, staff should check
  Stripe if payment history is uncertain. An outstanding hosted checkout can
  complete after removal; a verified late trial is canceled by the checkout
  webhook. Unexpected paid billing is not canceled automatically and must be
  reconciled in Stripe. No refunds or Stripe customer deletion are performed.
- Removal attempts to clean outbound Network follows; a network outage does
  not unlock the account, but requires manual follow cleanup.
- Real bans are account/email based, not device/IP bans. A new email can still
  register. Existing bot-prevention and signup safeguards remain in place.
- Moderation reasons, administrator IDs, dates and actions are stored on the
  account. Do not include unnecessary personal information in reasons.
- This is not the private-data deletion workflow. Historical records and
  public athlete profiles are untouched.

Deploy the frontend and API together. No database migration or environment
variables are required; legacy accounts use the existing isActive flag.

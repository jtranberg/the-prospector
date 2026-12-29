# Prospector Network — first release

Prospector Network measures explicit follows of official adult hockey profiles
by signed-in member accounts. It is separate from Prospector Score, and does
not represent a scouting endorsement, athlete ability, unique real-world
people, verified professional connections or any private watchlist activity.

## Infrastructure

Set `MONGODB_NETWORK_URI` in `src/api/.env` for local development and the
backend host's private environment variables for production. Include the
intended separate database name in the URI and grant the application account
permission to read/write documents and create indexes in that database. Do
not put the URI in any VITE_ variable, Git commit, screenshot, or frontend code.

The server initializes the network connection independently and explicitly
creates the unique index before permitting writes. The primary athlete and
auth connections remain unchanged. If the URI is absent the feature is disabled;
if configuration/connection fails the feature returns 503 without preventing
the core API from serving. Health reports `networkDatabase` as Connected,
Unavailable or Disabled. Correct configuration and restart if initial
connection fails. Once the feature is enabled, do not remove the URI while
network data remains: account cleanup depends on access to that database.

One collection, `network_follows`, contains official athlete ID, authenticated
account ID, creation time and MongoDB object ID. The unique index on athlete
and actor prevents concurrent or repeated follows by the same account from
inflating counts. An actor index supports data deletion. No names, emails,
roles, locations, private watchlists, profiles or athletic scores are copied.

## Interaction and privacy

Only active members may read aggregate reach or create a follow. Unfollowing
is allowed for authenticated accounts even after membership expiry. Existing
relationships remain until unfollow or account deletion, so follower counts
include accounts that followed while eligible and have not removed the
relationship. No notifications, contact details or direct messaging are added.

Only original Elite Prospects profiles with trusted known-adult age (19+
using the existing date-of-birth policy), numeric official ID, no submitted/
restricted visibility and no opt-out flag are eligible. No youth/unknown-age
network counts, even for admins. Do not relax this until a separate
guardian-approved and reviewed model is implemented.

The server groups counts below five, including zero. It returns only the
viewing account's own follow status, the aggregate count when eligible, and
the milestone. It never returns follower identities. Five is a small-count
suppression choice, not a guarantee of anonymity; do not add organization,
role or location-level breakdowns without a privacy review. Existing private
scout/team watchlists are deliberately not counted or exposed.

After verifying an opt-out request offline, authorized staff can POST
`/api/network/athletes/<official-id>/opt-out` using their own admin token.
This sets the athlete's networkOptOut flag and deletes existing follows.
Suppression is applied even if the network cleanup initially fails; retry
once connected. Re-enabling requires a separate staff-verified decision.
Account data deletion also removes follows, and does not report success if
a configured network database is unavailable.

## Milestones

Genesis (<10), Rising Presence (10), Emerging Network (50), Established
Network (100), Expanding Reach (500), Global Presence (1,000), Global
Ambassador (10,000+). A small-count view has no exact progress indicator.
The tiers are editorial recognition, not a measure of athletic talent.

The panel sits beside/below the selected player card, outside the exported
hockey-card element so member-only engagement and interactive controls are
not inadvertently included in shareable digital cards.

## Validation and rollout

Run:
- `node --test tests/prospector-network.node.mjs`
- `npm test -- --run src/api/tests/network.test.js`
- `npm run build`

Restart the API. Verify `GET /api/health` from the frontend's configured API
origin shows networkDatabase: Connected. Select a known adult official profile
with a signed-in active member. Click Follow player, reload, verify Following,
then Unfollow and reload. Confirm the existing athlete/goalie score and export
work; inspect a youth/unknown-age profile to ensure no network panel appears.
Verify the actual network collection is in the separate network DB. Deploy the
API and frontend only after integration and browser acceptance tests.

Future release candidates: consent-backed reciprocal connections, a dedicated
user following list and private scout/team relationships, aggregate network
momentum calculated from retained daily counts, Genesis attribution links,
cross-sport IDs and opt-in share cards. They are not implemented in this
release; do not populate these with estimated or fictional activity.

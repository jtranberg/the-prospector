# December 28, 2026 — Intelligence and Network milestone

**Status:** Development milestone; locally verified. This entry does not certify a production deployment.

## Added

- Versioned Prospector Score for hockey skaters (`hockey-skater-1.1.0`), with a common scoring policy, explicit eligibility, sample weighting and consistent card tiers.
- Position-specific goaltender beta (`hockey-goalie-0.1.0`), using saved regular-season shots and saves with a sample adjustment. Goalie cards expose save percentage, goals against average and other goalkeeping statistics.
- Prospector Network v1: a third, separately configured MongoDB connection; authenticated follow/unfollow; unique account-to-athlete relationships; editorial reach milestones; account-deletion and staff opt-out cleanup.
- Guided role-specific invitations, guardian safeguards and consent-backed Genesis contributor attribution, with per-day member/Founder quotas and administrator exemption from the daily quota.

## Improved

- Unified skater recruiting-pipeline thresholds and card scoring, with MongoDB parity tests.
- Version-aware dashboard session caching; older or incompatible pipeline counts are not displayed as current.
- Goalies remain separate from skater leaderboards and recruiting-pipeline comparisons.
- Network engagement is separate from performance; small counts are grouped and follower identities remain private.

## Validation

The developer reported successful focused scoring, API, cache and network test runs and production builds in the local repository. The local dashboard showed the new skater and goalie cards, versioned pipeline counts, and the Network UI. Local startup confirmed all three database connections, including the Network database. These targeted checks overlap and must not be added to an outdated historical test total. Verify a full regression run, follow/unfollow persistence and production health after deployment.

No historically validated predictive score, league-strength calibration, global goalie pipeline, private-watchlist popularity count, public follower identity or youth network profile is claimed by this milestone.

See [Intelligence and Network](PROSPECTOR_INTELLIGENCE_AND_NETWORK.md) for the scope and limitations.

---

# Version 1.1 UAT Candidate

**Release Date:** August 2026
**Status:** Pre-Release / User Acceptance Testing

## Added

### Accounts & Workspaces

- Multi-role account registration
- Role-specific workspace creation
- Custom workspace names and branding
- Workspace settings management
- Persistent authentication sessions
- Account and workspace identity throughout the application

### Memberships & Billing

- Stripe subscription integration
- 14-day free trial support
- Dedicated Scout membership
- Dedicated Player membership
- Dedicated Family membership
- Dedicated Media membership
- Dedicated Fan membership
- Role-specific Stripe checkout routing
- Subscription status synchronization through Stripe webhooks
- Billing dashboard
- Subscription cancellation at period end
- Subscription resume support
- Continued platform access during remaining trial/subscription period
- Billing state persistence across sessions

### Role-Specific Experiences

#### Scout / Prospector
- Private scouting workspace
- Prospect search and intelligence tools
- Player enrichment workflow
- Scouting notes
- Podcast intelligence and summaries

#### Player
- Dedicated Player / Career experience
- Player profile and career workflows
- Player claim workflow
- Profile approval workflow
- Career-focused workspace

#### Family
- Dedicated Family Hub
- Player discovery
- Family-oriented career preservation experience

#### Media
- Dedicated Media Dashboard
- Media Desk workspace
- Media certification workflow
- Certification request submission
- Certification email workflow
- Player search
- Global hockey coverage visualization
- Career media contribution workflow
- Player enrichment contribution controls
- Certification-gated trusted contributor privileges

#### Fan
- Dedicated Fan Hub
- Player discovery experience
- Role-specific Fan access

### Administration

- Administrative user management
- Founder account creation
- Founder lifetime access
- Founder temporary-password workflow
- Founder-owned Scout workspace provisioning
- Founder accounts excluded from Stripe billing

### Quality Assurance

- Automated API test suite
- Billing integration tests
- Subscription cancellation tests
- Subscription resume tests
- Founder account tests
- Authentication tests
- Health endpoint tests
- Database availability health reporting
- 57 automated tests passing
- Structured User Acceptance Testing workbook
- Multi-role sandbox subscription testing

## Improved

- Registration now routes users to the correct role-specific membership
- Subscription access recognizes active and trialing accounts
- Workspace changes update the active application session
- Workspace branding responsiveness in desktop navigation
- Billing state synchronization
- Stripe webhook handling
- Authentication session restoration
- Role-specific dashboard routing
- Subscription success flow
- Navigation between account settings and dashboards

## Security & Access Control

- Subscription-aware route protection
- Role-specific application experiences
- Media certification separated from paid Media membership
- Founder lifetime-access bypass
- Authenticated billing operations
- Stripe webhook signature verification
- Certification-gated Media contribution privileges

## Testing

The 1.1 UAT Candidate completed local integration testing across:

- Scout
- Player
- Family
- Media
- Fan

Validated workflows include:

- Registration
- Role selection
- Stripe sandbox checkout
- 14-day trial activation
- Correct role assignment
- Correct dashboard routing
- Stripe webhook synchronization
- MongoDB subscription persistence
- Cancellation at period end
- Trial/subscription resumption
- Continued access during the remaining trial period
- Logout/login persistence
- Media certification requests
- Workspace branding changes

Automated test status:

**57 tests passed across 7 test files.**

---

# Version 1.0 Professional Edition

**Release Date:** June 2026
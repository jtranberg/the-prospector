# Prospector Score and Prospector Network

**Platform edition:** 2.0 Professional Edition
**Revision:** December 28, 2026
**Maintained by:** App Intelligence (Canada)
**Status:** Development milestones locally verified; production activation/verification pending confirmation.

The December 28 local dashboard showed 261,557 athlete records spanning 109 countries.

The Prospector has two independent dimensions of athlete intelligence. Performance-based screening and community engagement must never be combined into a player's athletic score.

## Prospector Score — performance screening

| Model | Version | Scope |
| --- | --- | --- |
| Hockey skater | `hockey-skater-1.1.0` | Recorded points per game, game-sample weighting, age, upside, position, penalty-minute heuristic |
| Hockey goaltender beta | `hockey-goalie-0.1.0` | Saves divided by shots faced; minimum game/shot requirements and shot-sample weighting |

The models use recorded sports statistics rather than a score supplied by the data provider. They are transparent deterministic screening heuristics, **not** validated career forecasts, draft probabilities, or measures of a person's value. Goaltender GAA, wins, shutouts and time on ice are shown as context rather than counted as additional model factors. Missing or insufficient data remains unscored. The numerical scales are not calibrated to each other; skater recruiting/leaderboard views remain skater-only.

Skater cards use Bronze, Silver, Gold, Diamond and Platinum tiers. The dashboard and card decision thresholds share an authoritative policy; a versioned pipeline summary prevents incompatible cached counts from masquerading as current results. A goalie receives a separate position-specific review signal, and is not given a skater invitation score.

## Prospector Network — community reach

The network records explicit follows of eligible official adult hockey profiles by member accounts. These are not verified reciprocal relationships or professional endorsements. Unique account/athlete relationships prevent repeated follows from inflating counts. Follower identities, roles, countries and individual team/scout interests are not exposed. Private scouting watchlists are not counted. Counts below five, including zero, are grouped as “Under 5”; this reduces exposure of small cohorts but is not an anonymity guarantee.

| Member-account followers | Editorial milestone |
| ---: | --- |
| Below 10 | Genesis |
| 10 | Rising Presence |
| 50 | Emerging Network |
| 100 | Established Network |
| 500 | Expanding Reach |
| 1,000 | Global Presence |
| 10,000+ | Global Ambassador |

The editorial panel is distinct from the exported hockey card and does not change the performance score. Youth, unknown-age, submitted/restricted and opted-out profiles are excluded from this initial network. There is no direct messaging, public follower directory, or automatic contact. Members can unfollow; staff can suppress opted-out profiles and remove existing follows. Account data deletion removes network relationships.

The invitation-originated Genesis contributor credit and the Network Genesis milestone are different concepts: the former is consent-backed profile attribution, the latter an editorial reach band. They are not linked automatically.

## Platform architecture

| Logical store | Responsibility |
| --- | --- |
| Athlete intelligence | Official player records, enrichment and statistics |
| Identity and workspaces | Accounts, roles, permission checks, memberships |
| Network | Explicit follow relationships and aggregate reach |

The optional network connection has its own configuration and indexed relationship collection. Its failure degrades network features without taking the core athlete and identity API offline. Credentials stay server-side and are never in browser configuration.

## Validation and next steps

The developer reported successful local scoring/cache/API/network regression tests and builds on December 28, and all three connections were observed in local startup output. The local player cards and recruiting-pipeline view were visually checked. Verify deployment, network persistence/removal, full regression coverage and data isolation before describing this version as production verified.

Future work: historically validate the scoring models with dated cohorts; calibrate skater/goalie models by league, age and position; evaluate goalie-specific leaderboards; design consent-backed reciprocal and cross-sport connections; develop network momentum only from real longitudinal data. None are implemented or validated merely by this document.

## Engineering references

- [Skater score methodology](PROSPECTOR_SCORE.md)
- [Goaltender beta methodology](PROSPECTOR_GOALIE_SCORE.md)
- [Network setup and operating procedures](PROSPECTOR_NETWORK.md)
- [Player invitations and Genesis contributor attribution](PLAYER_INVITATIONS.md)

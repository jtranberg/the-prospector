# Prospector Score — hockey skater baseline

**Version:** hockey-skater-1.1.0
**Purpose:** a transparent, repeatable screening signal for hockey skaters. The
score is calculated by The Prospector, not supplied by Elite Prospects. It is
not a verified scouting grade, a forecast of draft selection, an assessment of
a person's worth, or a probability of professional success.

## Method

The score uses the current recorded season's games and points, recorded age,
position, upside and penalty minutes. It does not use the provider's stored PPG
field: PPG is always points divided by games. No external API call is needed to
recalculate a score from an eligible record.

```
production = (points / games) × 40 × sample multiplier
raw = production + age bonus + upside bonus + position bonus − penalty risk
score = clamp(round(raw), 0, 100)
```

| Component | Current baseline |
| --- | --- |
| Game sample multiplier | 1–4 games: .25; 5–9: .45; 10–19: .65; 20+: 1.0 |
| Age | 16 or younger: +20; 17: +12; otherwise/unknown: +5 |
| Upside | Elite: +25; High: +15; otherwise/unknown: +8 |
| Position | C: +8; D: +6; other eligible skaters: +3 |
| Penalty minutes | More than 35: −8; otherwise: 0 |

The multiplier is a heuristic discount, **not a statistical confidence
interval**. A 17-year-old centre with 30 points in 20 games, Medium upside and
no penalty deduction scores 88. Age, upside and exact position bonuses are
legacy design assumptions, not learned coefficients. Imported upside is
normally Medium. The current implementation uses recorded age, not manually
overridden age.

## Tiers and review decisions

| Score | Card tier | Review signal |
| --- | --- | --- |
| 90–100 | Platinum | Invite Now |
| 80–89 | Diamond | Invite Now |
| 60–79 | Gold | Watch Closely |
| 40–59 | Silver | Monitor |
| 0–39 | Bronze | Low Signal |
| Unavailable | Unscored | Needs Data |

Hidden Gem uses score >= 70 **and actual, unrounded PPG >= 1**. Review signals
are recommendations to investigate further; they must not automate selection,
contact, recruiting or rejection, particularly for youth players.

## Data eligibility and boundaries

Goaltenders, records with an unavailable position, records with fewer than one
game, and records with missing/invalid/negative points are unscored. Zero points
with a valid game sample is a legitimate observation. Unknown age, upside and
penalty minutes receive their existing fallback treatment. Unknown position
tokens are explicitly handled; inconsistent or nonstandard position labels
should be audited. Some imported records convert absent statistics to zero
upstream, so existing historical records may not distinguish unknown and real
zero values; source completeness is a validation priority.

An unscored record is not a low-scoring player. Cards and loaded leaderboards
exclude it from numeric rankings. The database pipeline counts scored and
unscored records separately and retains its existing visibility restrictions.
The Team dashboard's saved watchlist scores are versioned snapshots; older
snapshots are labelled Refresh rather than passed off as current scores.

## Architecture and deployment

- Shared policy, assessment breakdown, tier and decision rules:
  `src/lib/prospectScoring.js`.
- MongoDB aggregation using the same versioned constants:
  `src/api/lib/prospectScorePipeline.js`.
- Database pipeline `GET /api/prospects/pipeline-summary` returns
  `scoreVersion`, `totalScored`, `inviteNow`, `watchClosely`, `needsData`
  (unscored), `belowReview` and `hiddenGems`.
- Dashboard checks the API score version rather than displaying incompatible
  pipeline counts. Deploy API and web frontend together; a version mismatch
  produces an unavailable count until both are current.
- Scores are recalculated, not migrated to MongoDB. No external API calls,
  new dependencies or player schema changes are required.
- Run `node --test tests/prospector-score.node.mjs` and
  `npm test -- --run src/api/tests/prospects.test.js`, then `npm run build`.
  On staging, verify a known skater, unknown/zero-game profile, goalie, search,
  card export at desktop and mobile widths, pipeline counts, and watchlist.
  Check aggregate latency with the full database before production rollout.

## Validation roadmap

Do not advertise the score as predictive until it has been validated against
historical outcomes. No historical outcome dataset or fitted coefficients
are included in this release.

1. Freeze dated, pre-outcome snapshots. Keep athlete identifiers, age at
   observation, season, league, position, games, points, source completeness and
   the score version. Do not substitute present-day stats into historical rows.
2. Agree on a prediction target and observation window before testing (for
   example, at least one NHL regular-season appearance within five years for a
   specified draft-age cohort). Only include athletes with complete outcome
   follow-up; never mark an unknown outcome as a failure. Separate women's and
   men's development pathways and different target competitions as appropriate.
3. Split by chronological cohort, separating players across splits. Keep the
   newest eligible cohort untouched until evaluation. Compare existing score
   with raw PPG and age-only baselines; report AUC, precision/recall at review
   thresholds, ranking lift and coverage, stratified by age, position and
   league. Assess score saturation and missing-data bias.
4. Develop league-strength adjustments from observed player transitions and
   historical competition outcomes, not assumed league weights. Evaluate age
   relative to league and position. Separate penalty-rate and sample effects
   before changing the existing raw PIM threshold.
5. Build a goaltender model only when reliable, comparable goalie-specific
   inputs (game/minute samples, save percentage and shot context where
   available) support it. Defencemen also need position-specific features
   beyond raw offensive production.
6. Publish a versioned scoring policy, limitations, cohort coverage and
   results. Change weights only after out-of-sample improvement and fairness
   checks. Preserve historical score version when storing future snapshots.

Every sport should have a distinct model version, validated on sport-specific
outcomes. A common 0–100 display does not establish comparability between
sports.

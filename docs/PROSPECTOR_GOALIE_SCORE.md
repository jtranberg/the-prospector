# Prospector Score — goaltender beta

Version: `hockey-goalie-0.1.0`. The original skater version stays
`hockey-skater-1.1.0`.

Providers supply recorded regular-season statistics; The Prospector calculates
a transparent position-specific screening signal. It is not a trained scouting
grade, a draft probability or a comparable ranking against skaters.

## Source fields

The observed provider response for an already-enriched goalie included GP
(games played), SA (shots against), SVS (saves), GA (goals against), SVP
(save percent on a 0–100 scale), GAA, SO (shutouts), W, L, T and TOI (minutes
and seconds). The API explicitly exposes only these mapped statistical
primitives, never raw provider payloads. Existing official records that have
this saved data require no extra enrichment call or database migration.
DTO fields also work in the public adult return-preview cache.

## Provisional formula

* At least three games and 100 shots faced are required, with integer,
  nonnegative shots and saves and saves no greater than shots.
* If GA is supplied, SA must equal SVS + GA. Verify inconsistent records.
* Exact save percentage = 100 × SVS / SA. Use counts rather than rounded SVP.
* Raw rating = clamp(70 + 8 × (save percentage − 90), 0, 100).
* Sample multiplier = min(1, SA / 500).
* Goalie Score = round(50 + (raw rating − 50) × sample multiplier).

The anchors (90%, 70, 8 points, 50, 100 shots and 500 shots) are explicit
design assumptions for the beta, **not observed league averages or empirically
estimated coefficients**. The multiplier is not a statistical confidence
interval. It shrinks low-volume performances toward 50 rather than granting
high ratings based on a few shots.

Example: 493 saves on 545 shots in 22 games, with 52 goals against, produces
90.4587% saves and a provisional score of 74. The provider's displayed
90.5% is rounded. GAA, wins, losses, ties, shutouts and TOI are contextual
statistics, not additional score factors: team defensive strength and
deployment influence them. The source team/photo association is not validated
by this calculation.

## Product behavior

* Goalie cards show goalie statistics instead of skater scoring statistics.
* Goalie Score is labelled Beta; the card review signal is Goalie Review,
  not an automatic invitation recommendation.
* Tables, selection and Team watchlist show position-specific scores tagged
  with (G); watchlist score snapshots carry the appropriate model version.
* Global recruiting pipeline, top loaded skaters and skater Hidden Gems
  deliberately remain skater-only. A separate goalie leaderboard/pipeline
  requires its own validation and benchmark; do not mix the models in a
  single numeric ranking.
* An unscored goalie remains unscored if the origin, data or sample is missing.
  No youth data visibility permissions are relaxed.

## Validation

Collect dated historical goalie snapshots by league, age and competition,
verify provider semantics including shot totals, and estimate league/season
benchmarks from reliable cohorts. Evaluate sample-weighting and performance
against subsequent goalie outcomes, with player-disjoint chronological
splits, coverage and uncertainty reporting. Consider expected goals/shot
quality, workload and league transitions only when reliable inputs exist.
Do not advertise this beta as a validated predictor.

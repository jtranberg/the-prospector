import test from "node:test";
import assert from "node:assert/strict";
import {
  PROSPECT_SCORE_VERSION, getProspectAssessment, getProspectScore,
  getProspectRank, getProspectDecision, isHiddenGem, getPPGValue,
} from "../src/lib/prospectScoring.js";

const skater = { position: "C", age: 17, upside: "Medium", games: 20, points: 30, pim: 0 };

test("versioned baseline provides an explainable 88/100 score", () => {
  const result = getProspectAssessment(skater);
  assert.equal(result.version, PROSPECT_SCORE_VERSION);
  assert.equal(result.score, 88);
  assert.equal(result.confidence, 1);
  assert.deepEqual(result.components, { production: 60, age: 12, upside: 8, position: 8, penalty: 0 });
});

test("small samples receive the existing confidence discounts", () => {
  for (const [games, points, expected, confidence] of [[1, 2, 48, .25], [5, 10, 64, .45], [10, 20, 80, .65], [20, 40, 100, 1]]) {
    const result = getProspectAssessment({ ...skater, games, points });
    assert.equal(result.score, expected);
    assert.equal(result.confidence, confidence);
  }
});

test("goalies and unclassifiable players have no numeric skater score", () => {
  for (const position of ["G", "g", " Goaltender ", "GK", "N/A", "", null]) {
    assert.equal(getProspectScore({ ...skater, position }), null);
  }
  assert.equal(getProspectAssessment({ ...skater, position: "G" }).reason, "goalie-model-pending");
  assert.equal(getProspectRank(null), "Unscored");
  assert.equal(getProspectDecision(null), "Needs Data");
});

test("missing, invalid or zero-game samples are unscored; actual zero points are valid", () => {
  for (const patch of [{ games: 0 }, { games: null }, { games: -1 }, { games: "NaN" }, { points: null }, { points: "" }, { points: -1 }]) {
    assert.equal(getProspectScore({ ...skater, ...patch }), null);
  }
  assert.equal(getProspectScore({ ...skater, points: 0 }), 28);
});

test("known age, upside, position and penalty risk are applied consistently", () => {
  assert.equal(getProspectScore({ ...skater, age: 16 }), 96);
  assert.equal(getProspectScore({ ...skater, age: 0 }), 81);
  assert.equal(getProspectScore({ ...skater, age: null }), 81);
  assert.equal(getProspectScore({ ...skater, pim: 36 }), 80);
  assert.equal(getProspectScore({ ...skater, pim: 35 }), 88);
  assert.equal(getProspectScore({ ...skater, position: "D", upside: "High", points: 0 }), 33);
});

test("tier thresholds match card labels and review decisions", () => {
  for (const [score, rank, decision] of [
    [0, "Bronze", "Low Signal"], [39, "Bronze", "Low Signal"], [40, "Silver", "Monitor"],
    [59, "Silver", "Monitor"], [60, "Gold", "Watch Closely"], [79, "Gold", "Watch Closely"],
    [80, "Diamond", "Invite Now"], [89, "Diamond", "Invite Now"], [90, "Platinum", "Invite Now"],
    [100, "Platinum", "Invite Now"],
  ]) {
    assert.equal(getProspectRank(score), rank);
    assert.equal(getProspectDecision(score), decision);
  }
});

test("hidden-gem threshold uses unrounded PPG and excludes unscored players", () => {
  assert.ok(isHiddenGem(70, { games: 200, points: 200 }));
  assert.equal(isHiddenGem(70, { games: 200, points: 199 }), false);
  assert.equal(isHiddenGem(null, skater), false);
  assert.equal(getPPGValue({ games: 0, points: 2 }), 0);
});

test("numeric strings and normalized positions are supported and score is capped", () => {
  assert.equal(getProspectScore({ ...skater, games: "20", points: "30", age: "17", position: " c " }), 88);
  assert.equal(getProspectScore({ ...skater, points: 200 }), 100);
  assert.equal(getProspectScore(null), null);
});

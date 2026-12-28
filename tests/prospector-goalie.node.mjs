import test from "node:test";
import assert from "node:assert/strict";
import { getAthleteAssessment, getAthleteScore, getGoalieAssessment, GOALIE_SCORE_VERSION, mapGoalieStats } from "../src/lib/goalieScoring.js";
import { getProspectScore } from "../src/lib/prospectScoring.js";
import { saveCardPreview, getFreshCard, resetReturnPreviews } from "../src/lib/returnPreview.js";

const sample = {
  position: "G", games: 22, eliteId: "142796", name: "Example goalie", yearOfBirth: 1993, canManageProfile: false,
  ...mapGoalieStats({ SA: 545, SVS: 493, GA: 52, SVP: 90.5, GAA: 2.45, W: 16, L: 5, SO: 1, T: 0, TOI: "1271:52" }),
};

test("observed 493-save 545-shot sample scores 74 on the provisional goalie scale", () => {
  const result = getAthleteAssessment(sample);
  assert.equal(result.version, GOALIE_SCORE_VERSION);
  assert.equal(result.score, 74);
  assert.equal(result.confidence, 1);
  assert.ok(Math.abs(result.savePercentage - 90.4587156) < 0.00001);
  assert.equal(getProspectScore(sample), null);
});

test("goalie small samples are unscored or discounted", () => {
  assert.equal(getGoalieAssessment({ ...sample, games: 2 }).score, null);
  assert.equal(getGoalieAssessment({ ...sample, goalieShots: 99, goalieSaves: 90, goalieGoalsAgainst: 9 }).score, null);
  const short = getGoalieAssessment({ ...sample, games: 5, goalieShots: 100, goalieSaves: 100, goalieGoalsAgainst: 0 });
  assert.equal(short.score, 60);
  assert.equal(short.confidence, 0.2);
});

test("inconsistent and missing goalie inputs never produce a fabricated score", () => {
  for (const patch of [
    { goalieSaves: null }, { goalieShots: null }, { goalieSaves: 546 }, { goalieShots: 544 },
    { goalieGoalsAgainst: 53 }, { goalieSaves: "" }, { goalieSaves: -1 }, { goalieShots: 500.5 },
  ]) {
    assert.equal(getAthleteScore({ ...sample, ...patch }), null);
  }
});

test("mapped stats expose only allowlisted validated values", () => {
  const stats = mapGoalieStats({ SA: "545", SVS: "493", GA: "52", SVP: 90.5, W: 0, GAA: -1, SO: "x", TOI: "1:80", private: "secret" });
  assert.equal(stats.goalieShots, 545);
  assert.equal(stats.goalieWins, 0);
  assert.equal(stats.goalieGaa, null);
  assert.equal(stats.goalieTimeOnIce, null);
  assert.equal(Object.hasOwn(stats, "private"), false);
  assert.equal(mapGoalieStats({}).goalieSaves, null);
});

test("wins and goals against average do not distort the shot-stopping score", () => {
  assert.equal(getAthleteScore({ ...sample, goalieWins: 0, goalieGaa: 6.8, goalieShutouts: 0 }), 74);
});

test("skater model remains unchanged and goalie data cannot override it", () => {
  const player = { ...sample, position: "C", age: 17, games: 20, points: 30, upside: "Medium" };
  assert.equal(getAthleteScore(player), 88);
  assert.equal(getGoalieAssessment(player).score, null);
});

test("return preview retains whitelisted goalie primitives for an adult card", () => {
  resetReturnPreviews();
  saveCardPreview("owner", "token", sample);
  const cached = getFreshCard("owner", "token", sample.eliteId);
  assert.equal(cached.goalieShots, 545);
  assert.equal(getAthleteScore(cached), 74);
  resetReturnPreviews();
});

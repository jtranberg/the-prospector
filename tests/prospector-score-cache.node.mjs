import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { cachedTotals, dashboardTotals, invalidateDashboardTotals } from "../src/lib/dashboardSession.js";
import { PROSPECT_SCORE_VERSION } from "../src/lib/prospectScoring.js";

const storage = new Map();
globalThis.sessionStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
};
beforeEach(() => {
  storage.clear();
  invalidateDashboardTotals();
});
const pipeline = {
  scoreVersion: PROSPECT_SCORE_VERSION,
  totalScored: 70, inviteNow: 20, watchClosely: 30,
  needsData: 30, belowReview: 20, hiddenGems: 10,
};
const loaders = (summary) => [
  async () => [{ nationality: "Canada", count: 100 }],
  async () => [{ position: "C", count: 100 }],
  async () => ({ total: 100, countries: 1, enriched: 25 }),
  async () => summary,
];

test("fresh and cached totals retain all versioned pipeline counts", async () => {
  const fresh = await dashboardTotals(loaders({ ...pipeline, privateField: "Do not cache" }));
  assert.deepEqual(fresh.pipeline, pipeline);
  assert.equal(Object.hasOwn(fresh.stats, "enriched"), false);
  assert.equal(Object.hasOwn(cachedTotals().stats, "enriched"), false);
  assert.deepEqual(cachedTotals().pipeline, pipeline);
  const second = await dashboardTotals([() => { throw Error("Unexpected fetch"); }]);
  assert.deepEqual(second.pipeline, pipeline);
});

test("old versionless totals are ignored after upgrading", async () => {
  storage.set("usp:dashboard:totals:v1", JSON.stringify({
    time: Date.now(), stats: {}, pipeline: { inviteNow: 999 }, countries: [], positions: [],
  }));
  assert.equal(cachedTotals(), null);
  assert.deepEqual((await dashboardTotals(loaders(pipeline))).pipeline, pipeline);
});

test("different or absent API versions are never treated as compatible cached counts", async () => {
  for (const scoreVersion of [undefined, "old-version"]) {
    const fresh = await dashboardTotals(loaders({ ...pipeline, scoreVersion }));
    assert.equal(fresh.pipeline.scoreVersion, scoreVersion);
    assert.equal(cachedTotals(), null);
  }
  assert.deepEqual((await dashboardTotals(loaders(pipeline))).pipeline, pipeline);
});

test("legacy shared dashboard snapshots containing private enrichment counts are erased", () => {
  storage.set("usp:dashboard:totals:v2", JSON.stringify({
    time: Date.now(), stats: { enriched: 37 }, pipeline, countries: [], positions: [],
  }));
  assert.equal(cachedTotals(), null);
  assert.equal(storage.has("usp:dashboard:totals:v2"), false);
});

import test from "node:test";
import assert from "node:assert/strict";
import { parseLeaderboardQuestion, validateLeaderboardRequest, googleTriviaUrl } from "../src/lib/assistantLeaderboards.js";
import { buildLeaderboardPipeline } from "../src/api/lib/assistantLeaderboardPipeline.js";

test("plain hockey statistics map to a fixed vocabulary", () => {
  for (const [question, metric] of [
    ["Who's the top goalies?", "svp"], ["top 5 goalies", "svp"], ["Most goals", "goals"],
    ["Most assists", "assists"], ["Most points", "points"], ["Points per game leaders", "ppg"],
    ["penalties", "pim"], ["Most shutouts", "shutouts"], ["Lowest GAA", "gaa"], ["Most goalie wins", "wins"],
  ]) assert.equal(parseLeaderboardQuestion(question)?.metric, metric, question);
});
test("supported league and explicit season are bounded", () => {
  const { type, ...request } = parseLeaderboardQuestion("Top 10 goals in the NHL 2025-2026");
  assert.equal(type, "leaderboard");
  assert.deepEqual(validateLeaderboardRequest(request), { metric: "goals", league: "NHL", season: "2025-2026", limit: 10 });
});
test("unsupported scope or metric direction does not silently broaden ranking", () => {
  for (const q of ["Most goals this season", "Most goals in Russia", "Top 100 goals", "Most goals and assists",
    "Most goals by Connor McDavid", "Most goals in 2025", "Highest GAA", "Most goals under 19"]) {
    assert.equal(parseLeaderboardQuestion(q)?.type, "scope", q);
  }
  assert.equal(parseLeaderboardQuestion("How does the Prospector Score work?"), null);
});
test("reject scripts and arbitrary query objects", () => {
  for (const q of ["<script>alert(1)</script>", "javascript:alert(1)", "&lt;script&gt;", "<img onerror=alert(1)>"]) {
    assert.equal(parseLeaderboardQuestion(q)?.type, "unsafe");
  }
  for (const body of [{ metric: { $ne: null } }, { metric: "__proto__" }, { metric: "goals", league: { $regex: ".*" } },
    { metric: "goals", limit: 999 }, { metric: "goals", season: "2025-2029" }, { metric: "goals", filter: {} }]) {
    assert.equal(validateLeaderboardRequest(body), null);
  }
});
test("Google trivia link is fixed, encoded and not a user-supplied destination", () => {
  const parsed = parseLeaderboardQuestion("most stitches...lol");
  assert.equal(parsed.type, "trivia");
  const url = new URL(googleTriviaUrl(parsed.query));
  assert.equal(url.origin, "https://www.google.com");
  assert.equal(url.pathname, "/search");
  assert.match(url.searchParams.get("q"), /stitches/);
  assert.equal(googleTriviaUrl("javascript:alert(1)"), null);
});
test("aggregation uses limited projection, filters private and submitted records, and sorts GAA ascending", () => {
  const stages = buildLeaderboardPipeline(validateLeaderboardRequest({ metric: "gaa", league: "NHL", limit: 5 }));
  assert.equal(stages[0].$match.profileVisibility.$ne, "private");
  assert.equal(stages[0].$match.$and[0].profileOrigin.$ne, "player_submitted");
  assert.equal(stages.find((stage) => stage.$sort).$sort.value, 1);
  assert.equal(stages.find((stage) => stage.$limit).$limit, 5);
  const projected = stages.at(-1).$project;
  for (const field of ["rawElite", "dateOfBirth", "manualNotes", "profileOwnerUserId", "imageUrl"]) assert.equal(projected[field], undefined);
});

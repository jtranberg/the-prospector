import test from "node:test";
import assert from "node:assert/strict";
import { productionReportOnlyCsp } from "../scripts/production-csp.mjs";
import { leaderboardFailureDetails } from "../src/api/lib/assistantLeaderboardDiagnostics.js";

const directives = new Map(productionReportOnlyCsp.split("; ").map((rule) => {
  const [name, ...sources] = rule.split(" ");
  return [name, sources];
}));

test("production script policy excludes inline scripts, eval and broad sources", () => {
  assert.deepEqual(directives.get("script-src"), [
    "'self'", "https://www.googletagmanager.com", "https://challenges.cloudflare.com",
  ]);
  assert.deepEqual(directives.get("script-src-attr"), ["'none'"]);
  assert.deepEqual(directives.get("object-src"), ["'none'"]);
  assert.deepEqual(directives.get("base-uri"), ["'self'"]);
  assert.deepEqual(directives.get("frame-ancestors"), ["'self'"]);
  assert.ok(!productionReportOnlyCsp.includes("unsafe-eval"));
  assert.ok(!/localhost|127\.0\.0\.1|https?:\s|(?:^|\s)\*(?:;|\s|$)/.test(productionReportOnlyCsp));
});

test("observed production integrations are allowed only for required resource types", () => {
  const connections = directives.get("connect-src");
  assert.ok(connections.includes("https://the-prospector.onrender.com"));
  assert.ok(connections.includes("https://in.heycatch.ai"));
  assert.ok(connections.includes("https://*.google-analytics.com"));
  assert.ok(directives.get("frame-src").includes("https://challenges.cloudflare.com"));
  assert.ok(directives.get("img-src").includes("https://flagcdn.com"));
  assert.ok(!directives.get("script-src").includes("https://in.heycatch.ai"));
  assert.ok(!directives.get("script-src").includes("https://the-prospector.onrender.com"));
});

test("leaderboard diagnostic recognizes query timeouts without leaking error details", () => {
  const error = { code: 50, message: "mongodb://private.example", stack: "secret" };
  assert.deepEqual(leaderboardFailureDetails("goals", error, 5021), {
    metric: "goals", category: "query_timeout", code: 50, elapsedMs: 5021,
  });
  assert.equal(leaderboardFailureDetails("svp", { name: "MongoNetworkError" }, 42).category, "network");
  assert.equal(leaderboardFailureDetails("svp", { name: "MongoServerSelectionError" }, 42).category, "server_selection");
  assert.deepEqual(leaderboardFailureDetails("points", { name: "unexpected secret", code: "secret" }, 12), {
    metric: "points", category: "other", code: null, elapsedMs: 12,
  });
});

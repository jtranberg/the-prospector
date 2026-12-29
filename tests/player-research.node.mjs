import test from "node:test";
import assert from "node:assert/strict";
import { buildPlayerResearchUrl } from "../src/lib/playerResearch.js";

test("research queries include provider as an alternative, not an exclusive search", () => {
  const url = new URL(buildPlayerResearchUrl({ name:"Connor McDavid", team:"Edmonton Oilers", league:"NHL" }));
  assert.equal(url.origin, "https://www.google.com");
  assert.equal(url.pathname, "/search");
  assert.equal(url.searchParams.get("q"), '"Connor McDavid" hockey Edmonton Oilers NHL (interview OR biography OR profile OR hometown OR family OR story OR "Elite Prospects")');
  assert.equal(url.searchParams.has("site"), false);
});

test("research URL encodes a name and skips empty team or league fields", () => {
  const url = new URL(buildPlayerResearchUrl({ name: "A & B", league: null }));
  assert.ok(url.searchParams.get("q").startsWith('"A & B" hockey ('));
  assert.equal(url.searchParams.has("B"), false);
  assert.ok(!url.searchParams.get("q").includes("undefined"));
});

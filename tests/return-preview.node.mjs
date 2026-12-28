import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  getCardPreview, saveCardPreview, getPagePreview, savePagePreview,
  getStatsPreview, saveStatsPreview, resetReturnPreviews, invalidatePlayerPreviews,
} from "../src/lib/returnPreview.js";
const adult = { eliteId: "123", name: "Adult Player", yearOfBirth: 1985, manualNotes: "private", canManageProfile: true, imageUrl: "https://example.com/photo.jpg" };
const youth = { ...adult, eliteId: "456", yearOfBirth: new Date().getUTCFullYear() - 12, dateOfBirth: "", manualDateOfBirth: "private" };
beforeEach(resetReturnPreviews);
test("restores an adult public card without private notes or permissions", () => {
  saveCardPreview("a", "token", adult);
  const p = getCardPreview("a", "token", "123");
  assert.equal(p.name, adult.name);
  assert.equal(p.imageUrl, adult.imageUrl);
  assert.equal(p.manualNotes, undefined);
  assert.equal(p.canManageProfile, undefined);
  assert.equal(getCardPreview("a", "token", "456"), null);
});
test("never previews submitted, private, youth or unknown-age cards", () => {
  for (const player of [{ ...adult, profileVisibility: "private" }, { ...adult, profileVisibility: "members" }, { ...adult, source: "player_submission" }, youth, { ...adult, yearOfBirth: undefined }]) {
    saveCardPreview("a", "token", player);
    assert.equal(getCardPreview("a", "token", player.eliteId), null);
  }
});
test("restores the same database query, sanitizes youth rows and avoids submitted pages", () => {
  savePagePreview("a", "token", "page1", [adult, youth], 100);
  const page = getPagePreview("a", "token", "page1");
  assert.equal(page.total, 100);
  assert.equal(page.players.length, 2);
  assert.equal(page.players[1].imageUrl, undefined);
  assert.equal(page.players[1].manualDateOfBirth, undefined);
  assert.equal(page.players[0].manualNotes, undefined);
  assert.equal(getPagePreview("a", "token", "page2"), null);
  savePagePreview("a", "token", "page1", [{ ...adult, profileVisibility: "members" }], 100);
  assert.equal(getPagePreview("a", "token", "page1"), null);
});
test("isolates accounts and token changes", () => {
  saveCardPreview("a", "token", adult);
  assert.equal(getCardPreview("b", "token", "123"), null);
  assert.equal(getCardPreview("a", "token", "123"), null);
  saveCardPreview("a", "token", adult);
  assert.equal(getCardPreview("a", "new-token", "123"), null);
});
test("invalidates previews after enrichment and clears on logout", () => {
  saveCardPreview("a", "token", adult);
  savePagePreview("a", "token", "page1", [adult], 1);
  saveStatsPreview("a", "token", {total: 1, countries: 1, enriched: 1, private: true});
  invalidatePlayerPreviews();
  assert.equal(getCardPreview("a", "token", "123"), null);
  assert.equal(getPagePreview("a", "token", "page1"), null);
  assert.deepEqual(getStatsPreview("a", "token"), {total: 1, countries: 1, enriched: 1});
  resetReturnPreviews();
  assert.equal(getStatsPreview("a", "token"), null);
});
test("expires the preview after five minutes", () => {
  const realNow = Date.now;
  try {
    const start = realNow();
    Date.now = () => start;
    saveCardPreview("a", "token", adult);
    Date.now = () => start + 300000;
    assert.equal(getCardPreview("a", "token", "123"), null);
  } finally { Date.now = realNow; }
});

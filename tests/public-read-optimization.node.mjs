import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readPublic, peekPublicRead, clearPublicReads } from "../src/lib/publicReadCache.js";
import { saveCardPreview, getFreshCard, getCardPreview, savePagePreview, getFreshPage, getPagePreview, resetReturnPreviews } from "../src/lib/returnPreview.js";
const player = { eliteId:"123", name:"Adult", yearOfBirth:1985, canManageProfile:false, genesisContributorName:null };
beforeEach(() => { clearPublicReads(); resetReturnPreviews(); });
test("one public request serves concurrent and subsequent readers", async () => {
  let calls = 0;
  const load = async () => { calls++; return {total:100}; };
  await Promise.all([readPublic("stats", load), readPublic("stats", load)]);
  assert.deepEqual(await readPublic("stats", load), {total:100});
  assert.equal(calls, 1);
  clearPublicReads();
  await readPublic("stats", load);
  assert.equal(calls, 2);
});
test("failed requests are retried and invalidated pending responses cannot repopulate", async () => {
  await assert.rejects(readPublic("stats", async () => { throw Error("offline"); }));
  assert.equal(peekPublicRead("stats"), null);
  let finish;
  const request = readPublic("stats", () => new Promise(resolve => { finish = resolve; }));
  await Promise.resolve();
  clearPublicReads();
  finish({total:1});
  await request;
  assert.equal(peekPublicRead("stats"), null);
  assert.deepEqual(await readPublic("stats", async () => ({total:2})), {total:2});
});
test("public aggregate cache expires", async () => {
  const realNow = Date.now;
  try {
    const start = realNow();
    Date.now = () => start;
    await readPublic("stats", async () => ({total:1}));
    Date.now = () => start + 300000;
    assert.equal(peekPublicRead("stats"), null);
  } finally { Date.now = realNow; }
});
test("only complete public adult cards can skip a recent fetch", () => {
  saveCardPreview("a","token",player);
  assert.equal(getFreshCard("a","token","123").name,"Adult");
  for (const p of [{...player,canManageProfile:true},{...player,manualNotes:"private"},{...player,profileVisibility:"members"},{...player,unexpected:"sensitive"}]) {
    saveCardPreview("a","token",p);
    assert.equal(getFreshCard("a","token","123"),null);
  }
});
test("only recent matching public database pages can skip a fetch", () => {
  savePagePreview("a","token","q",[player],1);
  assert.equal(getFreshPage("a","token","q").total,1);
  assert.equal(getFreshPage("a","token","different"),null);
  savePagePreview("a","token","q",[{...player,profileVisibility:"private"}],1);
  assert.equal(getFreshPage("a","token","q"),null);
  savePagePreview("a","token","q",[],0);
  assert.equal(getFreshPage("a","token","q"),null);
});
test("after 30 seconds reuse stops but the display preview remains", () => {
  const realNow = Date.now;
  try {
    const start = realNow();
    Date.now = () => start;
    saveCardPreview("a","token",player);
    savePagePreview("a","token","q",[player],1);
    Date.now = () => start + 30000;
    assert.equal(getFreshCard("a","token","123"),null);
    assert.equal(getFreshPage("a","token","q"),null);
    assert.ok(getCardPreview("a","token","123"));
    assert.ok(getPagePreview("a","token","q"));
  } finally { Date.now = realNow; }
});

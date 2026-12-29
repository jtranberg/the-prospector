import test from "node:test";
import assert from "node:assert/strict";
import { describeNetworkReach } from "../src/lib/networkMilestones.js";
import { isNetworkEligible, validNetworkAthleteId } from "../src/api/lib/networkPolicy.js";

const now = new Date("2026-12-28T00:00:00Z");
const adult = { eliteId:"123", source:"elite_prospects", profileOrigin:"elite_prospects", dateOfBirth:"1997-01-13" };
test("small counts return identical private summaries, including zero", () => {
  for (let count = 0; count < 5; count++) {
    assert.deepEqual(describeNetworkReach(count), { count:null, display:"Under 5", milestone:"Genesis", next:10, progress:null });
  }
  assert.equal(describeNetworkReach(5).count, 5);
});
test("milestones have unlimited network reach and bounded progress", () => {
  for (const [count, label] of [[5,"Genesis"],[10,"Rising Presence"],[50,"Emerging Network"],[100,"Established Network"],[500,"Expanding Reach"],[1000,"Global Presence"],[10000,"Global Ambassador"],[1000000,"Global Ambassador"]]) {
    const r = describeNetworkReach(count);
    assert.equal(r.milestone,label);
    assert.ok(r.progress === null || (r.progress >= 0 && r.progress <= 100));
  }
  assert.equal(describeNetworkReach(1000000).count, 1000000);
  assert.throws(() => describeNetworkReach(-1));
});
test("network eligibility is restricted to known adult official profiles", () => {
  assert.equal(isNetworkEligible(adult, now), true);
  for (const patch of [
    { dateOfBirth:"2010-01-01" }, { dateOfBirth:"2008-01-01" },
    { dateOfBirth:null }, { dateOfBirth:"bad", yearOfBirth:1990 },
    { source:"player_submission" }, { source:"csv" },
    { profileOrigin:"player_submitted" }, { profileVisibility:"members" },
    { networkOptOut:true }, { eliteId:"PLAYER-1" },
    { dateOfBirth:"2010-01-01", manualAge:"25" },
  ]) assert.equal(isNetworkEligible({...adult,...patch}, now), false);
  assert.equal(isNetworkEligible({ ...adult, dateOfBirth:null, yearOfBirth:1993 },now), true);
  assert.equal(isNetworkEligible({ ...adult, dateOfBirth:null, yearOfBirth:2007 },now), false);
});
test("only bounded numeric official IDs are accepted", () => {
  assert.equal(validNetworkAthleteId("142796"),true);
  for(const id of [null, 42, "", "PLAYER-42", "1/2", "1".repeat(21), { $ne:null }]) assert.equal(validNetworkAthleteId(id),false);
});

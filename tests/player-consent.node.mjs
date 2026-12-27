import { test } from "node:test";
import assert from "node:assert/strict";
import { ageFromBirthDate, readClaimConsent, validVerification, redactProspect, isKnownAdult, prospectVisibilityFilter } from "../src/api/lib/playerConsent.js";
const today = new Date("2026-12-27T00:00:00Z");
const adult = { applicantCapacity: "adult_player", dateOfBirth: "2007-12-27", authorityConsent: true };
const guardian = { applicantCapacity: "parent_guardian", dateOfBirth: "2013-06-01", authorityConsent: true };

test("19th birthday and validated dates", () => {
  assert.equal(ageFromBirthDate("2007-12-27", today), 19);
  assert.equal(ageFromBirthDate("2007-12-28", today), 18);
  for (const date of ["2025-02-30", "2027-01-01", "", "2000"]) assert.equal(ageFromBirthDate(date, today), null);
});
test("adult player only, guardian family only, never checkbox bypass", () => {
  assert.ok(readClaimConsent(adult, "PLAYER", today).consent);
  assert.ok(readClaimConsent(guardian, "FAMILY", today).consent);
  assert.ok(readClaimConsent({ ...adult, dateOfBirth: guardian.dateOfBirth }, "PLAYER", today).error);
  assert.ok(readClaimConsent(guardian, "PLAYER", today).error);
  assert.ok(readClaimConsent(guardian, "FAN", today).error);
  assert.ok(readClaimConsent(adult, "FAMILY", today).error);
  assert.ok(readClaimConsent({ ...guardian, authorityConsent: "true" }, "FAMILY", today).error);
});
test("independent verification and optional sharing consent are required", () => {
  const { consent } = readClaimConsent({ ...guardian, shareCard: true }, "FAMILY", today);
  const verification = { authorityVerified: true, ageVerified: true, verificationReference: "Independent review test" };
  assert.equal(validVerification({}, verification), false);
  assert.equal(validVerification({consent}, verification), false);
  assert.equal(validVerification({consent}, {...verification, sharingVerified: true}), true);
  assert.equal(validVerification({consent}, {...verification, ageVerified: false, sharingVerified: true}), false);
});
test("private by default, sharing explicit", () => {
  assert.equal(readClaimConsent(guardian, "FAMILY", today).consent.shareCard, false);
  assert.equal(readClaimConsent({...guardian, shareCard:"true"}, "FAMILY", today).consent.shareCard, false);
});
test("limited cards never expose personal data to other viewers", () => {
  const player = {profileOrigin:"player_submitted", profileOwnerUserId:"owner", profileAuthorityVerifiedAt: today,
    name:"Athlete", team:"Team", dateOfBirth:"2013-06-01", imageUrl:"photo", manualNotes:"private", genesisContributorName:"Contributor"};
  assert.deepEqual(redactProspect({...player}, player, {id:"other"}), {name:"Athlete", team:"Team", genesisContributorName:"Contributor"});
  assert.equal(redactProspect({...player}, player, {id:"owner"}).dateOfBirth, "2013-06-01");
});
test("existing youth and unknown-age records hide exact dates, photos and notes", () => {
  const player = {name:"Athlete", dateOfBirth:"2015-01-01", imageUrl:"photo", manualNotes:"private"};
  assert.deepEqual(redactProspect({...player}, player), {name:"Athlete"});
  assert.equal(isKnownAdult({yearOfBirth:2007}, today), false);
  assert.equal(isKnownAdult({yearOfBirth:2006}, today), true);
  assert.equal(isKnownAdult({}, today), false);
});
test("member-only filter requires actual membership, owner filter always scoped", () => {
  assert.equal(prospectVisibilityFilter().profileOrigin.$ne, "player_submitted");
  assert.equal(prospectVisibilityFilter({id:"x",membershipActive:false}).$or.length, 2);
  assert.equal(prospectVisibilityFilter({id:"x",membershipActive:true}).$or.length, 3);
});

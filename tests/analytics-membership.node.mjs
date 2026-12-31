import test from "node:test";
import assert from "node:assert/strict";
import { analyticsMembershipType } from "../src/api/lib/analyticsMembership.js";

const category = overrides => analyticsMembershipType({
  platformRole: "USER", plan: "scout", ...overrides,
});

test("Ambassador membership takes precedence over billing state; admins are excluded", () => {
  assert.equal(category({ plan: "founder", lifetimeAccess: true }), "ambassador");
  assert.equal(category({ plan: "founder", subscriptionStatus: "active" }), "ambassador");
  assert.equal(category({ platformRole: "ADMIN", plan: "founder" }), null);
  assert.equal(analyticsMembershipType(null), null);
});

test("trials and paid members require recorded subscription evidence", () => {
  assert.equal(category({ subscriptionStatus: "trialing", stripeSubscriptionId: "sub_fixture" }), "trial");
  assert.equal(category({ subscriptionStatus: "active", stripeSubscriptionId: "sub_fixture", firstPaidAt: new Date() }), "paid");
  assert.equal(category({ subscriptionStatus: "active", stripeSubscriptionId: "sub_fixture", trialConvertedAt: new Date() }), "paid");
  assert.equal(category({ subscriptionStatus: "active", stripeSubscriptionId: "sub_fixture" }), "unverified");
  assert.equal(category({ subscriptionStatus: "active", firstPaidAt: new Date() }), "unverified");
  assert.equal(category({ subscriptionStatus: "trialing" }), "unverified");
});

test("inactive users and non-Ambassador complimentary access are not commercial memberships", () => {
  for (const subscriptionStatus of ["inactive", "canceled", "past_due", "unpaid", "incomplete", "paused"]) {
    assert.equal(category({ subscriptionStatus, stripeSubscriptionId: "sub_fixture", firstPaidAt: new Date() }), "free");
  }
  assert.equal(category({ lifetimeAccess: true, subscriptionStatus: "active" }), "free");
  assert.equal(category({ plan: "free" }), "free");
});

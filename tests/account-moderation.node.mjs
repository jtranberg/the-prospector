import test from "node:test";
import assert from "node:assert/strict";
import { accountState, moderationTransition, removalEligible, validModerationReason, verifiedTrial } from "../src/api/lib/accountModeration.js";
import { parseAdminUserSearch } from "../src/api/utils/adminUserSearch.js";

const user = { _id: "abc", platformRole: "USER", plan: "free", subscriptionStatus: "inactive", isActive: true };
test("legacy and explicitly restricted accounts have distinct access states", () => {
  assert.equal(accountState(user), "active");
  assert.equal(accountState({ ...user, isActive: false }), "suspended");
  assert.equal(accountState({ ...user, moderationStatus: "banned" }), "banned");
  assert.equal(accountState({ ...user, moderationStatus: "removed" }), "removed");
});
test("state transitions require the corresponding explicit restoration action", () => {
  assert.equal(moderationTransition(user, "suspend"), "suspended");
  assert.equal(moderationTransition(user, "ban"), "banned");
  assert.equal(moderationTransition({ ...user, moderationStatus: "suspended" }, "reinstate"), "active");
  assert.equal(moderationTransition({ ...user, moderationStatus: "banned" }, "reinstate"), null);
  assert.equal(moderationTransition({ ...user, moderationStatus: "banned" }, "unban"), "active");
  assert.equal(moderationTransition({ ...user, moderationStatus: "removed" }, "unban"), null);
  assert.equal(moderationTransition({ ...user, platformRole: "ADMIN" }, "ban"), null);
});
test("archives only unpaid, non-founder accounts without linked subscriptions", () => {
  assert.equal(moderationTransition(user, "remove"), "removed");
  for (const fields of [
    { platformRole: "ADMIN" }, { lifetimeAccess: true }, { plan: "founder" },
    { stripeSubscriptionId: "sub_x" }, { firstPaidAt: new Date() },
    { trialConvertedAt: new Date() }, { subscriptionStatus: "trialing" },
    { subscriptionStatus: "active" }, { subscriptionStatus: "past_due" },
  ]) assert.equal(removalEligible({ ...user, ...fields }), false);
  assert.equal(removalEligible({ ...user, subscriptionStatus: "canceled" }), true);
});
test("reason is required and bounded", () => {
  for (const reason of [null, {}, "  ", "ab", "x".repeat(501)]) assert.equal(validModerationReason(reason), false);
  assert.equal(validModerationReason("  bot abuse  "), true);
});
test("Stripe cancellation requires the exact trial, customer and user", () => {
  const target = { ...user, stripeSubscriptionId: "sub_1", stripeCustomerId: "cus_1" };
  const trial = { id: "sub_1", status: "trialing", customer: "cus_1", metadata: { userId: "abc" } };
  assert.equal(verifiedTrial(trial, target), true);
  for (const fields of [{ status: "active" }, { id: "sub_2" }, { customer: "cus_2" }, { metadata: {} }]) {
    assert.equal(verifiedTrial({ ...trial, ...fields }, target), false);
  }
});
test("normal search hides archives; archive view is explicit", () => {
  assert.deepEqual(parseAdminUserSearch({}).filter.moderationStatus, { $ne: "removed" });
  assert.equal(parseAdminUserSearch({ account: "removed" }).filter.moderationStatus, "removed");
  assert.equal(parseAdminUserSearch({ account: "banned" }).filter.moderationStatus, "banned");
  assert.equal(parseAdminUserSearch({ account: "suspended" }).filter.isActive, false);
  assert.equal(parseAdminUserSearch({ account: "oops" }), null);
});

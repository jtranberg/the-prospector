// Derive a coarse reporting category from the authenticated database user.
// Do not expose payment IDs, timestamps, account IDs or other billing details.
export function analyticsMembershipType(user) {
  if (user?.platformRole !== "USER") return null;
  if (user.plan === "founder") return "ambassador";
  if (user.lifetimeAccess === true) return "free";

  if (user.subscriptionStatus === "trialing") {
    return user.stripeSubscriptionId ? "trial" : "unverified";
  }
  if (user.subscriptionStatus === "active") {
    return user.stripeSubscriptionId && (user.firstPaidAt || user.trialConvertedAt)
      ? "paid"
      : "unverified";
  }

  return "free";
}

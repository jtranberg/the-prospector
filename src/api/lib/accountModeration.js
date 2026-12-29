// Account access is independent of subscription status. Legacy inactive
// accounts stay inactive until an administrator explicitly reinstates them.
export function accountState(user) {
  return user.moderationStatus && user.moderationStatus !== "active"
    ? user.moderationStatus : user.isActive === false ? "suspended" : "active";
}

export function removalEligible(user) {
  return user.platformRole !== "ADMIN" && !user.lifetimeAccess &&
    user.plan !== "founder" && !user.firstPaidAt && !user.trialConvertedAt &&
    !user.stripeSubscriptionId &&
    ["inactive", "canceled", "incomplete_expired"].includes(user.subscriptionStatus);
}

export function moderationTransition(user, action) {
  if (user.platformRole === "ADMIN") return null;
  const state = accountState(user);
  if (state === "removed") return null;
  if (action === "suspend" && state === "active") return "suspended";
  if (action === "ban" && ["active", "suspended"].includes(state)) return "banned";
  if (action === "reinstate" && state === "suspended") return "active";
  if (action === "unban" && state === "banned") return "active";
  if (action === "remove" && removalEligible(user)) return "removed";
  return null;
}

export function validModerationReason(reason) {
  return typeof reason === "string" && reason.trim().length >= 3 && reason.trim().length <= 500;
}

// Do not cancel a paid subscription or a subscription belonging to someone else.
export function verifiedTrial(subscription, user) {
  const customerId = typeof subscription?.customer === "string"
    ? subscription.customer : subscription?.customer?.id;
  return subscription?.id === user.stripeSubscriptionId &&
    subscription?.status === "trialing" &&
    subscription?.metadata?.userId === String(user._id) &&
    !!user.stripeCustomerId && customerId === user.stripeCustomerId;
}

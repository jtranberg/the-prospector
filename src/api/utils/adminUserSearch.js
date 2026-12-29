const validPlans = new Set([
  "all", "free", "scout", "player", "family", "fan", "media", "team", "founder", "lifetime",
]);

export function parseAdminUserSearch(query = {}) {
  const { search, email = "", plan = "all", page = "1", account = "all" } = query;
  const term = search ?? email;
  if (
    !["all", "active", "suspended", "banned", "removed"].includes(account) ||
    typeof term !== "string" || term.length > 254 ||
    typeof plan !== "string" || !validPlans.has(plan) ||
    typeof page !== "string" || !/^[1-9]\d{0,8}$/.test(page)
  ) {
    return null;
  }

  const filter = { moderationStatus: { $ne: "removed" } };
  if (account === "removed" || account === "banned") {
    filter.moderationStatus = account;
  } else if (account === "active" || account === "suspended") {
    filter.moderationStatus = account === "active" ? { $in: ["active", null] } : { $in: ["active", "suspended", null] };
    filter.isActive = account === "active" ? { $ne: false } : false;
  }
  if (term.trim()) {
    const literal = term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(literal, "i");
    if (search === undefined) {
      filter.email = pattern;
    } else {
      filter.$or = [{ name: pattern }, { email: pattern }];
    }
  }
  if (plan === "lifetime") {
    filter.lifetimeAccess = true;
  } else if (plan !== "all") {
    filter.plan = plan;
  }
  return { filter, page: Number(page) };
}

const validPlans = new Set([
  "all", "free", "scout", "player", "family", "fan", "media", "team", "founder", "lifetime",
]);

export function parseAdminUserSearch(query = {}) {
  const { search, email = "", plan = "all", page = "1" } = query;
  const term = search ?? email;
  if (
    typeof term !== "string" || term.length > 254 ||
    typeof plan !== "string" || !validPlans.has(plan) ||
    typeof page !== "string" || !/^[1-9]\d{0,8}$/.test(page)
  ) {
    return null;
  }

  const filter = {};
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

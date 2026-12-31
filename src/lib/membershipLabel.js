// The stored plan and API contract remain "founder" for existing access grants.
export function membershipLabel(plan) {
  if (plan === "founder") return "Ambassador";
  return plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : "Unknown";
}

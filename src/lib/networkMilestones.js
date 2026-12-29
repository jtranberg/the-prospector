// Network reach is an aggregate of explicit follows by separate member
// accounts, never an athletics score, view count or private scout watchlist.
export const NETWORK_MIN_VISIBLE = 5;
const MILESTONES = Object.freeze([
  [0, "Genesis"], [10, "Rising Presence"], [50, "Emerging Network"],
  [100, "Established Network"], [500, "Expanding Reach"],
  [1000, "Global Presence"], [10000, "Global Ambassador"],
].map(Object.freeze));

export function describeNetworkReach(count) {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid network count");
  if (count < NETWORK_MIN_VISIBLE) {
    return { count: null, display: "Under 5", milestone: "Genesis", next: 10, progress: null };
  }
  const index = MILESTONES.findLastIndex(([minimum]) => count >= minimum);
  const [minimum, milestone] = MILESTONES[index];
  const next = MILESTONES[index + 1]?.[0] ?? null;
  return {
    count, display: String(count), milestone, next,
    progress: next === null ? null : Math.max(0, Math.min(100, Math.round((count - minimum) / (next - minimum) * 100))),
  };
}

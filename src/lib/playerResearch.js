// External research can include the data provider as one search option,
// without promoting it as an in-app button or restricting searches to it.
export function buildPlayerResearchUrl(player) {
  const terms = [
    player?.name ? `"${player.name}"` : null,
    "hockey",
    player?.team,
    player?.league,
    '(interview OR biography OR profile OR hometown OR family OR story OR "Elite Prospects")',
  ].filter(Boolean);
  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", terms.join(" "));
  return url.toString();
}

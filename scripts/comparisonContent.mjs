export function comparisonContent(scoutPrice) {
  const trialPrice = `14-day free trial, then ${scoutPrice}. Sign up online.`;

  return {
    "/vs/elite-prospects": {
      competitor: "Elite Prospects",
      description:
        "Compare The Prospector and Elite Prospects for hockey stats, scouting notes, watch lists, player cards, and subscription options.",
      intro:
        "Elite Prospects is a place to look up hockey stats, player history, and transactions. The Prospector gives individual scouts a workspace to research prospects, keep evaluation notes, and prepare a watch list for the rink.",
      rows: [
        ["Player research", "Search hockey prospects and compare stats and career history.", "Look up player and league stats, career history, and transactions. Paid plans include additional filters and comparison tools."],
        ["Watch lists", "Build a watch list and keep scouting notes as you evaluate players.", "Track players on a watch list. Elite Prospects says more than one watch list requires Plus or Premium."],
        ["Player cards", "Create and share a player card with a photo or written contribution.", "Generate a shareable stats card with supported plans."],
        ["Getting started", trialPrice, "Free plan plus paid Plus and Premium plans. See current prices and billing options on the Elite Prospects pricing page."],
      ],
      faq: [
        ["Can I build a watch list in Elite Prospects?", "Yes. Elite Prospects documents watch lists and says creating more than one list requires Plus or Premium."],
        ["Can I use both tools?", "Yes. You can use Elite Prospects to look up stats or transactions and use The Prospector to keep your scouting notes and watch list. Check important details against their original sources."],
        ["How much does the Scout plan cost?", `The Prospector Scout plan starts with a 14-day free trial and then costs ${scoutPrice}.`],
      ],
      sources: [
        ["Elite Prospects plans and pricing", "https://www.eliteprospects.com/pricing"],
        ["Elite Prospects watch lists", "https://help.eliteprospects.com/help/watchlists"],
        ["Elite Prospects Plus features", "https://help.eliteprospects.com/help/elite-prospects-plus"],
      ],
    },
    "/vs/rinknet": {
      competitor: "RinkNet",
      description:
        "Compare The Prospector and RinkNet for hockey prospect research, scouting notes, team workflows, and how to get started.",
      intro:
        "RinkNet supports hockey organizations that coordinate scouting and draft work across a staff. The Prospector offers individual scouts a self-serve account for prospect research, comparisons, notes, and watch lists.",
      rows: [
        ["Scouting workflow", "Research prospects, compare players, take notes, and build a watch list for your next games.", "Enter and read game reports, build lists and depth charts, and manage scouting schedules."],
        ["Team workflows", "Individual Scout accounts are available today. More detailed permissions for teams with multiple scouts are on the roadmap.", "Supports team scouting schedules and lists that carry into DraftCentre."],
        ["Getting started", trialPrice, "Book a demo to discuss team access and pricing. RinkNet also publishes some program-specific offers."],
      ],
      faq: [
        ["Can I start a Scout account without booking a demo?", `Yes. Sign up online for a 14-day free trial. The Scout plan then costs ${scoutPrice}.`],
        ["Does The Prospector have shared permissions for a team of scouts?", "More detailed permissions for teams with multiple scouts are on the roadmap. Individual Scout accounts are available today."],
        ["Where can I confirm RinkNet pricing?", "Contact RinkNet or book a demo to ask about your team’s needs and current pricing. RinkNet also publishes some offers for specific programs."],
      ],
      sources: [
        ["RinkNet Scouting", "https://www.rinknet.com/scouting"],
        ["RinkNet Online features", "https://support.rinknet.com/portal/en/kb/articles/rinknet-online-how-to-access"],
        ["RinkNet ACHA partner offer", "https://www.rinknet.com/acha-offer-2025"],
      ],
    },
  };
}

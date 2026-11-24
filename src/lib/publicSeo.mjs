export const siteOrigin = "https://unitedsportsprospects.com";
export const indexNowKey = "1e639fd8e6c527ab77de203d23a0a150";

// Add confirmed, first-party United Sports Prospects profile URLs here.
export const organizationProfiles = [];

export const publicSeoPages = {
  "/": {
    heading: "Global Hockey Scouting and Player Intelligence",
    label: "The Prospector hockey scouting platform",
    definition: "The Prospector is a hockey scouting platform for researching prospects, comparing players, and building watch lists.",
    detail: "Players, families, fans, and media can follow prospects and share player cards. A Scout account starts with a 14-day free trial.",
    related: ["/pricing", "/about", "/trust", "/data-sources"],
    source: "src/pages/LandingPage.jsx",
  },
  "/about": {
    heading: "A secret weapon for modern hockey scouting.",
    label: "Who builds The Prospector",
    definition: "The Prospector is a hockey scouting and player research platform built by Jay Tranberg at App Intelligence.",
    detail: "It brings player profiles, scouting notes, and watch lists into one workspace for hockey scouts.",
    related: ["/", "/contact", "/data-sources", "/trust"],
    source: "src/pages/legal/AboutPage.jsx",
    replaceIntro: true,
  },
  "/contact": {
    heading: "Contact",
    label: "Contact App Intelligence",
    definition: "The contact page is where you can reach App Intelligence about The Prospector, your account, or a billing question.",
    detail: "Email build@appintelligence.ca to reach the team that builds and maintains United Sports Prospects.",
    related: ["/about", "/trust", "/refund-policy", "/accessibility"],
    source: "src/pages/ContactPage.jsx",
  },
  "/trust": {
    heading: "Built for responsible hockey intelligence.",
    label: "The Prospector Trust Center",
    definition: "The Trust Center is the place to learn how The Prospector handles player data, account security, AI, and subscriptions.",
    detail: "It covers where player records come from and which safeguards and policies apply to the platform.",
    related: ["/data-sources", "/responsible-ai", "/accessibility", "/refund-policy", "/about"],
    source: "src/pages/legal/TrustCenterPage.jsx",
  },
  "/data-sources": {
    heading: "Built on trusted hockey intelligence.",
    label: "How The Prospector sources player data",
    definition: "A player profile in The Prospector is a record of hockey information drawn from public and licensed sources, where available.",
    detail: "Scouts can add their own notes. Verify important stats with the league or team before using them in an evaluation.",
    related: ["/trust", "/responsible-ai", "/about", "/contact"],
    source: "src/pages/legal/DataSourcesPage.jsx",
    replaceIntro: true,
  },
  "/accessibility": {
    heading: "Usable, readable, and approachable.",
    label: "Accessibility and keyboard navigation",
    definition: "Accessibility is making The Prospector usable for people who navigate with a keyboard, a screen reader, or a different screen size.",
    detail: "Contact App Intelligence if you encounter an accessibility barrier while researching a player or using your workspace.",
    related: ["/trust", "/contact", "/about"],
    source: "src/pages/legal/AccessibilityPage.jsx",
    replaceIntro: true,
  },
  "/responsible-ai": {
    heading: "AI assists. Scouts decide.",
    label: "How The Prospector uses AI",
    definition: "AI-assisted scouting is using AI to organize player research while leaving the evaluation and decisions to hockey staff.",
    detail: "Check important stats with the league or team before relying on AI-assisted information in a player report.",
    related: ["/data-sources", "/trust", "/about", "/contact"],
    source: "src/pages/legal/ResponsibleAIPage.jsx",
    replaceIntro: true,
  },
  "/refund-policy": {
    heading: "Refund Policy",
    label: "Trial cancellation and refund terms",
    definition: "The refund policy is where The Prospector explains trial cancellation, access through the paid period, and how to report a billing error.",
    detail: "Cancel before the 14-day trial ends to avoid the first charge. If you cancel a paid subscription, access lasts through that billing period.",
    related: ["/pricing", "/contact", "/trust"],
    source: "src/pages/legal/RefundPolicyPage.jsx",
  },
};

export const linkLabels = {
  ...Object.fromEntries(Object.entries(publicSeoPages).map(([path, page]) => [path, page.label])),
  "/pricing": "Monthly plan prices and trial terms",
};

export function parentPath(path) {
  if (["/data-sources", "/accessibility", "/responsible-ai", "/refund-policy"].includes(path)) {
    return "/trust";
  }
  return "/";
}

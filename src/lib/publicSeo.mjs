export const siteOrigin = "https://unitedsportsprospects.com";
export const indexNowKey = "1e639fd8e6c527ab77de203d23a0a150";

// Only United Sports Prospects profiles belong here. App Intelligence.ca has its own identity.
// Append additional verified profile URLs as they become available.
export const organizationProfiles = [
  "https://www.youtube.com/@UnitedSportsProspects",
  "https://www.facebook.com/profile.php?id=61594628612963",
  "https://www.instagram.com/united_sports_prospects/",
];

export const publicSeoPages = {
  "/pricing": {
    heading: "The Prospector pricing",
    label: "Monthly plan prices and trial terms",
    definition: "The Prospector is a monthly hockey research subscription. Your role sets the price in Canadian dollars after a 14-day free trial.",
    detail: "Cancel before the trial ends to avoid the first charge.",
    source: "src/pages/pricing/PricingPage.jsx",
    related: ["/refund-policy", "/vs/elite-prospects", "/vs/rinknet", "/contact"],
  },
  "/": {
    heading: "From local rinks to the world stage.",
    tagline: "Support your player, follow their career and be a part of preserving those memories.",
    editorialNote: "Athletic careers move quickly. Those moments happen once, and they deserve to be captured.",
    label: "The Prospector hockey scouting platform",
    definition: "The Prospector is a hockey scouting platform for researching prospects, comparing players, and building watch lists.",
    detail: "Players, families, fans, and media can follow prospects and share player cards. A Scout account starts with a 14-day free trial.",
    related: ["/pricing", "/about", "/trust", "/data-sources", "/blog/"],
    source: "src/pages/LandingPage.jsx",
  },
  "/about": {
    heading: "About The Prospector",
    label: "Who builds The Prospector",
    definition: "The Prospector is a hockey scouting and player research platform built by Jay Tranberg at App Intelligence.ca.",
    detail: "It brings player profiles, scouting notes, and watch lists into one workspace for hockey scouts.",
    related: ["/", "/contact", "/data-sources", "/trust", "/blog/"],
    source: "src/pages/legal/AboutPage.jsx",
    replaceIntro: true,
  },
  "/contact": {
    heading: "Contact",
    label: "Contact App Intelligence.ca",
    definition: "The contact page is where you can reach App Intelligence.ca about The Prospector, your account, or a billing question.",
    detail: "Email build@appintelligence.ca to reach the team that builds and maintains United Sports Prospects.",
    related: ["/about", "/trust", "/refund-policy", "/accessibility"],
    source: "src/pages/ContactPage.tsx",
  },
  "/trust": {
    heading: "Trust Center",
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
    related: ["/trust", "/responsible-ai", "/about", "/contact", "/blog/connor-mcdavid-then-and-now/"],
    source: "src/pages/legal/DataSourcesPage.jsx",
    replaceIntro: true,
  },
  "/accessibility": {
    heading: "Accessibility",
    label: "Accessibility and keyboard navigation",
    definition: "Accessibility is making The Prospector usable for people who navigate with a keyboard, a screen reader, or a different screen size.",
    detail: "Contact App Intelligence.ca if you encounter an accessibility barrier while researching a player or using your workspace.",
    related: ["/trust", "/contact", "/about", "/blog/"],
    source: "src/pages/legal/AccessibilityPage.jsx",
    replaceIntro: true,
  },
  "/responsible-ai": {
    heading: "Responsible AI",
    label: "How The Prospector uses AI",
    definition: "AI-assisted scouting is using AI to organize player research while leaving the evaluation and decisions to hockey staff.",
    detail: "Check important stats with the league or team before relying on AI-assisted information in a player report.",
    related: ["/data-sources", "/trust", "/about", "/contact", "/blog/alex-ovechkin-draft-signal/"],
    source: "src/pages/legal/ResponsibleAIPage.jsx",
    replaceIntro: true,
  },
  "/refund-policy": {
    heading: "Refund Policy",
    label: "Trial cancellation and refund terms",
    definition: "The refund policy is where The Prospector explains trial cancellation, access through the paid period, and how to report a billing error.",
    detail: "Cancel before the 14-day trial ends to avoid the first charge. If you cancel a paid subscription, access lasts through that billing period.",
    related: ["/pricing", "/contact", "/trust", "/about"],
    source: "src/pages/legal/RefundPolicyPage.jsx",
  },
};

// Short reading paths shared by the built HTML and the interactive pages.
export const readingPaths = {
  "/": ["Meet ", ["/about", "the founder of The Prospector"], ", ", ["/pricing", "compare monthly plans"], " and ", ["/trust", "see how we protect player information"], "."],
  "/about": ["To see how we build a player profile, ", ["/data-sources", "check our hockey data sources"], " and ", ["/responsible-ai", "read how scouts use AI"], ". For help using a screen reader, see ", ["/accessibility", "accessibility options"], "."],
  "/pricing": ["Compare The Prospector with ", ["/vs/elite-prospects", "Elite Prospects"], " or ", ["/vs/rinknet", "RinkNet"], " and ", ["/refund-policy", "check the cancellation terms"], "."],
  "/data-sources": ["To check a player’s numbers, ", ["/blog/alex-ovechkin-draft-signal/", "follow the calculation behind Ovechkin’s 29"], " or ", ["/blog/connor-mcdavid-then-and-now/", "break down McDavid’s 120 points in Erie"], "."],
  "/responsible-ai": ["Before you rely on a player summary, ", ["/data-sources", "check the original records"], " and ", ["/blog/alex-ovechkin-draft-signal/", "check how sample size affects the Draft Signal"], "."],
  "/accessibility": ["If you run into a barrier, ", ["/contact", "contact us about accessibility"], " and include the page and device. You can also ", ["/trust", "review our platform policies"], "."],
  "/refund-policy": ["Check the ", ["/pricing", "monthly price for your role"], " and ", ["/contact", "report a billing error"], " if the charge looks wrong."],
};

export const linkLabels = {
  ...Object.fromEntries(Object.entries(publicSeoPages).map(([path, page]) => [path, page.label])),
  "/blog/": "Hockey features",
  "/vs/elite-prospects": "Compare The Prospector with Elite Prospects",
  "/vs/rinknet": "Compare The Prospector with RinkNet",
  "/blog/alex-ovechkin-draft-signal/": "Ovechkin’s Draft Signal",
  "/blog/connor-mcdavid-then-and-now/": "McDavid’s scoring in Erie",
};

export function parentPath(path) {
  if (["/data-sources", "/accessibility", "/responsible-ai", "/refund-policy"].includes(path)) {
    return "/trust";
  }
  return "/";
}

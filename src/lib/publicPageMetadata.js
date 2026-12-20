export const siteOrigin = "https://unitedsportsprospects.com";
const siteName = "United Sports Prospects";
const home = {
  title: `Hockey Scouting and Player Data | ${siteName}`,
  description:
    "Discover emerging hockey players worldwide with scouting context, player intelligence, career information, stories, photographs, and shareable player cards.",
};

export const publicPages = {
  "/about": {
    title: "About The Prospector",
    description:
      "Learn how The Prospector helps hockey scouts research emerging players, organize their findings, and evaluate prospects.",
  },
  "/pricing": {
    title: "The Prospector Pricing",
    description:
      "Compare monthly CAD prices for Scout, Player, Family, Media, and Fan plans. See what happens after the 14-day free trial.",
  },
  "/trust": {
    title: "Trust Center",
    description:
      "Find out how The Prospector handles player records, account security, AI-assisted research, trial billing and cancellations.",
  },
  "/contact": {
    title: "Contact",
    description:
      "Contact United Sports Prospects for questions about The Prospector, your account, or a hockey scouting workflow.",
  },
  "/data-sources": {
    title: "Hockey Data Sources",
    description:
      "Learn where The Prospector gets its hockey player information and how to use those sources in scouting research.",
  },
  "/security": {
    title: "Platform Security",
    description:
      "Read how The Prospector protects accounts, scouting notes, and player data.",
  },
  "/privacy": {
    title: "Privacy Policy",
    description:
      "Read how United Sports Prospects handles account information, player data, and your privacy choices.",
  },
  "/terms": {
    title: "Terms of Service",
    description:
      "Read the terms for using The Prospector, including account responsibilities and acceptable use.",
  },
  "/cookies": {
    title: "Cookie Policy",
    description:
      "See how United Sports Prospects uses cookies and how to change your preferences.",
  },
  "/responsible-ai": {
    title: "Responsible AI",
    description:
      "See how AI helps scouts organize hockey player research, which details to check with a league and where human judgement matters.",
  },
  "/compliance": {
    title: "Compliance",
    description:
      "Read about United Sports Prospects’ approach to data handling and responsible platform use.",
  },
  "/release-notes": {
    title: "The Prospector Release Notes",
    description:
      "Browse updates to The Prospector’s scouting tools, player research, and platform features.",
  },
  "/accessibility": {
    title: "Accessibility",
    description:
      "Learn how to navigate The Prospector with a keyboard or screen reader and where to report a barrier when researching hockey players.",
  },
  "/system-architecture": {
    title: "System Architecture",
    description:
      "See how The Prospector’s website, API, and database support hockey prospect research and scouting tools.",
  },
  "/refund-policy": {
    title: "Refund Policy",
    description:
      "Learn when to cancel your 14-day trial, how long you keep access after cancelling a paid plan and where to report a billing error.",
  },
  "/login": {
    title: "Sign In to The Prospector",
    description: "Sign in to your United Sports Prospects account.",
  },
  "/register": {
    title: "Start Your Prospector Free Trial",
    description:
      "Create a United Sports Prospects account and choose a role for your 14-day free trial.",
  },
};

export function getPublicPageMetadata(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const page = publicPages[path];

  if (page) {
    return {
      title: `${page.title} | ${siteName}`,
      description: page.description,
      url: `${siteOrigin}${path}`,
    };
  }

  return path === "/" ? { ...home, url: `${siteOrigin}/` } : null;
}

export function updatePublicPageMetadata(pathname) {
  const page = getPublicPageMetadata(pathname);
  const metadata = page ?? getPublicPageMetadata("/");

  const tags = [
    ['meta[name="description"]', "content", metadata.description],
    ['link[rel="canonical"]', "href", metadata.url],
    ['meta[property="og:title"]', "content", metadata.title],
    ['meta[property="og:description"]', "content", metadata.description],
    ['meta[property="og:url"]', "content", metadata.url],
    ['meta[name="twitter:title"]', "content", metadata.title],
    ['meta[name="twitter:description"]', "content", metadata.description],
  ];

  for (const [selector, attribute, value] of tags) {
    document.querySelector(selector)?.setAttribute(attribute, value);
  }

  return page?.title ?? null;
}

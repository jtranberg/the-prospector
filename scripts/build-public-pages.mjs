import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { getPublicPageMetadata, publicPages, siteOrigin } from "../src/lib/publicPageMetadata.js";
import { subscriptionOptions } from "../src/lib/subscriptionOptions.js";
import { comparisonContent } from "./comparisonContent.mjs";

const directory = resolve(process.argv[2] ?? "dist");
const entry = join(directory, "index.html");
const redirectsFile = join(directory, "_redirects");
const sitemapFile = join(directory, "sitemap.xml");
const sectionStart = "# Public page metadata";
const sectionEnd = "# End public page metadata";
const documentHtml = await readFile(entry, "utf8");
const redirects = await readFile(redirectsFile, "utf8");
const sitemap = await readFile(sitemapFile, "utf8");
const scout = subscriptionOptions.find(({ plan }) => plan === "scout");
const comparisons = comparisonContent(scout.price);

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function replaceAttribute(html, tagName, selectorAttribute, selector, attr, value) {
  const tagPattern = new RegExp(`<${tagName}\\b[^>]*>`, "gi");
  const selectorPattern = new RegExp(`\\s${selectorAttribute}\\s*=\\s*(["'])(.*?)\\1`, "i");
  const attributePattern = new RegExp(`\\s${attr}\\s*=\\s*(["'])(.*?)\\1`, "i");
  let updated = false;

  const result = html.replace(tagPattern, (tag) => {
    if (tag.match(selectorPattern)?.[2] !== selector || !attributePattern.test(tag)) {
      return tag;
    }
    updated = true;
    return tag.replace(attributePattern, () => ` ${attr}="${escapeHtml(value)}"`);
  });

  if (!updated) {
    throw new Error(`Missing ${tagName}[${selectorAttribute}="${selector}"] in built index.html.`);
  }

  return result;
}

function applyMetadata(html, { title, description, url }) {
  let output = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(title)}</title>`);
  const meta = [
    ["name", "description", description],
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:url", url],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
  ];

  for (const [attribute, key, value] of meta) {
    output = replaceAttribute(output, "meta", attribute, key, "content", value);
  }
  return replaceAttribute(output, "link", "rel", "canonical", "href", url);
}

function renderComparison(template, metadata, { competitor, intro, rows, faq, sources }) {
  const head = applyMetadata(template, metadata).match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1];
  if (!head) {
    throw new Error("Missing head in built index.html.");
  }

  const comparisonHead = head
    .replace(/<script\b(?=[^>]*\btype\s*=\s*["']module["'])[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link\b(?=[^>]*\brel\s*=\s*["'](?:stylesheet|modulepreload)["'])[^>]*>/gi, "");

  const tableRows = rows.map(([feature, ours, theirs]) =>
    `<tr><th scope="row">${escapeHtml(feature)}</th><td>${escapeHtml(ours)}</td><td>${escapeHtml(theirs)}</td></tr>`,
  ).join("\n");

  const faqCopy = faq.map(([question, answer]) =>
    `<h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p>`,
  ).join("\n");
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([name, text]) => ({
      "@type": "Question",
      name,
      acceptedAnswer: { "@type": "Answer", text },
    })),
  };
  const faqJson = JSON.stringify(faqSchema).replace(/</g, "\\u003c");
  const sourceLinks = sources.map(([name, url]) =>
    `<li><a href="${escapeHtml(url)}">${escapeHtml(name)}</a></li>`,
  ).join("\n");
  const name = escapeHtml(competitor);

  return `<!doctype html>
<html lang="en-CA">
<head>${comparisonHead}
<link rel="stylesheet" href="/comparison.css">
<script type="application/ld+json">${faqJson}</script>
</head>
<body>
<nav aria-label="Main navigation">
  <a href="/">United Sports Prospects</a>
  <a href="/pricing">Pricing</a>
</nav>
<main>
  <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/pricing">Scouting plans</a> / <span aria-current="page">The Prospector vs ${name}</span></nav>
  <h1>The Prospector vs ${name}</h1>
  <p>${escapeHtml(intro)}</p>
  <section aria-labelledby="comparison-heading">
    <h2 id="comparison-heading">Compare scouting tools and pricing</h2>
    <div class="table-wrap" role="region" aria-labelledby="comparison-heading" tabindex="0">
      <table>
        <thead><tr><th scope="col">What you need</th><th scope="col">The Prospector</th><th scope="col">${name}</th></tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
    </div>
  </section>
  <section aria-labelledby="questions">
    <h2 id="questions">Frequently asked questions</h2>
    ${faqCopy}
  </section>
  <section aria-labelledby="sources">
    <h2 id="sources">Sources</h2>
    <ul>${sourceLinks}</ul>
  </section>
  <section aria-labelledby="compare-next">
    <h2 id="compare-next">Before you choose a scouting tool</h2>
    <p>Check <a href="/data-sources">where player records come from</a>,
      <a href="/trust">how player information is handled</a> and
      <a href="/refund-policy">when to cancel a trial</a>.</p>
    <p>Also compare The Prospector with ${name === "RinkNet"
      ? '<a href="/vs/elite-prospects">Elite Prospects</a>'
      : '<a href="/vs/rinknet">RinkNet</a>'}.</p>
  </section>
  <p class="actions">
    <a class="trial-link" href="/register">Start your 14-day free trial</a>
    <a href="/pricing">See Pricing</a>
  </p>
</main>
</body>
</html>\n`;
}

const pages = [];

for (const path of Object.keys(publicPages)) {
  pages.push([path, applyMetadata(documentHtml, getPublicPageMetadata(path))]);
}

for (const [path, comparison] of Object.entries(comparisons)) {
  const title = `The Prospector vs ${comparison.competitor} | United Sports Prospects`;
  pages.push([path, renderComparison(documentHtml, {
    title,
    description: comparison.description,
    url: siteOrigin + path,
  }, comparison)]);
}

const pageDirectories = join(directory, "seo-pages");
const rules = pages.map(([path]) =>
  `${path} /seo-pages/${path.slice(1).replaceAll("/", "-")}.html 200`,
);
const previousBlock = /^# Public page metadata\r?\n[\s\S]*?^# End public page metadata\r?\n?/m;
const nextRedirects = [sectionStart, ...rules, sectionEnd, redirects.replace(previousBlock, "")].join("\n");

const addedUrls = ["/pricing", ...Object.keys(comparisons)]
  .map((path) => siteOrigin + path)
  .filter((url) => !sitemap.includes(`<loc>${url}</loc>`))
  .map((url) => `  <url><loc>${url}</loc></url>`)
  .join("\n");
if (!sitemap.includes("</urlset>")) {
  throw new Error("Missing </urlset> in the built sitemap.");
}
const nextSitemap = addedUrls
  ? sitemap.replace("</urlset>", `${addedUrls}\n</urlset>`)
  : sitemap;

await mkdir(pageDirectories, { recursive: true });
await Promise.all([
  writeFile(entry, applyMetadata(documentHtml, getPublicPageMetadata("/"))),
  writeFile(redirectsFile, nextRedirects),
  writeFile(sitemapFile, nextSitemap),
  ...pages.map(([path, html]) =>
    writeFile(join(pageDirectories, path.slice(1).replaceAll("/", "-") + ".html"), html),
  ),
]);
console.log(`Generated share metadata for ${pages.length + 1} public pages and added both comparison pages to the sitemap.`);

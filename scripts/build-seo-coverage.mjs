import { buildFeatures } from "./build-features.mjs";
import { buildBlog } from "./blog-seo.mjs";
import { renderRinkHome } from "./render-rink-home.mjs";
import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { readingPaths, linkLabels, organizationProfiles, parentPath, publicSeoPages, siteOrigin } from "../src/lib/publicSeo.mjs";

const output = resolve(process.argv[2] || "dist");
const filename = (name) => join(output, name);
const read = (name) => readFile(filename(name), "utf8");
const write = (name, content) => writeFile(filename(name), content);
const [redirects, sitemap, app] = await Promise.all([
  read("_redirects"), read("sitemap.xml"), readFile("src/App.jsx", "utf8"),
]);

const escape = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);
const json = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const links = (path, label = linkLabels[path]) => `<a href="${escape(path)}">${escape(label)}</a>`;
const seoFiles = Object.entries(publicSeoPages).map(([path, page]) => [
  path, page, path === "/" ? "index.html" : `seo-pages/${path.slice(1)}.html`,
]);

function renderInitialContent(html, path, page, homeMarkup) {
  const parent = parentPath(path);
  const breadcrumb = path === "/" ? "" : `<nav aria-label="Breadcrumb">${links("/", "Home")}${parent === "/" ? "" : ` / ${links(parent, "Trust Center")}`} / <span aria-current="page">${escape(page.label)}</span></nav>`;
  const footer = `<footer class="public-seo-links">${breadcrumb}<nav aria-label="Related pages"><h2>Related pages</h2><ul>${page.related.map((url) => `<li>${links(url)}</li>`).join("")}</ul></nav><nav aria-label="About and contact">${links("/about", "About The Prospector")} · ${links("/contact", "Contact App Intelligence.ca")}</nav></footer>`;
  const reading = readingPaths[path];
  const nextStep = reading ? `<p class="reading-path">${reading.map(part =>
    typeof part === "string" ? escape(part) : links(...part)).join("")}</p>` : "";
  const context = path === "/trust" ? '<p>Before you compare players, <a href="/data-sources">check where their statistics come from</a> and <a href="/responsible-ai">see which details scouts should verify</a>.</p>' : "";
  const contact = path === "/contact" ? '<p><a href="mailto:build@appintelligence.ca">Email build@appintelligence.ca</a></p>' : "";
  const initial = path === "/" ? homeMarkup : `<nav class="public-seo-links public-seo-top" aria-label="Main navigation">${links("/", "Home")} · ${links("/trust", "Trust Center")} · ${links("/blog/")}</nav><main class="public-seo-initial"><h1>${escape(page.heading)}</h1><p>${escape(page.definition)}</p><p>${escape(page.detail)}</p>${context}${nextStep}${contact}</main>${footer}`;
  const root = /<div\s+id=["']root["']\s*>[\s\S]*?<\/div>/i;
  if (!root.test(html)) {
    throw new Error(`Missing React root in the HTML for ${path}.`);
  }

  const url = siteOrigin + path;
  const pageType = path === "/about" ? "AboutPage" : path === "/contact" ? "ContactPage" : "WebPage";
  const publisherId = siteOrigin + "/#organization";
  const pageSchema = {
    "@context": "https://schema.org",
    "@type": pageType,
    "@id": url + "#webpage",
    url,
    name: page.heading,
    description: page.definition,
    publisher: { "@id": publisherId },
  };

  return html
    .replace(/<noscript>\s*<main>[\s\S]*?<\/main>\s*<\/noscript>/i, "")
    .replace(root, () => `<div id="root">${initial}</div>`)
    .replace(/<script[^>]*\bid=["']usp-public-page-schema["'][^>]*>[\s\S]*?<\/script>\s*/i, "")
    .replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi, (block, body) => {
      let entity;
      try { entity = JSON.parse(body); } catch { return block; }
      if (entity["@type"] !== "Organization" || entity.name !== "United Sports Prospects") {
        return block;
      }
      entity["@id"] = publisherId;
      if (organizationProfiles.length) {
        entity.sameAs = [...new Set([...(entity.sameAs || []), ...organizationProfiles])];
      }
      return `<script type="application/ld+json">${json(entity)}</script>`;
    })
    .replace("</head>", () => `<script type="application/ld+json" id="usp-public-page-schema">${json(pageSchema)}</script>\n</head>`);
}

const rewritten = new Set([...redirects.matchAll(/^\s*(\/\S+)\s+\/seo-pages\/\S+\s+200\b/gm)].map((match) => match[1]));
const clientRoutes = [...new Set([...app.matchAll(/<Route\b(?:(?!<Route)[\s\S])*?\bpath\s*=\s*["'](\/[^"']*)["']/g)].map((match) => match[1]))];
if (!clientRoutes.includes("/dashboard") || !clientRoutes.includes("/prospects/:eliteId")) {
  throw new Error("Expected dashboard and player detail routes were not found in App.jsx.");
}
const fallbackRules = clientRoutes
  .filter((path) => path !== "/" && !path.startsWith("/dev") && !path.startsWith("/preview") && !rewritten.has(path))
  .map((path) => `${path} /app-shell.html 200`);
const routeBlock = /^# SEO app routes\r?\n[\s\S]*?^# End SEO app routes\r?\n?/m;
const originalRedirects = redirects
  .replace(routeBlock, "")
  .replace(/^\/\*\s+\/index\.html\s+200!?[ \t]*\r?\n?/m, "")
  .trimEnd();
const nextRedirects = [originalRedirects, "# SEO app routes", ...fallbackRules, "# End SEO app routes", ""].join("\n");

let headers = "";
try { headers = await read("_headers"); } catch (error) { if (error.code !== "ENOENT") throw error; }
const defaults = [
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "SAMEORIGIN"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
];
if (!/^\s+Content-Security-Policy(?:-Report-Only)?:/im.test(headers)) {
  const { productionReportOnlyCsp } = await import("./production-csp.mjs");
  defaults.push(["Content-Security-Policy-Report-Only", productionReportOnlyCsp]);
}
const missing = defaults.filter(([name]) => !new RegExp(`^\\s+${name}:`, "im").test(headers));
if (missing.length) {
  headers = [headers.trimEnd(), "/*", ...missing.map(([name, value]) => `  ${name}: ${value}`), ""].filter((line, i) => line || i !== 0).join("\n");
}

await buildBlog(output);
const featureDates = new Map();
await buildFeatures(output, featureDates);
const sourceByUrl = {
  "/blog/": ["public/blog/index.html", "scripts/hockey-features.mjs", "scripts/build-features.mjs"],
  ...Object.fromEntries(seoFiles.map(([path, page]) => [path, [page.source, "src/lib/publicSeo.mjs"]])),
  "/pricing": ["src/pages/pricing/PricingPage.jsx", "src/lib/subscriptionOptions.js"],
  "/privacy": ["src/pages/legal/PrivacyPolicyPage.jsx"],
  "/security": ["src/pages/legal/SecurityPage.jsx"],
  "/vs/elite-prospects": ["scripts/comparisonContent.mjs", "src/lib/subscriptionOptions.js"],
  "/vs/rinknet": ["scripts/comparisonContent.mjs", "src/lib/subscriptionOptions.js"],
};
const git = (...args) => {
  const result = spawnSync("git", args, { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
};
const completeHistory = git("rev-parse", "--is-shallow-repository") === "false";
// Rebuild the feature entries from the pages actually rendered. Keep non-blog routes.
const paths = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(m => new URL(m[1]).pathname).filter(path => !path.startsWith("/blog/")));
paths.add("/blog/");
for (const path of featureDates.keys()) paths.add(path);
const nextSitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...paths].map(path => {
    const sources = sourceByUrl[path];
    let date = featureDates.get(path);
    if (completeHistory && sources && git("status","--porcelain","--",...sources) === "") {
      date = git("log","-1","--format=%cs","--",...sources);
    }
    const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `<lastmod>${date}</lastmod>` : "";
    return `  <url><loc>${siteOrigin + path}</loc>${lastmod}</url>`;
  }).join("\n") + "\n</urlset>\n";

const homeMarkup = await renderRinkHome();
if (!homeMarkup.includes('class="rink-home"') || !homeMarkup.includes('/rink/hero.webp')) {
  throw new Error("The initial homepage must contain the actual rink landing page.");
}
// Capture the blank Vite root before writing the pre-rendered homepage.
const appShell = (await read("index.html"))
  .replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex, follow" />')
  .replace(/<meta\s+name=["']googlebot["'][^>]*>/i, '<meta name="googlebot" content="noindex, follow" />');
const pages = await Promise.all(seoFiles.map(async ([path, page, file]) =>
  [file, renderInitialContent(await read(file), path, page, homeMarkup)],
));
pages.push(["app-shell.html", appShell]);
for (const slug of ["elite-prospects", "rinknet"]) {
  const file = `seo-pages/vs-${slug}.html`;
  const path = "/vs/" + slug;
  const schema = { "@context":"https://schema.org", "@type":"WebPage", url:siteOrigin+path,
    name:linkLabels[path], publisher:{ "@type":"Organization", name:"United Sports Prospects", url:siteOrigin+"/" } };
  const html = (await read(file)).replace("</head>", `<script type="application/ld+json">${json(schema)}</script></head>`);
  if (!html.includes('aria-label="About and contact"')) {
    pages.push([file, html.replace("</body>", '<footer><nav aria-label="About and contact"><a href="/about">About The Prospector</a> · <a href="/contact">Contact App Intelligence.ca</a></nav></footer>\n</body>')]);
  }
}
await Promise.all([
  ...pages.map(([file, content]) => write(file, content)),
  write("_redirects", nextRedirects),
  write("_headers", headers),
  write("sitemap.xml", nextSitemap),
]);
console.log("Prepared public SEO HTML, exact app rewrites, security headers, and verified sitemap dates.");

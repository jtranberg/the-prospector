import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { siteOrigin } from "../src/lib/publicSeo.mjs";

const read = (path) => readFileSync("dist/" + path, "utf8");
// Initial paint must already be the real rink homepage, not a separate SEO screen.
const homepage = read("index.html");
assert.match(homepage, /<main class="rink-home">/);
assert.match(homepage, /<header class="rh-hero">/);
assert.match(homepage, /<img[^>]*src="\/rink\/hero\.webp"/);
assert.match(homepage, /<a class="rh-find" href="\/prospects">/);
assert.ok(!homepage.includes('class="public-seo-initial"'));
assert.ok(homepage.includes('href="/invite"'));

const appShell = read("app-shell.html");
assert.match(appShell, /<div id="root"><\/div>/);
assert.match(appShell, /name="robots" content="noindex, follow"/);
assert.ok(!appShell.includes('class="rink-home"'));
const redirects = read("_redirects");
for (const path of ["/dashboard", "/prospects", "/invite"]) {
  assert.ok(redirects.includes(path + " /app-shell.html 200"), path);
}
// Existing login metadata and rewrite are preserved.
assert.ok(redirects.includes("/login /seo-pages/login.html 200"));
assert.match(read("seo-pages/login.html"), /<div id="root"><\/div>/);

const routes = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (m) => new URL(m[1]).pathname,
);
assert.equal(new Set(routes).size, routes.length);
const titles = new Set();
const preview = PNG.sync.read(readFileSync("dist/blog/scouting.png"));
assert.deepEqual([preview.width, preview.height], [1200, 630]);
const posts = routes.filter(
  (path) => path.startsWith("/blog/") && path !== "/blog/",
);
const stories = posts;
assert.ok(stories.length >= 5 && routes.includes("/author/jay-tranberg/"));
assert.ok(stories.includes("/blog/nhl-goalie-goals-christmas/"));
assert.ok(stories.includes("/blog/how-to-use-the-prospector/"));
assert.ok(stories.includes("/blog/player-prospector-hockey-profile/"));
assert.ok(!routes.includes("/author/heycatch/"));
for (const path of routes) {
  const html = read(
    path.endsWith("/")
      ? path.slice(1) + "index.html"
      : "seo-pages/" + path.slice(1).replaceAll("/", "-") + ".html",
  );
  if (path.startsWith("/blog/") || path === "/author/jay-tranberg/") {
    assert.ok(html.includes('href="/rink/prospector-64.png"'), path + " favicon");
    assert.ok(html.includes('href="/rink/prospector-180.png"'), path + " touch icon");
    const covers = [...html.matchAll(/<source type="image\/webp" srcset="([^"]+)"><img src="[^"]+" alt="[^"]+"/g)];
    assert.equal(covers.length, (html.match(/<picture>/g) || []).length, path);
    assert.ok(covers.length > 0, path);
    for (const [, file] of covers)
      assert.equal(readFileSync("dist" + file).toString("ascii", 8, 12), "WEBP");
  }
  const nodes = [
    ...html.matchAll(
      /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    ),
  ].map((m) => JSON.parse(m[1]));
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  assert.ok(!titles.has(title), title);
  titles.add(title);
  if (["/about", "/trust", "/accessibility", "/responsible-ai"].includes(path))
    assert.ok(title.includes(html.match(/<h1>(.*?)<\/h1>/)[1]), path);
  if (
    [
      "/blog/",
      "/trust",
      "/refund-policy",
      "/accessibility",
      "/responsible-ai",
    ].includes(path)
  ) {
    const description = html.match(/name="description"\s+content="([^"]+)"/)[1];
    assert.ok(description.length >= 110 && description.length <= 160, path);
  }
  if (path === "/")
    assert.ok(
      nodes.some((n) => n["@type"] === "Organization" && n.sameAs?.length),
    );
  const reading = html.match(/<p class="reading-path">(.+?)<\/p>/)?.[1];
  if (["/", "/pricing", "/data-sources", "/responsible-ai", "/about", "/accessibility", "/refund-policy"].includes(path)) {
    const targets = [...(reading || "").matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    assert.ok(targets.length >= 2 && targets.length <= 5, path);
    for (const target of targets) assert.ok(routes.includes(target), target);
  }
  if (["/blog/", "/pricing"].includes(path)) {
    assert.match(html, /<h1>[^<]+<\/h1>\s*<p>[^<]+ is /, path);
  }
  if (path.startsWith("/vs/")) {
    assert.match(html, /aria-label="Breadcrumb"/);
    assert.ok(!html.includes('href="' + path + '"'), path);
  }
  if (path === "/author/jay-tranberg/") {
    const person = nodes.find(n => n["@type"] === "ProfilePage").mainEntity;
    assert.equal(person.name, "Jay Tranberg");
    assert.ok(stories.every(s => html.includes('href="'+s+'"')));
  }
  if (!path.startsWith("/blog/")) continue;
  assert.ok(title.length >= 30 && title.length <= 60, title);
  for (const name of ["og:title", "og:description", "og:image", "twitter:card"])
    assert.ok(html.includes('"' + name + '"'), path + " " + name);
  if (path === "/blog/") {
    const tutorials = html.match(/<section id="tutorials"[^>]*>[\s\S]*?<\/section>/)?.[0];
    const hockey = html.match(/<section id="features"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(tutorials?.includes('href="/blog/how-to-use-the-prospector/"'));
    assert.ok(!hockey?.includes('href="/blog/how-to-use-the-prospector/"'));
    assert.ok(tutorials?.includes('href="/blog/player-prospector-hockey-profile/"'));
    assert.ok(!hockey?.includes('href="/blog/player-prospector-hockey-profile/"'));
    assert.ok(hockey?.includes('href="/blog/nhl-goalie-goals-christmas/"'));
    for (const story of posts)
      assert.ok(html.includes('href="' + story + '"'), story);
    continue;
  }
  const article = nodes.find((n) => n["@type"] === "BlogPosting");
  assert.match(html, /<h2>[^<]+\?<\/h2>/);
  const text = html.split('<article class="article-body feature">')[1].split("<aside")[0];
  assert.ok(text.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length >= 800, path);
  const lead = html.match(/<h1>[^<]+<\/h1>\s*<p>([^<]+)<\/p>/)?.[1];
  const count = lead?.trim().split(/\s+/).length ?? 0;
  assert.ok(count >= 40 && count <= 60, path);
  assert.ok(article.publisher.logo && article.publisher.sameAs.length && article.image);
  assert.equal(article.url, siteOrigin + path);
  assert.ok(article.author.name && html.includes(article.author.name));
  assert.ok(html.includes('datetime="' + article.dateModified + '"'));
  assert.ok(article.author.sameAs.includes("https://www.linkedin.com/in/jaytranberg"));
  assert.match(html, /aria-label="Breadcrumb"/);
  assert.equal(article.author["@type"], "Person");
  assert.equal(article.author.name, "Jay Tranberg");
  assert.equal(article.author.url, siteOrigin+"/author/jay-tranberg/");
  assert.equal(new Set(article.publisher.sameAs).size, 3);
  assert.ok(article.video["@type"] === "VideoObject" && article.video.duration);
  assert.ok(Date.parse(article.video.uploadDate) <= Date.parse(article.datePublished));
  assert.ok(html.includes('data-embed="' + article.video.embedUrl + '"'));
  assert.equal(article.video.thumbnailUrl, article.image);
  assert.ok(readFileSync("dist"+new URL(article.image).pathname).length > 1000);
  const more = html.split('aria-label="Related features"')[1].split("</section>")[0];
  assert.equal(stories.filter(s => s !== path && more.includes('href="'+s+'"')).length, 3);
}
console.log("Verified " + routes.length + " routes and " + stories.length + " video features.");

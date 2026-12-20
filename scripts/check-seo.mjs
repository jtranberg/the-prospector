import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { siteOrigin } from "../src/lib/publicSeo.mjs";

const read = (path) => readFileSync("dist/" + path, "utf8");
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
const guides = posts.filter(path => !read(path.slice(1)+"index.html").includes("data-embed="));
const stories = posts.filter(path => !guides.includes(path));
assert.ok(guides.length >= 5 && stories.length >= 5);
for (const path of routes) {
  const html = read(
    path.endsWith("/")
      ? path.slice(1) + "index.html"
      : "seo-pages/" + path.slice(1).replaceAll("/", "-") + ".html",
  );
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
  if (["/blog/", "/pricing", "/author/heycatch/"].includes(path)) {
    assert.match(html, /<h1>[^<]+<\/h1>\s*<p>[^<]+ is /, path);
  }
  if (path === "/author/heycatch/") {
    assert.ok(nodes.some(n => n.name === "HeyCatch" && n.logo && n.url));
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
    for (const guide of posts)
      assert.ok(html.includes('href="' + guide + '"'), guide);
    continue;
  }
  const article = nodes.find((n) => n["@type"] === "BlogPosting");
  const lead = html.match(/<h1>[^<]+<\/h1>\s*<p>([^<]+)<\/p>/)?.[1];
  const count = lead?.trim().split(/\s+/).length ?? 0;
  assert.ok(count >= 40 && count <= 60, path);
  assert.ok(article.publisher.logo && article.publisher.sameAs.length && article.image);
  if (article.author["@type"] === "Organization") assert.ok(article.author.logo);
  assert.equal(article.url, siteOrigin + path);
  assert.ok(article.author.name && html.includes(article.author.name));
  assert.ok(html.includes('datetime="' + article.dateModified + '"'));
  if (stories.includes(path)) {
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
    continue;
  }
  assert.match(html, /guide\.svg"[^>]+alt="[^"]+"/);
  assert.ok(read(path.slice(1) + "guide.svg").includes("<svg"));
  assert.match(html, /aria-label="Breadcrumb"/);
  const links = html.match(/aria-label="Related guides"([\s\S]*?)<\/nav>/)[1];
  const related = [...links.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(new Set(related).size >= 3 && related.length <= 5);
  for (const href of related) assert.ok(href !== path && guides.includes(href));
}
console.log(
  "Verified " + routes.length + " routes and " + guides.length + " guides and " + stories.length + " video features.",
);

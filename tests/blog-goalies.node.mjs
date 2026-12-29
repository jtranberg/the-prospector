import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, copyFile, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { features, uploads, edition } from "../scripts/hockey-features.mjs";
import { buildFeatures } from "../scripts/build-features.mjs";
import { productionReportOnlyCsp } from "../scripts/production-csp.mjs";

const slug = "/blog/nhl-goalie-goals-christmas/";
const videoId = "5JCWd36GFB0";
const icon = 'href="/rink/prospector-64.png"';
const touchIcon = 'href="/rink/prospector-180.png"';
const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test("goalie Christmas feature has valid video metadata and substantial editorial copy", () => {
  const f = features.find(item => item.video === videoId);
  assert.ok(f);
  assert.equal(f.runtime, "2:46");
  assert.equal(uploads[videoId].duration, "PT2M46S");
  assert.ok(Date.parse(f.datePublished) >= Date.parse(uploads[videoId].uploadDate));
  assert.ok(f.lead.split(/\s+/).length >= 40 && f.lead.split(/\s+/).length <= 60);
  assert.ok(f.body.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length >= 800);
  assert.equal(new Set(f.related).size, 3);
  assert.ok(f.related.every(s => features.some(item => item.slug === s)));
});

test("new covers are valid JPEG and WebP files", async () => {
  const jpg = await readFile(new URL("../public/features/" + videoId + ".jpg", import.meta.url));
  const webp = await readFile(new URL("../public/features/" + videoId + ".webp", import.meta.url));
  assert.equal(jpg.subarray(0, 2).toString("hex"), "ffd8");
  assert.equal(webp.toString("ascii", 0, 4), "RIFF");
  assert.equal(webp.toString("ascii", 8, 12), "WEBP");
  assert.ok(jpg.length > 1000 && webp.length > 1000);
});

test("feature generator updates the index and author page without redating old stories", async () => {
  const root = await mkdtemp(join(tmpdir(), "prospector-blog-"));
  try {
    await mkdir(join(root, "features"), { recursive: true });
    await mkdir(join(root, "blog"), { recursive: true });
    await copyFile(new URL("../public/blog/index.html", import.meta.url), join(root, "blog/index.html"));
    // Only the presence of the older covers is needed to exercise the HTML builder.
    // The real new cover files are independently checked above.
    for (const f of features) await writeFile(join(root, "features", f.video + ".jpg"), "fixture");
    const dates = new Map();
    await buildFeatures(root, dates);
    const story = await readFile(join(root, slug, "index.html"), "utf8");
    const index = await readFile(join(root, "blog/index.html"), "utf8");
    const author = await readFile(join(root, "author/jay-tranberg/index.html"), "utf8");
    const node = schema(story);
    assert.equal(node.author.name, "Jay Tranberg");
    assert.equal(node.datePublished, "2026-12-28");
    assert.equal(node.video.embedUrl, "https://www.youtube-nocookie.com/embed/" + videoId);
    assert.ok(story.includes('data-embed="' + node.video.embedUrl + '"'));
    assert.ok(story.includes('href="https://www.youtube.com/watch?v=' + videoId + '"'));
    assert.ok(story.includes('datetime="2026-12-28"'));
    assert.ok(index.includes('href="' + slug + '"'));
    assert.ok(author.includes('href="' + slug + '"'));
    assert.equal(dates.get(slug), "2026-12-28");
    assert.equal(dates.get("/blog/"), features.map(f => f.datePublished || edition).sort().at(-1));
    for (const page of [story, index, author]) {
      assert.ok(page.includes(icon));
      assert.ok(page.includes(touchIcon));
    }
    for (const f of features.filter(f => f.video !== videoId)) {
      const route = "/blog/" + f.slug + "/";
      const older = await readFile(join(root, route, "index.html"), "utf8");
      assert.equal(schema(older).datePublished, f.datePublished || edition);
      assert.ok(older.includes(icon) && older.includes(touchIcon));
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("privacy-enhanced YouTube frames are allowed without allowing third-party scripts", () => {
  const directives = Object.fromEntries(productionReportOnlyCsp.split("; ").map(rule => {
    const [directive, ...sources] = rule.split(" ");
    return [directive, sources];
  }));
  assert.ok(directives["frame-src"].includes("https://www.youtube-nocookie.com"));
  assert.ok(!directives["script-src"].includes("https://www.youtube-nocookie.com"));
  assert.ok(!directives["script-src"].includes("'unsafe-inline'"));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, copyFile, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { features, uploads, edition } from "../scripts/hockey-features.mjs";
import { buildFeatures } from "../scripts/build-features.mjs";

const videoId = "S2zzNByxiwA";
const route = "/blog/how-to-use-the-prospector/";
const href = 'href="' + route + '"';
const christmas = 'href="/blog/nhl-goalie-goals-christmas/"';

const getSection = (html, id) => html.match(
  new RegExp('<section[^>]*id="' + id + '"[^>]*>[\\s\\S]*?</section>')
)?.[0];

test("educational tutorial has original video metadata and local cover formats", async () => {
  const feature = features.find(f => f.video === videoId);
  assert.equal(feature.section, "tutorials");
  assert.equal(feature.runtime, "1:25");
  assert.equal(uploads[videoId].duration, "PT1M25S");
  assert.ok(Date.parse(uploads[videoId].uploadDate) <= Date.parse(feature.datePublished));
  assert.ok(feature.body.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length >= 800);
  assert.equal(feature.related.length, 3);
  const jpeg = await readFile(new URL("../public/features/" + videoId + ".jpg", import.meta.url));
  const webp = await readFile(new URL("../public/features/" + videoId + ".webp", import.meta.url));
  assert.equal(jpeg.subarray(0, 2).toString("hex"), "ffd8");
  assert.equal(webp.toString("ascii", 8, 12), "WEBP");
});

test("tutorial and hockey stories stay in separate sections and all routes are generated", async () => {
  const root = await mkdtemp(join(tmpdir(), "prospector-tutorial-"));
  try {
    await mkdir(join(root, "features"), { recursive: true });
    await mkdir(join(root, "blog"), { recursive: true });
    await copyFile(new URL("../public/blog/index.html", import.meta.url), join(root, "blog/index.html"));
    for (const f of features) await writeFile(join(root, "features", f.video + ".jpg"), "fixture");
    const dates = new Map();
    await buildFeatures(root, dates);
    for (const name of ["blog/index.html", "author/jay-tranberg/index.html"]) {
      const html = await readFile(join(root, name), "utf8");
      const tutorial = getSection(html, "tutorials");
      const hockey = getSection(html, "features");
      assert.ok(tutorial?.includes("Learn The Prospector"));
      assert.ok(tutorial.includes(href));
      assert.ok(tutorial.includes("story-summary"));
      assert.ok(!tutorial.includes(christmas));
      assert.ok(hockey?.includes(christmas));
      assert.ok(!hockey.includes(href));
      for (const f of features.filter(f => f.section !== "tutorials")) {
        assert.ok(hockey.includes('href="/blog/' + f.slug + '/"'));
      }
    }
    const story = await readFile(join(root, route, "index.html"), "utf8");
    const node = JSON.parse(story.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(node.author.name, "Jay Tranberg");
    assert.equal(node.video.url, "https://www.youtube.com/watch?v=" + videoId);
    assert.equal(node.video.embedUrl, "https://www.youtube-nocookie.com/embed/" + videoId);
    assert.ok(story.includes('href="/blog/#tutorials"'));
    assert.ok(story.includes('href="/rink/prospector-64.png"'));
    assert.equal(dates.get(route), "2026-12-28");
    for (const f of features) assert.equal(dates.get("/blog/" + f.slug + "/"), f.datePublished || edition);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, copyFile, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { features, uploads, edition } from "../scripts/hockey-features.mjs";
import { buildFeatures } from "../scripts/build-features.mjs";

const id = "awczjwQMe4g";
const route = "/blog/player-prospector-hockey-profile/";
const first = "/blog/how-to-use-the-prospector/";
const section = (html, name) => html.match(new RegExp('<section[^>]*id="' + name + '"[^>]*>[\\s\\S]*?</section>'))?.[0];

test("player walkthrough has verified metadata and local thumbnail formats", async () => {
  const f = features.find(f => f.video === id);
  assert.equal(f.section, "tutorials");
  assert.equal(f.runtime, "1:12");
  assert.deepEqual(uploads[id], { uploadDate: "2026-09-30T07:08:55Z", duration: "PT1M12S" });
  assert.equal(f.datePublished, "2026-12-29");
  assert.ok(f.title.length >= 30 && f.title.length <= 60);
  assert.ok(f.lead.trim().split(/\s+/).length >= 40 && f.lead.trim().split(/\s+/).length <= 60);
  assert.ok(f.body.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length >= 800);
  assert.equal(f.related.length, 3);
  for (const slug of f.related) assert.ok(features.some(item => item.slug === slug));
  const jpg = await readFile(new URL("../public/features/" + id + ".jpg", import.meta.url));
  const webp = await readFile(new URL("../public/features/" + id + ".webp", import.meta.url));
  assert.equal(jpg.subarray(0, 2).toString("hex"), "ffd8");
  assert.equal(webp.toString("ascii", 8, 12), "WEBP");
});

test("player tutorial is generated beside the existing tutorial on both indexes, not among hockey features", async () => {
  const root = await mkdtemp(join(tmpdir(), "prospector-player-tutorial-"));
  try {
    await mkdir(join(root, "features"), { recursive: true });
    await mkdir(join(root, "blog"), { recursive: true });
    await copyFile(new URL("../public/blog/index.html", import.meta.url), join(root, "blog/index.html"));
    for (const f of features) await writeFile(join(root, "features", f.video + ".jpg"), "fixture");
    const dates = new Map();
    await buildFeatures(root, dates);
    for (const name of ["blog/index.html", "author/jay-tranberg/index.html"]) {
      const html = await readFile(join(root, name), "utf8");
      const tutorials = section(html, "tutorials");
      const hockey = section(html, "features");
      for (const path of [first, route]) {
        assert.ok(tutorials.includes('href="' + path + '"'));
        assert.ok(!hockey.includes('href="' + path + '"'));
      }
      assert.ok(tutorials.indexOf(first) < tutorials.indexOf(route));
      for (const f of features.filter(f => f.section !== "tutorials")) {
        assert.ok(hockey.includes('href="/blog/' + f.slug + '/"'));
      }
    }
    const html = await readFile(join(root, route, "index.html"), "utf8");
    const article = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(article.author.name, "Jay Tranberg");
    assert.equal(article.video.url, "https://www.youtube.com/watch?v=" + id);
    assert.equal(article.video.embedUrl, "https://www.youtube-nocookie.com/embed/" + id);
    assert.ok(html.includes('href="/blog/#tutorials"'));
    assert.equal(dates.get(route), "2026-12-29");
    assert.equal(dates.get(first), "2026-12-28");
    assert.equal(dates.get("/blog/"), features.map(f => f.datePublished || edition).sort().at(-1));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

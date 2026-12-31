import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, copyFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { features, uploads } from "../scripts/hockey-features.mjs";
import { buildFeatures } from "../scripts/build-features.mjs";
const id = "MIK3jy979R0";
const slug = "/blog/hockey-stats-player-development/";
test("hockey stats feature uses the verified video and local cover, and appears on both indexes", async () => {
  const f = features.find(item => item.video === id);
  assert.equal(f.runtime, "1:34");
  assert.equal(f.datePublished, "2026-12-31");
  assert.deepEqual(uploads[id], { uploadDate: "2026-12-31T06:00:09Z", duration: "PT1M34S" });
  assert.ok(f.related.every(s => features.some(item => item.slug === s)));
  const jpg = await readFile(new URL("../public/features/" + id + ".jpg", import.meta.url));
  const webp = await readFile(new URL("../public/features/" + id + ".webp", import.meta.url));
  assert.equal(jpg.subarray(0, 2).toString("hex"), "ffd8");
  assert.equal(webp.toString("ascii", 8, 12), "WEBP");
  const root = await mkdtemp(join(tmpdir(), "prospector-stats-blog-"));
  try {
    await mkdir(join(root, "blog"), { recursive: true });
    await mkdir(join(root, "features"), { recursive: true });
    await copyFile(new URL("../public/blog/index.html", import.meta.url), join(root, "blog/index.html"));
    for (const f of features) await writeFile(join(root, "features", f.video + ".jpg"), "fixture");
    const dates = new Map();
    await buildFeatures(root, dates);
    for (const route of ["blog/index.html", "author/jay-tranberg/index.html"]) {
      assert.ok((await readFile(join(root, route), "utf8")).includes('href="' + slug + '"'));
    }
    const page = await readFile(join(root, slug, "index.html"), "utf8");
    const schema = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema.author.name, "Jay Tranberg");
    assert.equal(schema.video.url, "https://www.youtube.com/watch?v=" + id);
    assert.equal(schema.video.embedUrl, "https://www.youtube-nocookie.com/embed/" + id);
    assert.equal(dates.get(slug), "2026-12-31");
    assert.equal(dates.get("/blog/"), "2026-12-31");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

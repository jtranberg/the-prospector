import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PNG } from "pngjs";
import { organizationProfiles, siteOrigin } from "../src/lib/publicSeo.mjs";

const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const decode = (s) =>
  s
    .replace(/&(?:#x27|#39|apos);/gi, "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

const schema = (data) =>
  '<script type="application/ld+json">' +
  JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll(
    "<",
    "\\u003c",
  ) +
  "</script>";
const publisher = {
  "@type": "Organization",
  "@id": siteOrigin + "/#organization",
  name: "United Sports Prospects",
  url: siteOrigin + "/",
  logo: siteOrigin + "/icon.png",
  sameAs: organizationProfiles,
};
const card = siteOrigin + "/blog/scouting.png";

// Centre crop the existing hockey hero for a 1200 x 630 link preview.
async function shareImage(root) {
  const source = PNG.sync.read(
    await readFile(join(root, "prospectorHero.png")),
  );
  const out = new PNG({ width: 1200, height: 630 });
  const scale = Math.min(source.width / out.width, source.height / out.height);
  for (let y = 0; y < out.height; y++) {
    const sy = Math.floor(
      source.height / 2 + (y + 0.5 - out.height / 2) * scale,
    );
    for (let x = 0; x < out.width; x++) {
      const sx = Math.floor(
        source.width / 2 + (x + 0.5 - out.width / 2) * scale,
      );
      const offset = 4 * (sy * source.width + sx);
      source.data.copy(out.data, 4 * (y * out.width + x), offset, offset + 4);
    }
  }
  await writeFile(join(root, "blog/scouting.png"), PNG.sync.write(out));
}

export async function buildBlog(root) {
  await shareImage(root);
  const file = join(root, "blog/index.html");
  const html = await readFile(file, "utf8");
  const title = decode(html.match(/<title>(.*?)<[/]title>/)[1]);
  const description = decode(html.match(/name="description"\s+content="([^"]+)"/)[1]);
  const url = siteOrigin + "/blog/";
  const data = { "@type": "Blog", name: title, url, description, publisher };
  const tags = Object.entries({
    title,
    description,
    image: card,
    url,
    type: "website",
    "image:width": "1200",
    "image:height": "630",
  })
    .map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`)
    .join("\n");
  await writeFile(
    file,
    html.replace(
      "</head>",
      () =>
        tags +
        '\n<meta name="twitter:card" content="summary_large_image">\n' +
        schema(data) +
        "\n</head>",
    ),
  );
}

import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PNG } from "pngjs";
import { organizationProfiles, siteOrigin } from "../src/lib/publicSeo.mjs";

const alberta = "alberta-junior-b-hockey-leagues";
const norcal = "norcal-youth-hockey-player-stats";
const olympic = "olympic-hockey-player-stats";
const draft = "how-to-compare-nhl-draft-prospects-across-leagues";
const utah = "utah-hockey-club-roster-depth-chart";
const credit = {
  name: "HeyCatch",
  url: "https://heycatch.ai/",
  slug: "heycatch",
  type: "Organization",
  logo: "https://heycatch.ai/icon-512.png",
};
// Source dates come from commits 39bf179, 6bdab7d, b40bce3 and 5e3a376.
// Set published only from a confirmed publication record.
const original = {
  author: credit,
  modified: "2026-12-20",
  published: null,
  reviewer: null,
  disclosure:
    "HeyCatch used AI to write this guide for United Sports Prospects.",
};
const guides = {
  [alberta]: {
    ...original,
    added: "2026-11-23",
    related: [norcal, draft, utah],
    steps: ["Identify the league", "Check the schedule", "Compare opponents"],
  },
  [norcal]: {
    ...original,
    added: "2026-11-23",
    related: [alberta, draft, olympic],
    steps: [
      "Match age and tier",
      "Check games played",
      "Compare points per game",
    ],
  },
  [olympic]: {
    ...original,
    added: "2026-11-23",
    related: [draft, utah, norcal],
    steps: [
      "Find the game sheet",
      "Check scoring credits",
      "Check tournament totals",
    ],
  },
  [draft]: {
    ...original,
    added: "2026-11-25",
    related: [alberta, norcal, olympic],
    steps: [
      "Match draft age",
      "Check league strength",
      "Compare roles and minutes",
    ],
  },
  [utah]: {
    ...original,
    added: "2026-11-25",
    related: [draft, olympic, alberta],
    steps: [
      "Check line combinations",
      "Review special teams",
      "Confirm recent ice time",
    ],
  },
};
const esc = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const decode = (s) =>
  s
    .replace(/&(?:#x27|#39|apos);/gi, "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");
const pathFor = (slug) => "/blog/" + (slug ? slug + "/" : "");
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
const profile = (writer) => "/author/" + writer.slug + "/";
const authorPath = profile(credit);
function authorSchema(writer) {
  // Only use Person for a confirmed writer with a real on-site profile.
  if (writer.type === "Person" && (!writer.name || !writer.slug || !writer.url)) {
    throw Error("A named writer needs a profile and a verified external URL");
  }
  return {
    "@type": writer.type,
    name: writer.name,
    url: siteOrigin + profile(writer),
    ...(writer.logo && { logo: writer.logo }),
    ...(writer.url && { sameAs: [writer.url] }),
  };
}
const date = (value) => '<time datetime="' + value + '">' + value + "</time>";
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

function diagram(steps) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="246" viewBox="0 0 680 246">
  <rect width="680" height="246" rx="18" fill="#11243a"/>
  <path stroke="#d4af65" stroke-width="3" d="M54 45V201"/>
  <g font-family="system-ui,sans-serif" font-size="30">${steps
    .map(
      (step, i) =>
        `<g transform="translate(54 ${45 + i * 78})"><circle r="25" fill="#d4af65"/>
    <text text-anchor="middle" y="10" fill="#071522">${i + 1}</text>
    <text x="50" y="10" fill="#fff">${esc(step)}</text></g>`,
    )
    .join("")}</g></svg>`;
}

export async function buildBlog(root) {
  const blog = join(root, "blog");
  const slugs = (await readdir(blog, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  const pages = new Map();
  const dates = new Map();
  for (const slug of ["", ...slugs]) {
    const file = join(blog, slug, "index.html");
    const html = await readFile(file, "utf8");
    const title = decode(html.match(/<title>(.*?)<\/title>/)[1]);
    const description = decode(
      html.match(/name="description"\s+content="([^"]+)"/)[1],
    );
    if (
      title.length < 30 ||
      title.length > 60 ||
      [...pages.values()].some((p) => p.title === title)
    )
      throw Error("Write a unique 30–60 character title for " + file);
    if (slug && !guides[slug])
      throw Error("Missing editorial record for " + slug);
    if (slug && (!html.includes("<h1>") || !html.includes("</article>")))
      throw Error("Missing article markup in " + file);
    pages.set(slug, { file, html, title, description });
  }
  const list = (names) =>
    "<ul>" +
    names
      .map(
        (s) =>
          `<li><a href="${pathFor(s)}">${esc(pages.get(s).title)}</a></li>`,
      )
      .join("") +
    "</ul>";
  await shareImage(root);
  for (const [slug, page] of pages) {
    const { file, title, description } = page;
    let html = page.html;
    const url = siteOrigin + pathFor(slug);
    let data = { "@type": "Blog", name: title, url, description, publisher };
    if (slug) {
      const g = guides[slug];
      const headline = decode(html.match(/<h1>(.*?)<\/h1>/)[1]);
      const lead = html.match(/<h1>[^<]+<\/h1>\s*<p>([^<]+)<\/p>/)?.[1];
      const words = lead?.trim().split(/\s+/).length ?? 0;
      if (words < 40 || words > 60) throw Error("Expected a 40–60 word answer in " + file);
      const published = g.published
        ? "Published " + date(g.published)
        : "Added to the repository " + date(g.added);
      const review = g.reviewer ? " Reviewed by " + esc(g.reviewer) + "." : "";
      const byline = `<p>Written by <a rel="author" href="${profile(g.author)}">${esc(g.author.name)}</a> · ${published} · Updated ${date(g.modified)}</p>
      <p>${esc(g.disclosure)}${review}</p>`;
      const topic = [alberta, norcal].includes(slug)
        ? ["junior", "Junior and youth hockey"]
        : ["evaluation", "Player evaluation"];
      const crumbs = `<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog/">Scouting guides</a> / <a href="/blog/#${topic[0]}">${topic[1]}</a> / <span aria-current="page">${esc(title)}</span></nav>`;
      const figure = `<img src="${pathFor(slug)}guide.svg" width="680" height="246" alt="${esc(g.steps.join(". "))}.">`;
      await writeFile(join(blog, slug, "guide.svg"), diagram(g.steps));
      if (!html.includes("</ul>"))
        html = html.replace("</h1>", "</h1>" + figure);
      html = html
        .replace("<h1>", crumbs + "<h1>")
        .replace("</p>", () => "</p>" + byline)
        .replace("</ul>", "</ul>" + figure)
        .replace(
          "</article>",
          `<nav aria-label="Related guides"><h2>Related scouting guides</h2>${list(g.related)}</nav></article>`,
        );
      data = {
        "@type": "BlogPosting",
        headline,
        description,
        url,
        mainEntityOfPage: url,
        author: authorSchema(g.author),
        publisher,
        image: card,
        dateModified: g.modified,
        ...(g.published && { datePublished: g.published }),
      };
      dates.set(pathFor(slug), g.modified);
    }
    const tags = Object.entries({
      title,
      description,
      image: card,
      url,
      type: slug ? "article" : "website",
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
  const folder = join(root, authorPath);
  await mkdir(folder, { recursive: true });
  await writeFile(
    join(folder, "index.html"),
    `<!doctype html><html lang="en-CA"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>HeyCatch hockey guides | United Sports Prospects</title>
  <meta name="description" content="Find the hockey research guides HeyCatch wrote for United Sports Prospects and learn how to check the figures against league records.">
  <link rel="canonical" href="${siteOrigin + authorPath}"><link rel="stylesheet" href="/blog/blog.css">${schema(authorSchema(credit))}</head>
  <body><main class="container article-body"><nav><a href="/">Home</a> / <a href="/blog/">Scouting guides</a></nav>
  <h1>HeyCatch hockey guides</h1><p>HeyCatch is the AI writing tool United Sports Prospects used to produce these hockey guides. They cover player statistics, scouting and roster decisions. Check player numbers against the official game sheet or league record before using them in an evaluation.</p>
  <h2>Guides by HeyCatch</h2>${list(slugs.filter((s) => guides[s].author === credit))}</main></body></html>`,
  );
  return dates;
}

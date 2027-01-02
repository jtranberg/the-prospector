import { mkdir, writeFile, access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { features, uploads, edition } from "./hockey-features.mjs";
import { organizationProfiles, siteOrigin } from "../src/lib/publicSeo.mjs";

const path = f => "/blog/" + f.slug + "/";
const poster = f => "/features/" + f.video + ".jpg";
const esc = s => s.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;");
const profile = "/author/jay-tranberg/";
const jay = {
  "@type":"Person", "@id":siteOrigin+profile+"#jay", name:"Jay Tranberg",
  url:siteOrigin+profile, image:siteOrigin+"/jay-tranberg-headshot.png",
  jobTitle:"Founder of United Sports Prospects",
  sameAs:["https://jaytranberg.com/","https://www.linkedin.com/in/jaytranberg"]
};
const publisher = {
  "@type":"Organization", "@id":siteOrigin+"/#organization", name:"United Sports Prospects",
  url:siteOrigin+"/", logo:siteOrigin+"/icon.png", sameAs:organizationProfiles
};
const social = organizationProfiles.map((url,i)=>
  `<a href="${esc(url)}">${["YouTube","Facebook","Instagram"][i]}</a>`).join(" · ");
const credit = `<a href="${profile}" rel="author">Jay Tranberg</a>`;
const tutorials = features.filter(f => f.section === "tutorials");
const hockeyStories = features.filter(f => f.section !== "tutorials");
const dateline = date => new Intl.DateTimeFormat("en-CA",{dateStyle:"long",timeZone:"UTC"}).format(new Date(date));
const cards = (items, tutorialList = false) => `<div class="features">${items.map(f=>`<a class="story" href="${path(f)}">
  <picture><source type="image/webp" srcset="${poster(f).replace(".jpg",".webp")}"><img src="${poster(f)}" alt="${esc(f.alt)}" width="1280" height="720" loading="lazy"></picture>
  <span class="series">${esc(f.series)} · ${f.runtime}</span><strong>${esc(f.title)}</strong>${tutorialList ? `<p class="story-summary">${esc(f.description)}</p>` : ""}</a>`).join("")}</div>`;
function page({url,title,description,image,content,node}) {
  return `<!doctype html>
<html lang="en-CA"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}"><link rel="stylesheet" href="/blog/blog.css"><link rel="icon" type="image/png" sizes="64x64" href="/rink/prospector-64.png"><link rel="apple-touch-icon" sizes="180x180" href="/rink/prospector-180.png">
<meta property="og:type" content="${node.video ? "article":"profile"}">
<meta property="og:url" content="${url}"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({"@context":"https://schema.org",...node}).replaceAll("<","\\u003c")}</script>
${node.video ? '<script src="/features/watch.js" defer></script>':""}</head>
<body><header class="site-header"><div class="container header-inner">
<a class="brand" href="/"><img src="/rink/prospector-64.png" width="38" height="38" alt=""> United Sports Prospects</a>
<a href="/blog/">Hockey features</a></div></header>
<main class="container">${content}</main>
<footer class="site-footer"><nav class="container" aria-label="Follow United Sports Prospects">${social} · <a href="/about">About</a> · <a href="/contact">Contact</a></nav></footer></body></html>`;
}

export async function buildFeatures(root,dates) {
  async function publish(route,options,modifiedOn=edition) {
    const dir=join(root,route);
    await mkdir(dir,{recursive:true});
    await writeFile(join(dir,"index.html"),page({...options,url:siteOrigin+route}));
    dates.set(route,modifiedOn);
  }
  for (const f of features) {
    await access(join(root,poster(f)));
    const publishedOn=f.datePublished || edition;
    const url=siteOrigin+path(f);
    const image=siteOrigin+poster(f);
    const watch="https://www.youtube.com/watch?v="+f.video;
    const embedUrl="https://www.youtube-nocookie.com/embed/"+f.video;
    const video={"@type":"VideoObject",name:f.title,description:f.description,
      thumbnailUrl:image,embedUrl,url:watch,...uploads[f.video]};
    const node={"@type":"BlogPosting","@id":url+"#article",url,mainEntityOfPage:url,
      headline:f.title,description:f.description,author:jay,publisher,image,
      datePublished:publishedOn,dateModified:publishedOn,video};
    const related=f.related.map(slug=>features.find(item=>item.slug===slug));
    const sectionLink=f.section === "tutorials" ? "/blog/#tutorials" : "/blog/#features";
    const sectionLabel=f.section === "tutorials" ? "Learn The Prospector" : "Hockey features";
    const content=`<article class="article-body feature">
    <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="${sectionLink}">${sectionLabel}</a> / ${esc(f.series)}</nav>
    <h1>${esc(f.title)}</h1>
    <p>${esc(f.lead)}</p>
    <div class="byline">By ${credit} · Published <time datetime="${publishedOn}">${dateline(publishedOn)}</time> · Video ${f.runtime}</div>
    <a class="player" href="${watch}" data-embed="${embedUrl}"${f.orientation === "portrait" ? ' data-orientation="portrait"' : ""} aria-label="Play video: ${esc(f.title)}">
      <picture><source type="image/webp" srcset="${poster(f).replace(".jpg",".webp")}"><img src="${poster(f)}" alt="${esc(f.alt)}" width="1280" height="720" fetchpriority="high"></picture>
      <span>▶ Play ${f.runtime}</span></a>
    <a class="direct-video" href="${watch}">Watch on YouTube</a>
    ${f.body}
    <aside class="ice-note"><strong>${esc(f.question)}</strong>
    <a href="${watch}#comments">Join the discussion on YouTube</a></aside>
    <p><a href="/">Explore player research in The Prospector</a> · <a href="/data-sources">How to verify a player’s stats</a></p>
    <small>Based on Jay Tranberg’s video for The Prospector. Written with AI assistance.</small></article>
    <section class="more" aria-label="Related features"><h2>More from the rink</h2>${cards(related)}</section>`;
    await publish(path(f),{...f,image,content,node},publishedOn);
  }
  const latestDate=features.map(f=>f.datePublished || edition).sort().at(-1) || edition;
  await publish(profile,{
    title:"Jay Tranberg | The Prospector hockey features",
    description:"Meet Jay Tranberg, founder of United Sports Prospects, and watch his hockey videos on player development, scoring and the stories behind the stats.",
    image:jay.image,node:{"@type":"ProfilePage",mainEntity:jay,url:jay.url},
    content:`<section class="bio"><img src="/jay-tranberg-headshot.png" alt="Jay Tranberg" width="160" height="160">
      <div><span class="series">The Prospector · Founder &amp; publisher</span><h1>Jay Tranberg</h1>
      <p>Jay Tranberg is the founder of United Sports Prospects and the developer behind The Prospector. He makes hockey videos about the plays that send him back to the game sheet.</p>
      <p>In <em>Then &amp; Now</em>, Jay pairs early footage with NHL highlights. In <em>The Prospector Files</em>, he opens the app to check the numbers behind a player’s story.</p>
      <p><a href="${jay.sameAs[0]}">jaytranberg.com</a> · <a href="${jay.sameAs[1]}">LinkedIn</a> · <a href="/about">About The Prospector</a></p></div></section>
      <section class="more tutorials" id="tutorials"><h2>Learn The Prospector</h2>${cards(tutorials,true)}</section>
      <section class="more" id="features"><h2>Jay’s hockey features</h2>${cards(hockeyStories)}</section>`
  },latestDate);
  const index=join(root,"blog/index.html");
  const html=await readFile(index,"utf8");
  const section=`<section id="tutorials" class="more tutorials"><h2>Learn The Prospector</h2>${cards(tutorials,true)}</section>
  <section id="features" class="more"><h2>Hockey features by ${credit}</h2>${cards(hockeyStories)}</section>`;
  if (!html.includes("<!-- hockey-features -->")) throw Error("Missing blog feature slot");
  await writeFile(index,html.replace("<!-- hockey-features -->",()=>section));
  dates.set("/blog/",latestDate);
}

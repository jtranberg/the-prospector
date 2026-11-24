import { readFile } from "node:fs/promises";
import { indexNowKey, siteOrigin } from "../src/lib/publicSeo.mjs";

const host = new URL(siteOrigin).hostname;
const keyLocation = `${siteOrigin}/${indexNowKey}.txt`;
const timeout = () => AbortSignal.timeout(15000);
const keyResponse = await fetch(keyLocation, { signal: timeout() });
if (!keyResponse.ok || (await keyResponse.text()).trim() !== indexNowKey) {
  throw new Error("The IndexNow key is not live. Publish the production build before submitting.");
}
const sitemap = await readFile("dist/sitemap.xml", "utf8");
const urlList = [...new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((match) => match[1].trim())
  .filter((url) => new URL(url).origin === siteOrigin))];
if (!urlList.length) throw new Error("The built sitemap has no URLs for the live site.");
const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: indexNowKey, keyLocation, urlList }),
  signal: timeout(),
});
if (![200, 202].includes(response.status)) {
  throw new Error(`IndexNow returned HTTP ${response.status}.`);
}
console.log(`IndexNow accepted ${urlList.length} URLs from the built sitemap.`);

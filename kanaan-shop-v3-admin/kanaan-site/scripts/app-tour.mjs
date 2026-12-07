/* The app's screens on the live catalogue (pictures only, to look at before a release). The built app with the
   app-preview flag; no order reaches the shop (POST /api/orders is answered here); the visit isn't counted.
     npm run build && node scripts/app-tour.mjs        → ./tour/*.jpg */
import { chromium } from "playwright";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const SITE = "https://kanaanshop.com";
const DIST = path.resolve("dist");
const OUT = "tour";
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const server = http.createServer((q, r) => {
  let f = path.join(DIST, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(4900, ok));
const APP = "http://localhost:4900";
const api = await fetch(`${SITE}/api/products`, { headers: { "X-Kanaan-Client": "app" } }).then((r) => r.json());
const live = api.products.filter((p) => p.active !== false && !p.soldOut);
const jacket = live.find((p) => p.category === "jackets") || live[0];
const shoe = live.find((p) => p.category === "shoes") || live[1];
const sold = api.products.find((p) => p.soldOut);
const firstSize = (p) => { const c = p.colors.find((c) => p.sizes.some((s) => (p.stock || {})[`${c}|${s}`] > 0)) || p.colors[0]; const s = p.sizes.find((s) => (p.stock || {})[`${c}|${s}`] > 0) || p.sizes[0]; return [c, s]; };
const line = (p) => { const [c, s] = firstSize(p); return { key: `${p.id}-${s}-${c}`, productId: p.id, name: p.name, price: p.discount > 0 ? Math.round(p.price * (1 - p.discount / 100)) : p.price, size: s, colorKey: c, color: c, qty: 1 }; };

const browser = await chromium.launch();
const notes = [];
async function phone({ w = 412, h = 915, theme = "", welcome = true, seed = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-US", timezoneId: "Asia/Beirut" });
  await ctx.addInitScript(([welcome, theme, seed]) => {
    try {
      sessionStorage.setItem("kanaan-app-preview", "1"); localStorage.setItem("kanaan-staff", "1");
      if (!localStorage.getItem("tour-seeded")) {
        localStorage.setItem("tour-seeded", "1");
        if (welcome) localStorage.setItem("kanaan-welcome-seen", "1");
        if (theme) localStorage.setItem("kanaan-theme", theme);
        for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
      }
    } catch { /* fine */ }
  }, [welcome, theme, seed]);
  await ctx.route("**/api/orders", (r) => (r.request().method() === "POST" ? r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ orderNumber: "KS-1042", track: "", total: 0 }) }) : r.continue()));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => notes.push(`page error: ${e.message}`));
  return { ctx, page };
}
const settle = async (page) => {
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete && i.getBoundingClientRect().top < innerHeight * 1.5).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 6000); }))));
  await page.waitForTimeout(700);
};
const open = async (page, p) => { await page.goto(APP + p); await page.waitForSelector(".splash-root", { state: "detached", timeout: 9000 }).catch(() => {}); await settle(page); };
let n = 0;
const shot = async (page, name, full = false) => { await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, "0")}-${name}.jpg`, type: "jpeg", quality: 80, fullPage: full }); console.log("shot", name); };
const step = async (name, fn) => { try { await fn(); } catch (e) { notes.push(`${name}: ${String(e.message).split("\n")[0]}`); console.log("FAILED", name, e.message.split("\n")[0]); } };

for (const theme of ["", "dark"]) {
  const T = theme ? "dark-" : "";
  await step(`${T}first`, async () => { const { ctx, page } = await phone({ theme, welcome: false }); await open(page, "/"); await shot(page, `${T}welcome`); await ctx.close(); });
  const seed = { "kanaan-cart": [line(jacket), line(shoe)], "kanaan-likes": live.slice(2, 5).map((p) => p.id), "kanaan-recently-viewed": live.slice(5, 10).map((p) => p.id), "kanaan-searches": ["black jacket", "jeans 32"], "kanaan-orders": [{ n: "KS-1042", t: "", total: 63, q: 2, at: Date.now() - 2 * 864e5 }] };
  const { ctx, page } = await phone({ theme, seed });
  await step(`${T}home`, async () => { await open(page, "/"); await shot(page, `${T}home`); await shot(page, `${T}home-full`, true); });
  await step(`${T}shop`, async () => { await open(page, "/shop"); await shot(page, `${T}shop`); await page.getByTestId("catalog-filter").tap(); await page.waitForTimeout(500); await shot(page, `${T}filter`); await page.keyboard.press("Escape"); });
  await step(`${T}jeans`, async () => { await open(page, "/shop/jeans"); await shot(page, `${T}jeans`); await page.getByTestId("catalog-filter").tap(); await page.waitForTimeout(500); await shot(page, `${T}jeans-filter`); await page.keyboard.press("Escape"); });
  await step(`${T}search`, async () => { await page.getByTestId("app-search").tap(); await page.waitForTimeout(400); await shot(page, `${T}search-empty`); await page.getByTestId("search-input").fill("جاكيت اسود"); await settle(page); await shot(page, `${T}search-arabic`); await page.getByTestId("search-input").fill("jeens under 35"); await settle(page); await shot(page, `${T}search-typo-price`); await page.keyboard.press("Escape"); });
  await step(`${T}sale`, async () => { await open(page, "/sale"); await shot(page, `${T}sale`); });
  await step(`${T}saved`, async () => { await open(page, "/favorites"); await shot(page, `${T}saved`); });
  await step(`${T}product`, async () => { await open(page, `/product/${jacket.slug}`); await shot(page, `${T}product`); await page.evaluate(() => window.scrollTo(0, 620)); await page.waitForTimeout(400); await shot(page, `${T}product-2`); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(page); await shot(page, `${T}product-end`); await page.evaluate(() => window.scrollTo(0, 0)); await page.locator(".pick-open").tap(); await page.waitForTimeout(600); await shot(page, `${T}size-sheet`); await page.keyboard.press("Escape"); });
  if (sold) await step(`${T}sold`, async () => { await open(page, `/product/${sold.slug}`); await shot(page, `${T}product-sold-out`); });
  await step(`${T}bag`, async () => { await open(page, "/shop"); await page.getByTestId("tab-cart").tap(); await page.waitForTimeout(600); await shot(page, `${T}bag`); });
  await step(`${T}checkout`, async () => { await open(page, "/checkout"); await shot(page, `${T}checkout`); await page.getByTestId("co-area").tap(); await page.waitForTimeout(500); await shot(page, `${T}area`); await page.keyboard.press("Escape"); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300); await shot(page, `${T}checkout-end`); });
  await step(`${T}more`, async () => { await open(page, "/more"); await shot(page, `${T}more`); await shot(page, `${T}more-full`, true); });
  await step(`${T}privacy`, async () => { await open(page, "/privacy"); await shot(page, `${T}privacy`); });
  await ctx.close();
}
for (const [name, w, h] of [["320", 320, 640], ["360", 360, 740], ["sideways", 915, 412], ["tablet", 820, 1180]]) {
  const { ctx, page } = await phone({ w, h, seed: { "kanaan-cart": [line(jacket)] } });
  await step(name, async () => {
    await open(page, "/"); await shot(page, `${name}-home`);
    await open(page, "/shop/jeans"); await shot(page, `${name}-shop`);
    await open(page, `/product/${jacket.slug}`); await shot(page, `${name}-product`);
    await open(page, "/more"); await shot(page, `${name}-more`);
  });
  await ctx.close();
}
fs.writeFileSync(`${OUT}/notes.txt`, notes.join("\n") || "no problems");
console.log(notes.join("\n") || "no problems");
await browser.close();
server.close();

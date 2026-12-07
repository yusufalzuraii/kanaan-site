/* A hard review of the app (7 Dec 2026): the built app (dist, served locally like the bundled app) on the live
   catalogue, with the app-preview flag. Screens and measurements go to ./review. No order ever reaches the shop
   (POST /api/orders, /api/welcome, /api/restock are answered here). The visit isn't counted (kanaan-staff). */
import { chromium } from "playwright";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const SITE = "https://kanaanshop.com";
const DIST = path.resolve("dist");
const OUT = "review";
fs.mkdirSync(OUT, { recursive: true });
const report = { steps: {}, pages: {}, console: [], failed: [], notes: [] };
const log = (...a) => console.log(...a);
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".glb": "model/gltf-binary" };
const server = http.createServer((q, r) => {
  let f = path.join(DIST, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(4900, ok));
const APP = "http://localhost:4900";

const api = await fetch(`${SITE}/api/products`, { headers: { "X-Kanaan-Client": "app" } }).then((r) => r.json());
const all = api.products;
const live = all.filter((p) => p.active !== false && !p.soldOut);
const byCat = (c) => live.filter((p) => p.category === c);
const cats = [...new Set(live.map((p) => p.category))];
const soldOut = all.filter((p) => p.soldOut);
const onSale = live.filter((p) => p.discount > 0);
const manyColors = [...live].sort((a, b) => (b.colors || []).length - (a.colors || []).length)[0];
const longName = [...live].sort((a, b) => b.name.length - a.name.length)[0];
report.catalog = { all: all.length, live: live.length, cats: cats.map((c) => [c, byCat(c).length]), soldOut: soldOut.length, sale: onSale.length, exclusives: live.filter((p) => p.appExclusive).length,
  settings: api.settings, manyColors: [manyColors.slug, (manyColors.colors || []).length], longName: [longName.slug, longName.name],
  noDesc: live.filter((p) => !p.description).length, onePhoto: live.filter((p) => (p.images || []).length <= 1).length,
  names: live.map((p) => p.name), sampleProduct: live[0] };

const browser = await chromium.launch();
const UA = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

async function makeCtx({ w = 412, h = 915, welcome = true, theme = null, seed = {}, dpr = 2, reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, userAgent: UA, locale: "en-US", timezoneId: "Asia/Beirut", reducedMotion: reduced ? "reduce" : "no-preference" });
  await ctx.addInitScript(([welcome, theme, seed]) => {
    try {
      sessionStorage.setItem("kanaan-app-preview", "1");
      localStorage.setItem("kanaan-staff", "1");
      if (!localStorage.getItem("kanaan-seeded")) {
        localStorage.setItem("kanaan-seeded", "1");
        if (welcome) localStorage.setItem("kanaan-welcome-seen", "1");
        if (theme) localStorage.setItem("kanaan-theme", theme);
        for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
      }
    } catch { /* fine */ }
  }, [welcome, theme, seed]);
  // nothing here may reach the shop as an order
  await ctx.route("**/api/orders", (r) => (r.request().method() === "POST" ? r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Review run: orders are switched off." }) }) : r.continue()));
  await ctx.route("**/api/welcome", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ on: true, first: true }) }));
  await ctx.route("**/api/restock/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await ctx.route("**/api/push/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  return ctx;
}
function watch(page, tag) {
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") { const t = m.text(); if (!/not implemented on|plugin is not|Capacitor/i.test(t)) report.console.push(`[${tag}] ${m.type()}: ${t.slice(0, 240)}`); } });
  page.on("pageerror", (e) => report.console.push(`[${tag}] PAGEERROR: ${String(e.message).slice(0, 300)}`));
  page.on("requestfailed", (r) => { const u = r.url(); if (!/\/api\/ev|google|firebase/.test(u)) report.failed.push(`[${tag}] ${r.failure()?.errorText} ${u.slice(0, 160)}`); });
  page.on("response", (r) => { if (r.status() >= 400 && !/api\/orders/.test(r.url())) report.failed.push(`[${tag}] ${r.status()} ${r.url().slice(0, 160)}`); });
}
const settle = async (page, ms = 900) => {
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete && i.getBoundingClientRect().top < innerHeight * 2).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 5000); })))).catch(() => {});
  await page.waitForTimeout(ms);
};
const shot = async (page, name, full = false) => { await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 78, fullPage: full }).catch((e) => log("shot failed", name, e.message)); log("shot", name); };
const go = async (page, p, ms = 1100) => { await page.goto(APP + p, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(2300); await settle(page, ms); }; // 2.3 s: the splash
// inside the app, like a tap on a link (no reload, no splash)
const nav = async (page, p, ms = 900) => { await page.evaluate((p) => { window.history.pushState({}, "", p); window.dispatchEvent(new PopStateEvent("popstate")); }, p); await settle(page, ms); };
const step = async (name, fn) => { const t = Date.now(); try { await fn(); report.steps[name] = `ok ${Date.now() - t}ms`; } catch (e) { report.steps[name] = `FAILED: ${String(e.message || e).slice(0, 400)}`; log("STEP FAILED", name, String(e.message).slice(0, 300)); } };

/* what a careful eye measures on a screen */
const audit = async (page, name) => {
  const a = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05; };
    const label = (el) => (el.getAttribute("aria-label") || el.innerText || el.title || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const tappable = [...document.querySelectorAll("button, a[href], [role=button], [role=radio], [role=tab], input, select, textarea")].filter(vis);
    const small = []; const unnamed = [];
    for (const el of tappable) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight * 6) continue;
      if ((r.width < 40 || r.height < 40) && !["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName) || (el.type === "checkbox" && r.width < 24)) small.push(`${Math.round(r.width)}x${Math.round(r.height)} "${label(el)}"`);
      if (!label(el) && !["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)) unnamed.push(el.outerHTML.slice(0, 110));
    }
    const text = document.body.innerText;
    const emoji = [...new Set(text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || [])];
    const tiny = []; const seen = new Set();
    for (const el of document.querySelectorAll("p, span, small, a, button, label, h1, h2, h3, b, em, li, div")) {
      if (!vis(el) || el.children.length || !el.textContent.trim()) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 11) { const k = `${fs}px "${el.textContent.trim().slice(0, 30)}"`; if (!seen.has(k)) { seen.add(k); tiny.push(k); } }
    }
    const noAlt = [...document.images].filter((i) => vis(i) && !i.hasAttribute("alt")).length;
    const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute("src")).map((i) => i.currentSrc.slice(-70));
    const fonts = [...new Set([...document.querySelectorAll("h1,h2,h3,p,button,span")].filter(vis).slice(0, 300).map((e) => getComputedStyle(e).fontFamily.split(",")[0].replace(/["']/g, "")))];
    return { overflowX: document.documentElement.scrollWidth - innerWidth, height: document.documentElement.scrollHeight, small: small.slice(0, 40), smallN: small.length, unnamed: unnamed.slice(0, 12), emoji, tiny: tiny.slice(0, 25), noAlt, broken, fonts, title: document.title, h1: [...document.querySelectorAll("h1")].map((h) => h.innerText.slice(0, 50)), words: text.trim().split(/\s+/).length };
  }).catch((e) => ({ error: e.message }));
  report.pages[name] = a;
};
const texts = async (page, name) => { report.pages[name + ":text"] = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, "\n").slice(0, 3500)).catch(() => ""); };
const swipe = async (page, x1, y1, x2, y2, steps = 8) => {
  const c = await page.context().newCDPSession(page);
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: y1 }] });
  for (let i = 1; i <= steps; i++) { await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x1 + ((x2 - x1) * i) / steps, y: y1 + ((y2 - y1) * i) / steps }] }); await page.waitForTimeout(16); }
  await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(700);
};
const tab = (page, name) => page.locator(`nav.native-tab-bar button[aria-label="${name}"]`);
const hero = byCat("jackets")[0] || live[0];
const P = (p) => `/product/${p.slug || p.id}`;
const cartItem = (p, n = 0) => { const colors = p.colors || []; const ck = (colors[n] && (colors[n].key || colors[n])) || "black"; return { key: `${p.id}-${(p.sizes || ["M"])[0]}-${ck}`, productId: p.id, name: p.name, price: Math.round(p.price * (1 - (p.discount || 0) / 100)), size: (p.sizes || ["M"])[0], colorKey: ck, color: String(ck), qty: 1 }; };

/* ============ A. the very first run ============ */
await step("A first run", async () => {
  const ctx = await makeCtx({ welcome: false }); const page = await ctx.newPage(); watch(page, "first");
  const t0 = Date.now();
  await page.goto(APP + "/", { waitUntil: "commit" });
  for (const ms of [250, 900, 1700, 2600]) { await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0))); await shot(page, `A-first-${String(ms).padStart(4, "0")}ms`); }
  await settle(page, 600); await shot(page, "A-first-welcome"); await texts(page, "A-welcome"); await audit(page, "A-welcome");
  await page.getByRole("button", { name: /let's go/i }).click().catch(() => {});
  await page.waitForTimeout(900); await shot(page, "A-first-after-welcome");
  report.notes.push("notification permission after welcome: " + await page.evaluate(() => (window.Notification ? Notification.permission : "n/a")));
  await ctx.close();
});

/* ============ B. the main walk ============ */
const ctx = await makeCtx({}); const page = await ctx.newPage(); watch(page, "main");
await step("B home", async () => {
  await page.goto(APP + "/", { waitUntil: "domcontentloaded" });
  const perf = await page.evaluate(() => new Promise((ok) => { const out = { cls: 0, lcp: 0 }; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) out.cls += e.value; }).observe({ type: "layout-shift", buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) out.lcp = Math.round(e.startTime); }).observe({ type: "largest-contentful-paint", buffered: true }); } catch { /* fine */ } setTimeout(() => ok(out), 6000); }));
  const res = await page.evaluate(() => { const r = performance.getEntriesByType("resource"); const sum = (f) => Math.round(r.filter(f).reduce((a, e) => a + (e.transferSize || e.encodedBodySize || 0), 0) / 1024); return { js: sum((e) => /\.js/.test(e.name)), css: sum((e) => /\.css/.test(e.name)), img: sum((e) => /img|image|webp|jpg|png/.test(e.name)), font: sum((e) => /woff/.test(e.name)), n: r.length, imgs: r.filter((e) => /img|cdn-cgi/.test(e.name)).length, biggest: r.map((e) => [Math.round((e.transferSize || e.encodedBodySize || 0) / 1024), e.name.slice(-60)]).sort((a, b) => b[0] - a[0]).slice(0, 8) }; });
  report.perf = { ...perf, ...res };
  await settle(page); await shot(page, "B-home"); await audit(page, "home"); await texts(page, "home");
  await shot(page, "B-home-full", true);
  // rails: swipe one
  await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /New in/.test(x.textContent)); if (h) window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 20); }); await settle(page, 500); await shot(page, "B-home-newin");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await settle(page, 600); await shot(page, "B-home-bottom");
});
await step("B tabs", async () => {
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const t of ["Shop", "Favorites", "Home"]) { await tab(page, t).click(); await settle(page, 700); await shot(page, `B-tab-${t}`); if (t === "Favorites") { await audit(page, "favorites-empty"); await texts(page, "favorites-empty"); } }
  await tab(page, "Cart").click(); await page.waitForTimeout(700); await shot(page, "B-tab-Cart-empty"); await texts(page, "cart-empty");
  await page.locator('[aria-label="Close"]').first().click().catch(() => {}); await page.waitForTimeout(400);
  await tab(page, "Search").click(); await page.waitForTimeout(700); await shot(page, "B-tab-Search-open"); await texts(page, "search-open"); await audit(page, "search-open");
  const input = page.locator('[aria-label="Search the shop"] input').first();
  for (const [q, n] of [["jacket", "jacket"], ["nike", "nike"], ["black hoodie L", "multi"], ["جاكيت", "arabic"], ["jaket", "typo"], ["zzzqqq", "none"], ["a", "one-letter"], ["$30", "price"], ["x".repeat(120), "long"]]) {
    await input.fill(q); await page.waitForTimeout(500); await shot(page, `B-search-${n}`);
    report.pages[`search:${n}`] = await page.evaluate(() => document.querySelector('[aria-label="Search the shop"]').innerText.replace(/\n{2,}/g, "\n").slice(0, 500));
  }
  await input.fill("jacket"); await page.keyboard.press("Enter"); await page.waitForTimeout(800); report.notes.push("search Enter → " + page.url()); await shot(page, "B-search-enter");
  await page.locator('[aria-label="Close search"]').click().catch(() => {}); await page.waitForTimeout(300);
});
await step("B catalog", async () => {
  await nav(page, "/shop"); await shot(page, "B-shop-all"); await audit(page, "shop-all"); await texts(page, "shop-all");
  report.notes.push("shop-all cards: " + await page.locator('[data-testid="quick-add"]').count() + " of " + live.length);
  let h0 = 0; for (let i = 0; i < 12; i++) { await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(700); const h = await page.evaluate(() => document.body.scrollHeight); if (h === h0) break; h0 = h; }
  report.notes.push("shop-all after scrolling to the end: cards " + await page.locator('[data-testid="quick-add"]').count() + ", height " + h0);
  await shot(page, "B-shop-all-end");
  for (const c of cats) { await nav(page, `/shop/${c}`, 500); await shot(page, `B-cat-${c}`); }
  await nav(page, "/shop/shoes"); await audit(page, "shop-shoes"); await texts(page, "shop-shoes"); await shot(page, "B-shoes-full", true);
  // filters: a size, then a colour, then a price, then the order
  const chip = (re) => page.locator("button").filter({ hasText: re }).first();
  await page.locator(".cat-size").nth(2).click().catch(() => {}); await settle(page, 400); await shot(page, "B-shoes-size");
  await chip(/^Black\s*\d+$/).click().catch(() => {}); await settle(page, 400); await shot(page, "B-shoes-size-black");
  await chip(/^Under \$/).click().catch(() => {}); await settle(page, 400); await shot(page, "B-shoes-size-black-under"); await texts(page, "shoes-filtered");
  report.notes.push("filtered url: " + page.url());
  await chip(/^Price ↑|Price ↑/).click().catch(() => {}); await settle(page, 400); await shot(page, "B-shoes-sort");
  await nav(page, "/shop/shoes?size=99&color=pink"); await shot(page, "B-shoes-impossible"); await texts(page, "shoes-impossible");
  await nav(page, "/shop/doesnotexist"); await shot(page, "B-cat-unknown"); await texts(page, "cat-unknown");
  await nav(page, "/sale"); await shot(page, "B-sale"); await shot(page, "B-sale-full", true); await texts(page, "sale"); await audit(page, "sale");
  await nav(page, "/exclusives"); await shot(page, "B-exclusives"); await texts(page, "exclusives"); await audit(page, "exclusives");
  await nav(page, "/privacy"); await shot(page, "B-privacy"); await audit(page, "privacy");
  await nav(page, "/nothing-here"); await shot(page, "B-unknown-route"); await texts(page, "unknown-route");
  await nav(page, "/account"); await shot(page, "B-account"); await texts(page, "account");
  await nav(page, "/order/KS-000000?t=nope", 2500); await shot(page, "B-order-unknown"); await texts(page, "order-unknown");
});
await step("B product", async () => {
  await nav(page, P(hero)); await shot(page, "B-product"); await audit(page, "product"); await texts(page, "product"); await shot(page, "B-product-full", true);
  for (let i = 1; i <= 4; i++) { await page.evaluate((y) => window.scrollTo(0, y), i * 700); await settle(page, 400); await shot(page, `B-product-scroll${i}`); }
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
  // the gallery: a swipe to the next photo
  await swipe(page, 330, 380, 80, 380); await shot(page, "B-product-photo2");
  // the page: a swipe sideways low on the page = the next piece
  const before = page.url(); await page.evaluate(() => window.scrollTo(0, 900)); await page.waitForTimeout(300); await swipe(page, 350, 500, 60, 505); report.notes.push(`swipe next piece: ${before.split("/").pop()} → ${page.url().split("/").pop()}`);
  await nav(page, P(hero));
  // back with a sheet open
  const len0 = await page.evaluate(() => history.length);
  await page.locator("button.pick-open").first().click(); await page.waitForTimeout(800); await shot(page, "B-size-sheet"); await audit(page, "size-sheet");
  report.notes.push(`size sheet: history ${len0} → ${await page.evaluate(() => history.length)}`);
  await page.evaluate(() => history.back()); await page.waitForTimeout(900);
  report.notes.push(`back with the size sheet open → url ${page.url().replace(APP, "")}, sheet still there: ${await page.locator(".pick-sheet").count()}`);
  await nav(page, P(hero));
  await page.locator("button.pick-open").first().click(); await page.waitForTimeout(700);
  const sheet = page.locator(".pick-sheet").last();
  const sz = sheet.locator("button:not([disabled])").filter({ hasText: /^\s*(XS|S|M|L|XL|XXL|\d\d)\s*(\d+\s*left)?\s*$/i });
  await sz.first().click(); await page.waitForTimeout(400);
  const add = sheet.locator("button").last();
  await add.dblclick({ delay: 30 }).catch(() => {}); await page.waitForTimeout(900);
  report.notes.push("double tap on Add → cart " + await page.evaluate(() => localStorage.getItem("kanaan-cart")));
  await shot(page, "B-cart-after-add"); await audit(page, "cart-drawer"); await texts(page, "cart-drawer");
  // one more until the shop has no more
  for (let i = 0; i < 6; i++) await page.locator('[aria-label="One more"]').first().click({ force: true }).catch(() => {});
  await page.waitForTimeout(400); await shot(page, "B-cart-max"); await texts(page, "cart-max");
  report.notes.push("after 6 x one more → " + await page.evaluate(() => JSON.parse(localStorage.getItem("kanaan-cart") || "[]").map((i) => `${i.name} ${i.size} x${i.qty}`).join("; ")));
  await page.locator('[aria-label="Close"]').first().click().catch(() => {}); await page.waitForTimeout(400);
  // like, share
  await nav(page, P(hero)); const shareBtns = await page.locator("button, a").filter({ hasText: /share|copy link|whatsapp/i }).allTextContents(); report.notes.push("share row: " + shareBtns.map((t) => t.trim().slice(0, 20)).join(" | "));
  if (soldOut[0]) { await nav(page, P(soldOut[0])); await shot(page, "B-product-soldout"); await texts(page, "product-soldout"); await page.evaluate(() => window.scrollTo(0, 500)); await page.waitForTimeout(300); await shot(page, "B-product-soldout-b"); }
  if (onSale[0]) { await nav(page, P(onSale[0])); await shot(page, "B-product-sale"); }
  await nav(page, P(manyColors)); await shot(page, "B-product-manycolors"); await page.locator("button.pick-open").first().click().catch(() => {}); await page.waitForTimeout(700); await shot(page, "B-product-manycolors-sheet"); await page.evaluate(() => history.back()).catch(() => {});
  await nav(page, P(longName)); await shot(page, "B-product-longname");
  await nav(page, "/product/this-piece-is-gone"); await shot(page, "B-product-unknown"); await texts(page, "product-unknown");
  for (const c of ["shoes", "jeans", "knitwear", "sets"]) { const p = byCat(c)[0]; if (p) { await nav(page, P(p), 600); await shot(page, `B-product-${c}`); await page.evaluate(() => window.scrollTo(0, 620)); await page.waitForTimeout(300); await shot(page, `B-product-${c}-b`); } }
});
await step("B big bag + favorites", async () => {
  const six = [byCat("jackets")[0], byCat("hoodies")[0], byCat("shoes")[0], byCat("jeans")[0], byCat("knitwear")[0], byCat("pants")[0], longName].filter(Boolean).map((p) => cartItem(p));
  await page.evaluate(([c, l]) => { localStorage.setItem("kanaan-cart", JSON.stringify(c)); localStorage.setItem("kanaan-likes", JSON.stringify(l)); }, [six, live.slice(0, 9).map((p) => p.id)]);
  await go(page, "/"); await shot(page, "B-home-yours");
  await tab(page, "Cart").click(); await page.waitForTimeout(800); await shot(page, "B-cart-7"); await texts(page, "cart-7");
  await page.locator('[aria-label="Your cart"]').evaluate((el) => { const s = [...el.querySelectorAll("*")].find((x) => x.scrollHeight > x.clientHeight + 20); if (s) s.scrollTop = s.scrollHeight; }).catch(() => {}); await page.waitForTimeout(300); await shot(page, "B-cart-7-end");
  await page.locator('[aria-label="Close"]').first().click().catch(() => {});
  await nav(page, "/favorites"); await shot(page, "B-favorites-9"); await audit(page, "favorites");
});
await step("B checkout", async () => {
  await nav(page, "/checkout"); await shot(page, "B-checkout"); await audit(page, "checkout"); await texts(page, "checkout"); await shot(page, "B-checkout-full", true);
  report.pages.checkoutFields = await page.evaluate(() => [...document.querySelectorAll("form input, form select, form textarea")].map((e) => ({ id: e.id, type: e.type, inputmode: e.getAttribute("inputmode"), autocomplete: e.getAttribute("autocomplete"), enterkeyhint: e.getAttribute("enterkeyhint"), fs: getComputedStyle(e).fontSize, h: Math.round(e.getBoundingClientRect().height) })));
  const submit = page.locator('form button[type="submit"]').last();
  await submit.click(); await page.waitForTimeout(700); await shot(page, "B-checkout-empty-submit"); report.notes.push("empty submit → " + await page.locator('[data-testid="checkout-error"]').innerText().catch(() => "no message"));
  await page.fill("#co-name", "Review Run"); await page.fill("#co-phone", "12"); await submit.click(); await page.waitForTimeout(600); await shot(page, "B-checkout-bad-phone"); report.notes.push("bad phone → " + await page.locator('[data-testid="checkout-error"]').innerText().catch(() => "no message"));
  for (const ph of ["03123456", "+961 70 123 456", "0096171123456", "71-123-456", "٠٣١٢٣٤٥٦", "3123456", "+1 415 555 2671"]) { await page.fill("#co-phone", ph); await page.locator("#co-name").click(); await page.waitForTimeout(250); report.notes.push(`phone "${ph}" → field "${await page.inputValue("#co-phone")}" hint "${await page.locator("#co-phone").evaluate((e) => e.closest("div").parentElement.innerText.split("\n").pop())}"`); }
  await page.fill("#co-phone", "03 123 456");
  const opts = await page.locator("#co-area option").allTextContents(); report.notes.push("areas: " + opts.join(" | "));
  await page.selectOption("#co-area", { label: "Saida" }).catch(() => {}); await page.waitForTimeout(400);
  await page.fill("#co-address", "Riad El Solh street, near the old souk, 3rd floor"); await page.fill("#co-notes", "Call before coming. ".repeat(12));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(400); await shot(page, "B-checkout-filled-saida"); await texts(page, "checkout-saida");
  await page.selectOption("#co-area", { index: 3 }); await page.waitForTimeout(400); await texts(page, "checkout-other-area");
  await page.fill("#co-address", "Saida, near the sea castle"); await page.selectOption("#co-area", { label: "South Lebanon (outside Saida)" }).catch(() => {}); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector("#co-address").scrollIntoView({ block: "center" })); await shot(page, "B-checkout-saida-hint");
  // the shop answers with an error
  await submit.click(); await page.waitForTimeout(1500); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await shot(page, "B-checkout-server-error"); report.notes.push("server 500 → " + await page.locator('[data-testid="checkout-error"]').innerText().catch(() => "no message"));
  // no answer at all
  await ctx.unroute("**/api/orders"); await ctx.route("**/api/orders", (r) => r.abort());
  await submit.click(); await page.waitForTimeout(1800); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await shot(page, "B-checkout-no-network"); await texts(page, "checkout-no-network");
  // the order goes in (answered here, never by the shop)
  await ctx.unroute("**/api/orders");
  await ctx.route("**/api/orders", async (r) => { const b = JSON.parse(r.request().postData() || "{}"); report.orderBody = b; const cart = JSON.parse(await page.evaluate(() => localStorage.getItem("kanaan-cart"))); const subtotal = cart.reduce((a, i) => a + i.qty * i.price, 0); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, orderNumber: "KS-REVIEW", track: "reviewtoken", phone: "03 123 456", items: cart, subtotal, delivery: 5, total: subtotal + 5, pay: "cod" }) }); });
  await page.route("https://wa.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<h1>WhatsApp would open here</h1>" }));
  const pop = page.waitForEvent("popup", { timeout: 4000 }).catch(() => null);
  await page.locator('form button[type="submit"]').last().click(); const pp = await pop; report.notes.push("after order: popup " + (pp ? pp.url().slice(0, 60) : "none") + ", url " + page.url().slice(0, 80)); if (pp) await pp.close().catch(() => {});
  await page.waitForTimeout(2200); await shot(page, "B-order-placed"); await texts(page, "order-placed"); await audit(page, "order-placed"); await shot(page, "B-order-placed-full", true);
  report.notes.push("cart after order: " + await page.evaluate(() => localStorage.getItem("kanaan-cart")) + " | saved details: " + await page.evaluate(() => Object.keys(localStorage).filter((k) => /checkout|details|info|ordered/.test(k)).map((k) => k + "=" + localStorage.getItem(k).slice(0, 80)).join(" ; ")));
  await nav(page, "/"); await shot(page, "B-home-after-order");
  await page.evaluate((c) => localStorage.setItem("kanaan-cart", JSON.stringify(c)), [cartItem(hero)]); await go(page, "/checkout"); await shot(page, "B-checkout-second-time"); await texts(page, "checkout-second-time");
});
await step("B offline mid-visit", async () => {
  await go(page, "/shop/jackets");
  await ctx.setOffline(true); await page.waitForTimeout(1200); await shot(page, "B-offline-banner");
  await nav(page, P(byCat("jackets")[2] || hero), 1500); await shot(page, "B-offline-product");
  await nav(page, "/shop/sets", 1200); await shot(page, "B-offline-sets");
  await ctx.setOffline(false); await page.waitForTimeout(1500); await shot(page, "B-online-again");
});
await ctx.close();

/* ============ C. cold starts the hard way ============ */
await step("C slow network, nothing saved", async () => {
  const c = await makeCtx({}); const p = await c.newPage(); watch(p, "slow");
  const cdp = await c.newCDPSession(p); await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 500, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (200 * 1024) / 8 });
  const t0 = Date.now(); await p.goto(APP + "/", { waitUntil: "commit" });
  for (const ms of [1500, 3000, 5000, 8000, 13000]) { await p.waitForTimeout(Math.max(0, ms - (Date.now() - t0))); await shot(p, `C-slow-${String(ms).padStart(5, "0")}ms`); }
  report.notes.push("slow: first product photo complete at ~" + await p.evaluate(() => { const i = [...document.images].find((x) => /img\/|cdn-cgi/.test(x.currentSrc)); return i ? (i.complete ? "done" : "still loading") : "no photo yet"; }));
  await c.close();
});
await step("C shop unreachable, nothing saved", async () => {
  const c = await makeCtx({}); await c.route(`${SITE}/**`, (r) => r.abort()); const p = await c.newPage(); watch(p, "down");
  await p.goto(APP + "/", { waitUntil: "domcontentloaded" }); await p.waitForTimeout(4000); await shot(p, "C-down-home"); report.pages["down-home:text"] = await p.evaluate(() => document.body.innerText.slice(0, 600));
  await p.waitForTimeout(9000); await shot(p, "C-down-home-13s"); report.pages["down-home-13s:text"] = await p.evaluate(() => document.body.innerText.slice(0, 600));
  await tab(p, "Shop").click(); await p.waitForTimeout(1500); await shot(p, "C-down-shop"); report.pages["down-shop:text"] = await p.evaluate(() => document.body.innerText.slice(0, 600));
  await tab(p, "Search").click(); await p.waitForTimeout(600); await shot(p, "C-down-search");
  await c.close();
});
await step("C shop unreachable, a catalogue saved", async () => {
  const c = await makeCtx({}); const p = await c.newPage(); watch(p, "saved");
  await go(p, "/"); await c.route(`${SITE}/**`, (r) => r.abort());
  await go(p, "/"); await shot(p, "C-saved-home"); await nav(p, "/shop/shoes"); await shot(p, "C-saved-shoes");
  await c.close();
});

/* ============ D. other phones, other settings ============ */
const quick = async (tag, opts, extra) => step(`D ${tag}`, async () => {
  const c = await makeCtx({ seed: { "kanaan-cart": [cartItem(hero), cartItem(byCat("shoes")[0] || live[1])], "kanaan-likes": live.slice(0, 3).map((p) => p.id) }, ...opts }); const p = await c.newPage(); watch(p, tag);
  if (extra) await extra(p, c);
  await go(p, "/"); await shot(p, `D-${tag}-home`); await audit(p, `${tag}:home`); await shot(p, `D-${tag}-home-full`, true);
  await nav(p, "/shop/shoes"); await shot(p, `D-${tag}-shoes`); await audit(p, `${tag}:shoes`);
  await nav(p, P(hero)); await shot(p, `D-${tag}-product`); await audit(p, `${tag}:product`);
  await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(300); await shot(p, `D-${tag}-product-b`); await p.evaluate(() => window.scrollTo(0, 0));
  await p.locator("button.pick-open").first().click().catch(() => {}); await p.waitForTimeout(700); await shot(p, `D-${tag}-size-sheet`); await p.locator('.pick-sheet [aria-label="Close"]').first().click().catch(() => p.evaluate(() => history.back()));
  await p.waitForTimeout(400); await tab(p, "Cart").click().catch(() => {}); await p.waitForTimeout(700); await shot(p, `D-${tag}-cart`); await p.locator('[aria-label="Close"]').first().click().catch(() => {});
  await nav(p, "/checkout"); await shot(p, `D-${tag}-checkout`); await audit(p, `${tag}:checkout`); await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300); await shot(p, `D-${tag}-checkout-end`);
  await tab(p, "Search").click().catch(() => {}); await nav(p, "/favorites"); await shot(p, `D-${tag}-favorites`);
  await c.close();
});
await quick("small360", { w: 360, h: 640 });
await quick("narrow320", { w: 320, h: 568 });
await quick("dark", { theme: "dark" });
await quick("bigtext", {}, async (p) => { await p.addInitScript(() => { const s = document.createElement("style"); s.textContent = "html{-webkit-text-size-adjust:120%!important;text-size-adjust:120%!important}"; document.documentElement.appendChild(s); }); });
await quick("landscape", { w: 915, h: 412 });
await quick("tablet", { w: 800, h: 1280 });
await quick("reduced", { reduced: true });

await browser.close(); server.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
log("steps:", JSON.stringify(report.steps, null, 1)); log("files:", fs.readdirSync(OUT).length);

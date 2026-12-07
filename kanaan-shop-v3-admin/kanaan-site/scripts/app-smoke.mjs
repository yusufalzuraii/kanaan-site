/* The app's integration test (since 1.3). The built app (dist) in a phone-sized browser with the app-preview flag,
   on a made-up catalogue: nothing here touches the live shop. It walks what the 7 Dec 2026 review found broken and
   what 1.3 added, and fails loudly if any of it regresses.

     npm run build && node scripts/app-smoke.mjs            (needs `playwright`; CHROME=/path/to/chrome to pick one)
     SHOTS=dir  also writes a screenshot per step */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import assert from "node:assert/strict";

const { chromium } = await import(process.env.PLAYWRIGHT || "playwright");
const DIST = path.resolve("dist");
const SHOTS = process.env.SHOTS || "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const SITE = "https://kanaanshop.com";

/* ---------- a small shop ---------- */
const CATS = [["sweatshirts", "Sweatshirts"], ["jeans", "Jeans"], ["jackets", "Jackets"], ["shoes", "Shoes"], ["underwear", "Underwear"]];
const HUES = { black: "#1b1b1f", white: "#e9e7e1", blue: "#3c6fb4", beige: "#cdbb9a", gray: "#8c8f94", brown: "#6b4a33" };
const now = Date.now();
const piece = (n, name, category, price, colors, sizes, extra = {}) => {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const stock = {};
  for (const c of colors) for (const s of sizes) stock[`${c}|${s}`] = extra.soldOut ? 0 : (extra.one ? 1 : 3);
  return {
    id, slug: id, name, category, subcategory: extra.sub || "", price, colors, sizes, desc: extra.desc || "", badge: extra.badge || "", discount: extra.discount || 0,
    images: colors.flatMap((c) => [{ url: `/img/products/${id}-${c}-1.jpg`, color: c }, { url: `/img/products/${id}-${c}-2.jpg`, color: c }]),
    image: `/img/products/${id}-${colors[0]}-1.jpg`, icon: "shirt", soldOut: !!extra.soldOut, active: true, sortOrder: n, createdAt: now - n * 3600e3,
    isSpotlight: false, appExclusive: false, source: "pos", tracked: true, stock,
  };
};
const PRODUCTS = [
  piece(1, "Washed Black Denim", "jeans", 35, ["black"], ["30", "32", "34"], { soldOut: true }), // sold out, first in the shop's order
  piece(2, "Contrast-Lined Black Bomber", "jackets", 60, ["black"], ["S", "M", "L"], { one: true, badge: "new", desc: "A black bomber jacket with a blue-grey lining." }),
  piece(3, "Light Blue Baggy Denim Jeans", "jeans", 35, ["blue"], ["30", "32", "34"], { sub: "baggy" }),
  piece(4, "Sorry No Fashion Today Oversized Sweatshirt", "sweatshirts", 30, ["blue", "brown"], ["S", "M", "L", "XL"]),
  piece(5, "Nike Zoom X", "shoes", 55, ["white"], ["41", "42", "43"]),
  piece(6, "New Balance 530", "shoes", 36, ["white", "gray"], ["41", "42"], { discount: 50 }),
  piece(7, "Leather-Look Harrington Jacket", "jackets", 70, ["brown", "black"], ["M", "L"]),
  piece(8, "Classic Blue Baggy Jeans", "jeans", 28, ["blue"], ["30", "32"], { sub: "baggy" }),
  piece(9, "Beige Straight Jeans", "jeans", 42, ["beige"], ["32", "34"]),
  piece(10, "Number Five Sweatshirt", "sweatshirts", 30, ["gray", "white"], ["S", "M"]),
  piece(11, "Quilted Puffer Jacket", "jackets", 85, ["black", "beige"], ["M", "L", "XL"]),
  piece(12, "Spezial", "shoes", 50, ["blue"], ["42", "43"], { discount: 40 }),
  ...Array.from({ length: 14 }, (_, i) => piece(13 + i, `Baggy Jeans No ${i + 1}`, "jeans", 30 + (i % 5) * 4, [["blue", "black", "gray"][i % 3]], ["30", "32", "34"])),
  // a piece in a section the shop has hidden since
  piece(40, "Plain White Tee", "tshirts", 15, ["white"], ["M", "L"]),
];
const CATALOG = {
  products: PRODUCTS,
  categories: CATS.map(([id, label], i) => ({ id, label, sort: i, active: 1, grid: 1, subs: id === "jeans" ? [{ id: "baggy", label: "Baggy" }] : [] })),
  settings: { announce: null, deliveryFee: 5, saidaFee: 3, freeOver: 0, exchangeDays: 3, hours: { days: Array(7).fill(["10:00", "21:00"]) }, welcome: null, shut: null, whish: false },
  appExclusiveCount: 0,
};
const svg = (u) => {
  const m = /-(black|white|blue|beige|gray|brown)-/.exec(u);
  const c = HUES[m ? m[1] : "gray"];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="600"><rect width="480" height="600" fill="#dcdad5"/><rect x="120" y="110" width="240" height="400" rx="40" fill="${c}"/></svg>`;
};

/* ---------- the built app, served like the bundled one ---------- */
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
const server = http.createServer((q, r) => {
  let f = path.join(DIST, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, ok));
const APP = `http://localhost:${server.address().port}`;

const exe = process.env.CHROME || (fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined);
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const problems = [];
const orders = [];

async function phone({ w = 412, h = 915, seed = {}, welcome = true, ordersDown = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-US", timezoneId: "Asia/Beirut" });
  await ctx.addInitScript(([seed, welcome]) => {
    try {
      sessionStorage.setItem("kanaan-app-preview", "1");
      localStorage.setItem("kanaan-staff", "1");
      if (!localStorage.getItem("smoke-seeded")) {
        localStorage.setItem("smoke-seeded", "1");
        if (welcome) localStorage.setItem("kanaan-welcome-seen", "1");
        for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
      }
    } catch { /* fine */ }
  }, [seed, welcome]);
  await ctx.route(`${SITE}/**`, async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (u.pathname === "/api/products") return json(CATALOG);
    if (u.pathname === "/api/orders" && req.method() === "POST") {
      if (ordersDown) return json({ error: "The shop's server is resting." }, 500);
      const body = JSON.parse(req.postData() || "{}");
      orders.push(body);
      return json({ orderNumber: "KS-TEST1", track: "tok123", total: 63, subtotal: 60, delivery: 3, phone: body.phone });
    }
    if (u.pathname === "/api/track") return json({ id: "KS-TEST1", name: "Test", stage: "new", at: { new: Date.now() }, shop: "96181445681", items: [{ productId: PRODUCTS[1].id, name: PRODUCTS[1].name, color: "Black", size: "M", qty: 1, price: 60, image: PRODUCTS[1].image }], subtotal: 60, delivery: 3, total: 63, pay: { method: "cod" } });
    if (u.pathname.startsWith("/img/") || u.pathname.startsWith("/cdn-cgi/")) return route.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(u.pathname) });
    if (u.pathname.startsWith("/api/")) return json({});
    return route.fulfill({ status: 404, body: "" });
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|not implemented|plugin|favicon/i.test(m.text())) problems.push(`console: ${m.text().slice(0, 200)}`); });
  return { ctx, page };
}
let n = 0;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(++n).padStart(2, "0")}-${name}.png` }); };
const open = async (page, p = "/") => { await page.goto(APP + p); await page.waitForSelector(".splash-root", { state: "detached", timeout: 8000 }).catch(() => {}); await page.waitForTimeout(350); await alive(page, p); };
const title = (page) => page.getByTestId("app-title").innerText();
// the app's own "Something went wrong" page counts as a failure wherever it shows
const alive = async (page, where) => assert.ok(!/Something went wrong/.test(await page.locator("body").innerText()), `the app crashed on ${where}`);
const noSideScroll = async (page, where) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, `sideways scroll on ${where}`);
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* ---------- 1. the first opening ---------- */
test("first opening: the shop's terms, no promise it can't keep, privacy one tap away", async () => {
  const { ctx, page } = await phone({ welcome: false });
  await open(page);
  const w = page.getByTestId("welcome");
  await w.waitFor();
  const text = await w.innerText();
  assert.match(text, /Delivery/); assert.match(text, /\$5/); assert.match(text, /cash at your door/); assert.match(text, /exchange within 3 days/);
  assert.doesNotMatch(text, /Exclusive/i, "the welcome sheet promised app exclusives");
  await shot(page, "welcome");
  await w.getByText("Privacy policy").tap();
  await page.waitForTimeout(500);
  assert.equal(await title(page), "Privacy policy");
  assert.equal(await page.getByTestId("welcome").count(), 0);
  await ctx.close();
});

/* ---------- 2. tabs, More, privacy, appearance ---------- */
test("tabs: Home, Shop, Saved, Bag, More; More holds privacy, appearance and the shop", async () => {
  const { ctx, page } = await phone();
  await open(page);
  const labels = await page.locator(".native-tab-bar button").allInnerTexts();
  assert.deepEqual(labels.map((t) => t.replace(/\d+/g, "").trim()), ["Home", "Shop", "Saved", "Bag", "More"]);
  await shot(page, "home");
  await noSideScroll(page, "home");
  await page.getByTestId("tab-more").tap();
  await page.getByTestId("more").waitFor();
  assert.equal(await title(page), "More");
  const more = await page.getByTestId("more").innerText();
  for (const word of ["Your orders", "WhatsApp", "Instagram", "Find us", "Appearance", "Privacy policy"]) assert.ok(more.includes(word), `More is missing "${word}"`);
  await shot(page, "more");
  await page.getByTestId("more-theme").getByText("Dark").tap();
  assert.equal(await page.locator("[data-theme]").first().getAttribute("data-theme"), "dark");
  await shot(page, "more-dark");
  await page.getByTestId("more-theme").getByText("Light").tap();
  await page.getByTestId("more-privacy").tap();
  await page.waitForTimeout(400);
  assert.match(await page.locator("main").innerText(), /Privacy Policy/i);
  // My Kanaan is the website's: in the app that address shows More, never a broken sign-in
  await open(page, "/account");
  await page.getByTestId("more").waitFor();
  assert.doesNotMatch(await page.locator("main").innerText(), /undefined/);
  await ctx.close();
});

/* ---------- 3. the shop page ---------- */
test("shop: pieces on the first screen, sold out last, sort & filter in a sheet, names for hidden sections", async () => {
  const { ctx, page } = await phone();
  await open(page, "/shop");
  await page.getByTestId("catalog-tools").waitFor();
  const firstCardTop = await page.locator("[data-card-photo]").first().evaluate((el) => el.getBoundingClientRect().top);
  assert.ok(firstCardTop < 915 * 0.45, `the first piece starts at ${Math.round(firstCardTop)}px: the tools take too much of the screen`);
  const tabs = await page.locator(".ac-tab").allInnerTexts();
  assert.ok(!tabs.includes("Underwear"), "an empty section is offered");
  assert.ok(tabs.includes("Sale"));
  assert.match(await page.getByTestId("catalog-count").innerText(), /26 pieces · 1 sold out/);
  await shot(page, "shop");
  // the shop's order: the sold-out piece is first in it, and must show last
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  const names = await page.locator("main [data-card-photo]").evaluateAll((els) => els.map((el) => el.closest("button,a")?.innerText.split("\n").find((t) => t.length > 3) || ""));
  assert.ok(names.length >= 26, `only ${names.length} pieces arrived on scrolling`);
  assert.ok(!/Washed Black Denim/.test(names[0]), "a sold-out piece comes first");
  await page.evaluate(() => window.scrollTo(0, 0));
  // sort & filter
  await page.getByTestId("catalog-filter").tap();
  const sheet = page.getByTestId("filter-sheet");
  await sheet.waitFor();
  await shot(page, "filter-sheet");
  await sheet.getByTestId("sort-low").tap();
  await sheet.locator('[data-color="black"]').tap();
  const done = await sheet.getByTestId("filter-done").innerText();
  assert.match(done, /Show \d+ pieces?/);
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });
  assert.match(await page.getByTestId("catalog-on").innerText(), /Black/);
  assert.match(page.url(), /color=black/); assert.match(page.url(), /sort=low/);
  await shot(page, "shop-filtered");
  // a section: its sizes are in the sheet
  await page.locator('.ac-tab[data-cat="jeans"]').tap();
  await page.waitForTimeout(400);
  assert.equal(await title(page), "Jeans");
  assert.ok(await page.locator(".ac-sub").count() >= 2, "the fits of Jeans are missing");
  await page.getByTestId("catalog-filter").tap();
  assert.ok(await page.getByTestId("filter-sheet").locator(".cat-size").count() >= 2);
  await page.keyboard.press("Escape");
  // a piece in a hidden section still has a name on its page
  await open(page, "/product/plain-white-tee");
  assert.equal(await title(page), "T-Shirts");
  await noSideScroll(page, "product");
  await ctx.close();
});

/* ---------- 4. search ---------- */
test("search: a typo, Arabic, a price, and somewhere to go when nothing matches", async () => {
  const { ctx, page } = await phone();
  await open(page, "/shop");
  await page.getByTestId("shop-search").tap();
  const input = page.getByTestId("search-input");
  const hits = async (q) => { await input.fill(q); await page.waitForTimeout(200); return page.getByTestId("search-hit").allInnerTexts(); };
  assert.ok((await hits("jaket")).some((t) => /Bomber|Jacket/.test(t)), "a typo finds nothing");
  assert.ok((await hits("جاكيت")).some((t) => /Bomber|Jacket/.test(t)), "Arabic finds nothing");
  const cheap = await hits("under 30");
  assert.ok(cheap.length > 0 && cheap.every((t) => Number(/\$(\d+)/.exec(t)[1]) <= 30), "a price isn't read as a price");
  await shot(page, "search-hits");
  // "Search" on the keyboard keeps the list
  await input.fill("jeans"); await input.press("Enter"); await page.waitForTimeout(300);
  assert.ok(await page.getByTestId("search-hit").count() > 3, "Enter left the list");
  assert.match(page.url(), /\/shop/);
  assert.equal((await hits("zzzqqq")).length, 0);
  assert.ok(await page.getByTestId("search-ask").isVisible());
  await shot(page, "search-none");
  // what was searched comes back next time
  await input.fill(""); await page.keyboard.press("Escape");
  await page.getByTestId("app-search").tap();
  assert.match(await page.getByTestId("search-recent").innerText(), /jeans/);
  await ctx.close();
});

/* ---------- 5. a piece, the bag, a hurried second tap ---------- */
test("a piece: no tabs under its bar, a hurried double tap on Add opens nothing else, the last one says so", async () => {
  const { ctx, page } = await phone();
  await open(page, "/product/contrast-lined-black-bomber");
  assert.equal(await title(page), "Jackets");
  assert.equal(await page.locator(".native-tab-bar").count(), 0, "the tab bar sits under the piece's bar");
  assert.ok(await page.getByTestId("app-bag").isVisible());
  assert.equal(await page.locator("h1").count(), 1, "the name is a heading more than once");
  await shot(page, "product");
  await page.locator(".pick-open").tap();
  await page.locator(".pick-size").nth(1).tap();
  await shot(page, "size-sheet");
  const add = page.locator(".pick-cta");
  const box = await add.boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(260);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); // the hurried second tap
  await page.waitForTimeout(700);
  assert.equal(await page.getByTestId("search").count(), 0, "the second tap opened the search");
  assert.match(page.url(), /\/product\//, "the second tap went somewhere else");
  const bag = page.getByTestId("cart-drawer");
  assert.equal(await bag.getAttribute("aria-hidden"), "false");
  assert.match(await bag.innerText(), /Your bag/);
  // only one of it: one more says why not
  await bag.getByLabel("One more").tap({ force: true });
  assert.match(await page.getByTestId("cart-max").innerText(), /last one/);
  await shot(page, "bag");
  // the phone's back button closes what is open (Esc here), not the page
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  assert.match(page.url(), /\/product\//);
  await ctx.close();
});

/* ---------- 6. checkout, the order's page, More ---------- */
test("checkout: the area in a sheet with its fee, the order followed afterwards from More", async () => {
  const bagLine = [{ key: "contrast-lined-black-bomber-M-black", productId: "contrast-lined-black-bomber", name: "Contrast-Lined Black Bomber", price: 60, size: "M", colorKey: "black", color: "Black", qty: 1 }];
  const { ctx, page } = await phone({ seed: { "kanaan-cart": bagLine } });
  await open(page, "/checkout");
  assert.equal(await title(page), "Checkout");
  assert.equal(await page.locator(".native-tab-bar").count(), 0);
  await page.locator("#co-name").fill("Review Run");
  await page.locator("#co-phone").fill("03 123 456");
  await page.getByTestId("co-area").tap();
  const areas = page.getByTestId("area-sheet");
  await areas.waitFor();
  assert.match(await areas.locator('[data-area]').first().innerText(), /Saida[\s\S]*\$3/);
  await shot(page, "area-sheet");
  await areas.locator('[data-area]').first().tap();
  await areas.waitFor({ state: "detached" });
  assert.match(await page.getByTestId("co-area").innerText(), /Saida/);
  await page.locator("#co-address").fill("Near the sea castle");
  await shot(page, "checkout");
  await page.getByRole("button", { name: /Place order/ }).tap();
  await page.getByTestId("thanks-track").waitFor({ timeout: 8000 });
  assert.equal(orders.length, 1);
  assert.equal(await title(page), "Order placed");
  await shot(page, "thanks");
  await page.getByTestId("thanks-track").tap();
  await page.getByTestId("track").waitFor();
  assert.equal(await title(page), "Order #KS-TEST1");
  assert.doesNotMatch(await page.getByTestId("track").innerText(), /My Kanaan/);
  await shot(page, "order");
  await page.getByTestId("tab-more").tap();
  assert.match(await page.getByTestId("more-order").first().innerText(), /KS-TEST1/);
  await shot(page, "more-orders");
  await ctx.close();
});

/* ---------- 7. small and sideways ---------- */
test("a 320px phone and a phone held sideways stay usable", async () => {
  const small = await phone({ w: 320, h: 640 });
  await open(small.page);
  await noSideScroll(small.page, "home at 320");
  await shot(small.page, "home-320");
  await open(small.page, "/shop/jeans");
  await noSideScroll(small.page, "shop at 320");
  await open(small.page, "/more");
  await noSideScroll(small.page, "more at 320");
  await small.ctx.close();
  const side = await phone({ w: 915, h: 412 });
  await open(side.page, "/shop");
  const bar = await side.page.locator(".native-tab-bar").boundingBox();
  assert.ok(bar.width <= 480, `the tab bar is ${Math.round(bar.width)}px wide sideways`);
  await shot(side.page, "shop-sideways");
  await side.ctx.close();
});

let failed = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok    ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split("\n").join("\n      ")}`); }
}
if (problems.length) { failed++; console.log(`FAIL  no errors in the page\n      ${[...new Set(problems)].join("\n      ")}`); }
await browser.close();
server.close();
console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);

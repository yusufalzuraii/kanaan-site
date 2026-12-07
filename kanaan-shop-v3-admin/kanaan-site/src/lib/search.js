/* The shop's search (since 7 Dec 2026, after the app review: "jaket" found nothing, "جاكيت" found nothing, and
   "under 30" was read as two words).

   - every word must be found somewhere on the piece (name, section, colour, fit, size, description), in any order
   - a slip of the finger still finds it: one letter off for short words, two for long ones
   - Arabic words for what the shop sells are read as their English ones (the site itself stays in English)
   - a price is read as a price: "under 30", "< 30", "$30", "30-45", "تحت 30"
   - "sale" shows what is on offer; "new" also finds the pieces marked New

   searchProducts(products, text, ctx) → the pieces, best first.
   ctx = { catLabel(id), colorLabel(key), price(p), onSale(p), inStock(p) } */

const AR_FOLD = (s) => String(s)
  .replace(/[ً-ْـ]/g, "")
  .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
  .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

const AR_WORDS = {
  "جاكيت": "jacket", "جاكيتات": "jacket", "جاكت": "jacket", "جاكيته": "jacket", "جكيت": "jacket", "معطف": "coat", "كبوت": "coat",
  "بنطلون": "pants", "بنطال": "pants", "بناطيل": "pants", "بنطلونات": "pants", "جينز": "jeans", "جنز": "jeans",
  "كنزه": "sweatshirt", "كنزات": "sweatshirt", "سويت": "sweatshirt", "سويتشيرت": "sweatshirt", "سويتر": "sweater",
  "هودي": "hoodie", "هوديز": "hoodie", "صوف": "knit", "بلوفر": "knit", "تريكو": "knit",
  "قميص": "shirt", "قمصان": "shirt", "تيشرت": "t-shirt", "تيشيرت": "t-shirt", "تشيرت": "t-shirt", "بلوزه": "t-shirt",
  "حذاء": "shoes", "احذيه": "shoes", "سبادري": "shoes", "سبدرين": "shoes", "بوط": "shoes", "كندره": "shoes", "صباط": "shoes", "سنيكرز": "shoes",
  "شحاطه": "slippers", "شبشب": "slippers", "صندل": "slippers", "طقم": "set", "اطقم": "set", "شورت": "shorts",
  "بوكسر": "underwear", "داخلي": "underwear", "اكسسوار": "accessories", "اكسسوارات": "accessories", "كاب": "cap", "طاقيه": "cap", "حزام": "belt",
  "اسود": "black", "ابيض": "white", "ازرق": "blue", "كحلي": "navy", "رمادي": "gray", "رصاصي": "gray", "بيج": "beige",
  "بني": "brown", "اخضر": "green", "زيتي": "olive", "احمر": "red", "خمري": "burgundy", "نبيذي": "burgundy", "اصفر": "yellow", "كريم": "cream",
  "واسع": "baggy", "باغي": "baggy", "عريض": "baggy", "ضيق": "slim", "سليم": "slim",
  "عرض": "sale", "عروض": "sale", "تنزيلات": "sale", "خصم": "sale", "خصومات": "sale", "جديد": "new",
  "جلد": "leather", "قطن": "cotton",
};
const UNDER = /^(under|below|less|<|max|تحت|اقل|ارخص)$/;
const OVER = /^(over|above|more|>|min|فوق|اكثر|اكتر)$/;
const FILLER = /^(than|من|ال|for|a|the|\$|usd|دولار|men|mens|رجالي)$/;

/* optimal string alignment distance, stopped early past `max` */
function near(a, b, max) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return false;
  let prev2 = null, prev = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return false;
    prev2 = prev; prev = cur;
  }
  return prev[lb] <= max;
}

export function readQuery(text) {
  const raw = AR_FOLD(String(text || "").toLowerCase()).replace(/[,،؛;]+/g, " ").trim();
  const q = { words: [], min: 0, max: Infinity, sale: false, text: raw };
  if (!raw) return q;
  let rest = raw;
  // "30-45", "$30 - $45"
  rest = rest.replace(/\$?\s*(\d{1,4})\s*(?:-|–|to|الى|ل)\s*\$?\s*(\d{1,4})\s*\$?/, (_, a, b) => { q.min = Math.min(+a, +b); q.max = Math.max(+a, +b) + 0.5; return " "; });
  const parts = rest.split(/\s+/).filter(Boolean);
  let mode = "";
  for (let p of parts) {
    if (p.startsWith("ال") && p.length > 4 && AR_WORDS[p.slice(2)]) p = p.slice(2);
    if (UNDER.test(p)) { mode = "under"; continue; }
    if (OVER.test(p)) { mode = "over"; continue; }
    const m = /^([<>])?\$?(\d{1,4})\$?$/.exec(p);
    if (m && (mode || m[1] || /\$/.test(p))) {
      const n = +m[2];
      const how = m[1] === "<" ? "under" : m[1] === ">" ? "over" : mode;
      if (how === "under") q.max = n + 0.5;
      else if (how === "over") q.min = n;
      else { q.min = Math.max(0, n - 2); q.max = n + 2.5; } // "$30": about that price
      mode = "";
      continue;
    }
    if (FILLER.test(p)) continue;
    mode = "";
    const w = AR_WORDS[p] || p;
    if (w === "sale") { q.sale = true; continue; }
    q.words.push(w);
  }
  return q;
}

const forms = (w) => (w.length > 3 && w.endsWith("s") ? [w, w.slice(0, -1)] : [w]);
const tokens = (t) => String(t || "").toLowerCase().split(/[^a-z0-9؀-ۿ]+/).filter(Boolean);

function scoreWord(w, f) {
  const fs = forms(w);
  const hit = (t) => fs.some((x) => t.includes(x));
  if (hit(f.name)) return 20;
  if (hit(f.category)) return 14;
  if (f.colors.some(hit)) return 12;
  if (hit(f.sub)) return 10;
  if (f.sizes.includes(w)) return 10;
  if (w === "new" && f.badge === "new") return 8;
  if (hit(f.desc)) return 4;
  // a slip of the finger: one letter for words of 4–5, two from 6 up (never for numbers or short words)
  if (w.length >= 4 && !/^\d+$/.test(w)) {
    const max = w.length >= 7 ? 2 : 1;
    const close = (list) => list.some((t) => t.length >= 3 && near(w, t, max));
    if (close(f.nameT)) return 11;
    if (close(f.catT)) return 9;
    if (close(f.colorT)) return 7;
    if (close(f.subT)) return 6;
  }
  return 0;
}

const memo = new WeakMap();
function fieldsOf(p, ctx) {
  let f = memo.get(p);
  if (f) return f;
  const name = String(p.name || "").toLowerCase();
  const category = String(ctx.catLabel(p.category) || p.category || "").toLowerCase();
  const colors = (p.colors || []).map((k) => String(ctx.colorLabel(k) || k).toLowerCase());
  const sub = String(p.subcategory || "").toLowerCase().replace(/-/g, " ");
  f = {
    name, category, colors, sub,
    desc: String(p.desc || "").toLowerCase(),
    badge: String(p.badge || "").toLowerCase(),
    sizes: (p.sizes || []).map((z) => String(z).toLowerCase()),
    nameT: tokens(name), catT: tokens(category).flatMap(forms), colorT: colors.flatMap(tokens), subT: tokens(sub),
  };
  memo.set(p, f);
  return f;
}

export function searchProducts(products, text, ctx, limit = 24) {
  const q = readQuery(text);
  const priced = q.min > 0 || q.max < Infinity;
  if (!q.words.length && !priced && !q.sale) return [];
  const phrase = q.words.join(" ");
  const out = [];
  for (const p of products) {
    const price = ctx.price(p);
    if (price < q.min || price >= q.max) continue;
    if (q.sale && !ctx.onSale(p)) continue;
    const f = fieldsOf(p, ctx);
    let score = 1;
    let miss = false;
    for (const w of q.words) {
      const sc = scoreWord(w, f);
      if (!sc) { miss = true; break; }
      score += sc;
    }
    if (miss) continue;
    if (phrase) {
      if (f.name === phrase) score += 60;
      else if (f.name.startsWith(phrase)) score += 40;
      else if (f.name.includes(phrase)) score += 25;
    }
    if (ctx.inStock(p)) score += 3; // what can be bought comes first among equals
    out.push({ p, score, price });
  }
  // a search by price alone reads cheapest first
  out.sort((a, b) => b.score - a.score || (priced && !q.words.length ? a.price - b.price : 0));
  return out.slice(0, limit).map((x) => x.p);
}

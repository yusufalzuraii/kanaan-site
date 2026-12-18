/* ============================================================
   COMPLETE THE LOOK — what to wear a piece with
   ------------------------------------------------------------
   A tee goes with jeans and shoes, jeans with a shirt and shoes, a
   jacket over both. Every piece gets a family from its category (the
   owner's categories in Kanaan POS, matched by their words) or, when
   the category says nothing (an "Old Money" edit), from its name.
   For each family that completes it, the best piece still in stock:
   one that shares a colour or is a colour that goes with anything,
   then the shop's own order. Same answer every time — nothing random.
   ============================================================ */

const FAMILIES = [
  ["outer", /jacket|coat|puffer|parka|bomber|blazer|gilet|overshirt|cardigan|جاك|معطف/i],
  ["feet", /shoe|sneaker|boot|loafer|slipper|sandal|صباب|حذ/i],
  ["bottom", /jean|pant|trouser|chino|cargo|jogger|\bshorts\b|denim|بنطل|بناطل|شورت/i],
  ["set", /\bsets?\b|tracksuit|co-?ord/i],
  ["extra", /accessor|belt|\bcap\b|\bhat\b|\bbag\b|wallet|sock|watch|scarf|underwear|boxer|sunglass/i],
  ["top", /shirt|\btee\b|polo|knit|sweater|pullover|jumper|hood|sweat|tank|\btop\b|كنز|قميص|تيشيرت|هود/i],
];

const GOES_WITH = {
  top: ["bottom", "feet", "outer"],
  outer: ["top", "bottom", "feet"],
  bottom: ["top", "feet", "outer"],
  feet: ["bottom", "top", "outer"],
  set: ["feet", "extra", "outer"],
  extra: ["top", "bottom", "feet"],
};

// colours that sit with anything
const NEUTRAL = /black|white|grey|gray|charcoal|navy|beige|cream|ecru|stone|sand|khaki|denim|indigo|camel|taupe|off-?white/i;

function familyOf(product, categoryLabel) {
  const cat = `${product.category || ""} ${categoryLabel || ""}`;
  for (const [f, re] of FAMILIES) if (re.test(cat)) return f;
  const name = String(product.name || "");
  for (const [f, re] of FAMILIES) if (re.test(name)) return f;
  return null;
}

/* product: the piece being looked at; products: the shop, in its own order;
   labelOf(categoryId) → the category's name; inStock(p) → true when it can be bought. */
export function completeTheLook(product, products, labelOf, inStock, max = 3) {
  const fam = familyOf(product, labelOf(product.category));
  if (!fam) return [];
  const wanted = GOES_WITH[fam] || [];
  const mine = new Set((product.colors || []).map((c) => String(c).toLowerCase()));
  const byFamily = {};
  products.forEach((p, i) => {
    if (p.id === product.id || !inStock(p)) return;
    const f = familyOf(p, labelOf(p.category));
    if (!f || f === fam || !wanted.includes(f)) return;
    const colors = (p.colors || []).map((c) => String(c).toLowerCase());
    const shared = colors.some((c) => mine.has(c));
    const neutral = colors.some((c) => NEUTRAL.test(c));
    const sameEdit = p.category === product.category ? 1 : 0; // e.g. two Old Money pieces
    const score = sameEdit * 4 + (shared ? 3 : 0) + (neutral ? 2 : 0) - i / 1000;
    (byFamily[f] = byFamily[f] || []).push({ p, score });
  });
  for (const f of Object.keys(byFamily)) byFamily[f].sort((a, b) => b.score - a.score);
  // one from each family that completes it, then the next best of each
  const out = [];
  for (let round = 0; out.length < max && round < 3; round++) {
    for (const f of wanted) {
      const pick = byFamily[f] && byFamily[f][round];
      if (pick && out.length < max) out.push(pick.p);
    }
  }
  return out;
}

/* The outfit, slot by slot (since 18 Dec 2026): for each family that completes the piece — a top, shoes, a layer —
   the pieces that go with it, best first, so the page can show one and let the shopper swap it for the next.
   What makes a piece a better match:
     - its colour: one the piece itself comes in, or a colour that sits with anything; a strong colour next to
       another strong colour loses;
     - its cut: loose with loose (baggy jeans, an oversized top), neat with neat;
     - its price: near this piece's own (a $20 tee isn't sent to an $80 coat first);
     - the shopper's own size still being left in it (fitsMe);
     - then the shop's own order. Same answer every time — nothing random. */
const LOOSE = /baggy|oversized|wide|relaxed|loose|boxy|boyfriend|parachute|cargo/i;
const NEAT = /slim|skinny|fitted|tailored|tapered|straight/i;
const cutOf = (p) => { const t = `${p.name || ""} ${p.subcategory || ""}`; return LOOSE.test(t) ? 1 : NEAT.test(t) ? -1 : 0; };
const priceOf = (p) => { const n = Number(p.price) || 0; const d = Number(p.discount) || 0; return d > 0 ? n * (1 - d / 100) : n; };
export const LOOK_ROLE = { top: "Top", bottom: "Bottoms", feet: "Shoes", outer: "Layer", set: "Set", extra: "Extra" };

export function lookSlots(product, products, labelOf, inStock, fitsMe = () => false, { slots = 3, each = 6 } = {}) {
  const fam = familyOf(product, labelOf(product.category));
  if (!fam) return [];
  const wanted = GOES_WITH[fam] || [];
  const mine = new Set((product.colors || []).map((c) => String(c).toLowerCase()));
  const calm = [...mine].some((c) => NEUTRAL.test(c)) || mine.size === 0;
  const cut = cutOf(product);
  const price = priceOf(product) || 1;
  const by = {};
  products.forEach((p, i) => {
    if (p.id === product.id || !inStock(p)) return;
    const f = familyOf(p, labelOf(p.category));
    if (!f || f === fam || !wanted.includes(f)) return;
    const colors = (p.colors || []).map((c) => String(c).toLowerCase());
    const shared = colors.some((c) => mine.has(c));
    const neutral = colors.some((c) => NEUTRAL.test(c));
    const c2 = cutOf(p);
    const ratio = priceOf(p) / price;
    let score = 0;
    score += shared ? 3 : 0;
    score += neutral ? 2.5 : calm ? 1 : -2; // strong next to strong
    score += cut && c2 ? (cut === c2 ? 1.5 : -1) : 0;
    score += ratio > 0.45 && ratio < 2.2 ? 1 : ratio > 3.5 ? -1.5 : 0;
    score += fitsMe(p) ? 1.5 : 0;
    score += (Array.isArray(p.images) && p.images.length ? 0.5 : -3);
    score -= i / 1000;
    (by[f] = by[f] || []).push({ p, score });
  });
  return wanted
    .filter((f) => by[f] && by[f].length)
    .slice(0, slots)
    .map((f) => ({ family: f, role: LOOK_ROLE[f] || "", picks: by[f].sort((a, b) => b.score - a.score).slice(0, each).map((x) => x.p) }));
}

/* More of the same kind, nearest first: the same cut (subcategory), then a price close to this one, pieces that can
   be bought before sold-out ones, then the shop's order. */
export function moreLikeThis(product, products, inStock, skip = new Set(), max = 10) {
  const price = priceOf(product) || 1;
  return products
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.category === product.category && p.id !== product.id && !skip.has(p.id))
    .map(({ p, i }) => ({ p, s: (inStock(p) ? 4 : 0) + (p.subcategory && p.subcategory === product.subcategory ? 2 : 0) + Math.max(0, 1.5 - Math.abs(priceOf(p) - price) / price * 3) - i / 1000 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, max)
    .map((x) => x.p);
}

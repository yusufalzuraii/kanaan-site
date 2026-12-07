import { searchProducts, readQuery } from "../src/lib/search.js";
import assert from "node:assert";
const cats = { jackets: "Jackets", jeans: "Jeans", shoes: "Shoes", sweatshirts: "Sweatshirts", pants: "Pants", knitwear: "Knitwear" };
const P = [
  { id: 1, name: "Contrast-Lined Black Bomber", category: "jackets", subcategory: "bomber-jackets", colors: ["black"], sizes: ["S", "M"], price: 60, desc: "A black bomber jacket", ok: true },
  { id: 2, name: "Light Blue Baggy Denim Jeans", category: "jeans", subcategory: "baggy", colors: ["blue"], sizes: ["30", "32"], price: 35, ok: true },
  { id: 3, name: "Nike Zoom X", category: "shoes", colors: ["white"], sizes: ["41", "42"], price: 55, ok: true },
  { id: 4, name: "Sorry No Fashion Today Oversized Sweatshirt", category: "sweatshirts", colors: ["babyblue", "brown"], sizes: ["S", "L"], price: 30, badge: "New", ok: true },
  { id: 5, name: "New Balance 530", category: "shoes", colors: ["white"], sizes: ["42"], price: 18, discount: 50, ok: false },
  { id: 6, name: "Zm25-648", category: "pants", colors: ["beige"], sizes: ["32"], price: 28, ok: true },
];
const ctx = { catLabel: (id) => cats[id], colorLabel: (k) => ({ babyblue: "Baby blue" }[k] || k), price: (p) => p.price, onSale: (p) => p.discount > 0, inStock: (p) => p.ok };
const ids = (t) => searchProducts(P, t, ctx).map((p) => p.id);
assert.deepEqual(ids("bomber"), [1]);
assert.deepEqual(ids("jaket"), [1], "typo");
assert.deepEqual(ids("jakcet"), [1], "swapped letters");
assert.deepEqual(ids("جاكيت"), [1], "arabic");
assert.deepEqual(ids("الجاكيت"), [1], "arabic with al-");
assert.deepEqual(ids("جينز ازرق"), [2]);
assert.deepEqual(ids("حذاء أبيض"), [3, 5], "in stock first");
assert.deepEqual(ids("shoes 42"), [3, 5]);
assert.deepEqual(ids("under 30"), [6, 4, 5], "price alone: in stock first, then cheapest");
assert.deepEqual(ids("shoes under 30"), [5]);
assert.deepEqual(ids("تحت ٣٠"), [6, 4, 5], "arabic digits");
assert.deepEqual(ids("30-40"), [4, 2]);
assert.deepEqual(ids("sale"), [5]);
assert.deepEqual(ids("new balance"), [5], "'new' inside a name stays a word");
assert.deepEqual(ids("sweatshrt"), [4]);
assert.deepEqual(ids("baby blue"), [4]);
assert.deepEqual(ids("blak bomber"), [1]);
assert.deepEqual(ids("xyzzy"), []);
assert.deepEqual(ids("530"), [5]);
assert.deepEqual(ids(""), []);
assert.equal(readQuery("$30").max, 32.5);
console.log("search ok");

/* The header's logo, alive (since 18 Dec 2026, the owner's wish: "the logo comes apart and something creative is
   made of it — the cart pulling, the tree, the letters one by one, the snow").

   The six letters are the logo's own picture, each shown through its own window, so each can move by itself.
   One loop, with a long rest in the middle so the name is there most of the time:
     the word at rest → the cart backs in, hooks on and tows the letters away, one after the other →
     (10 Dec → 2 Jan) the three A's drop in on top of each other as a tree, the K's dot lands on it as its star →
     the tree opens back into the word: the A's slide home, K and the N's fall in like flakes and bounce →
     snow settles on the letters, the lights come on → rest.
   The rest of the year: the cart tows the word away and the letters fall back in, one by one.
   A page opens on the tree being built (or the letters falling in), so the first thing seen is the show.
   Reduced motion, or a browser without the Web Animations API: the plain logo (with its snow in season), still. */
import { useEffect, useRef, useState } from "react";
import SNOW from "../assets/logo-snow.webp";

const PAD = 16;                       // sky above the letters, in the logo's own units (640 × 100)
const FLOOR = 100 + PAD;
const L = { k: [0, 88], a1: [98, 108], n1: [216, 88], a2: [314, 109], a3: [433, 109], n2: [552, 88] };
const DOT = { x: 64, y: 11.1 + PAD, r: 9.6 };
const PEAKS = [[11, 1], [64.7, 2.6], [152, 1], [227.3, 1], [292.7, 1], [368.3, 1], [487, 1], [562.7, 1], [627.7, 1]];
const HUES = ["#FF4522", "#FFB01F", "#12B3A0", "var(--ls-pale)"];
const SPANS = PEAKS.slice(0, -1).map(([x0, y0], i) => {
  const [x1, y1] = PEAKS[i + 1];
  const sag = Math.min(15, (x1 - x0) * 0.16);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + sag * 2;
  const at = (t) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
  const ts = x1 - x0 > 100 ? [0.3, 0.7] : x1 - x0 > 58 ? [0.5] : [];
  return { d: "M" + x0 + " " + (y0 + PAD) + " Q" + cx + " " + (cy + PAD) + " " + x1 + " " + (y1 + PAD), bulbs: ts.map(at) };
});
const BULBS = SPANS.flatMap((s) => s.bulbs);
const FLAKES = [[40, 5.2, 0], [118, 4.2, 2.1], [203, 5.6, 4.4], [262, 4, 1.2], [334, 5, 3.3], [421, 4.4, 5.6], [455, 5.8, 0.7], [528, 4.2, 2.9], [596, 5.2, 4.9]];

export function festiveNow(date = new Date()) {
  let m = 0, d = 0;
  try {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", month: "numeric", day: "numeric" }).formatToParts(date);
    m = Number(p.find((x) => x.type === "month").value); d = Number(p.find((x) => x.type === "day").value);
  } catch { m = date.getMonth() + 1; d = date.getDate(); }
  if (m === 12 && d >= 31) return "nye";
  if (m === 1 && d <= 2) return "nye";
  if (m === 12 && d >= 10) return "xmas";
  return null;
}

/* ---- the loop, as tracks: where a thing is at each moment (seconds) ---- */
const LOOP = 30;
const IN = "cubic-bezier(0.55, 0, 0.9, 0.6)";      // gathering speed: pulled away, falling
const OUT = "cubic-bezier(0.16, 1, 0.3, 1)";       // arriving
const SOFT = "ease-in-out";
const tf = (s) => "translate(" + s.x + "px, " + s.y + "px) rotate(" + s.r + "deg) scale(" + s.s * (s.w || 1) + ", " + s.s + ")";
function track(home = {}) {
  const base = { x: 0, y: 0, r: 0, s: 1, w: 1, o: 1, ...home };
  const fr = [{ t: 0, ...base }];
  const api = {
    hold(t) { fr.push({ ...fr[fr.length - 1], t, e: undefined }); return api; },
    to(t, part, ease) { fr[fr.length - 1].e = ease; fr.push({ ...fr[fr.length - 1], ...part, t, e: undefined }); return api; },
    drop(t0, part) {  // falls from above and bounces where it lands
      api.to(t0 - 0.01, { ...part, y: (part.y || 0) - 175, o: 0 }).to(t0, { o: 1 });
      return api.to(t0 + 0.5, { y: part.y || 0 }, IN).to(t0 + 0.62, { y: (part.y || 0) - 9 * (part.s || 1) }, OUT).to(t0 + 0.76, { y: part.y || 0 }, IN);
    },
    frames(extra) {
      api.hold(LOOP); fr[fr.length - 1] = { ...base, t: LOOP };
      return fr.map((f) => ({ offset: Math.min(1, f.t / LOOP), transform: tf(f), opacity: f.o, easing: f.e || "linear", ...(extra ? extra(f) : null) }));
    },
  };
  return api;
}
// where a piece must go so its middle is at cx and its foot at `foot`, at scale s (it turns and grows from its foot)
const spot = (key, cx, foot, s) => ({ x: cx - (L[key][0] + L[key][1] / 2), y: foot - FLOOR, s });
// the tree stands a little taller than the word: the header has that much air above the logo
// three tiers, each clearly narrower than the one under it and sitting well down over it, so it reads as a fir and not as a letter
// a fir's outline: the lowest boughs spread wide and flat, the top is narrow and steep, and a trunk shows underneath
const TIERS = [["a2", 112, 0.62, 1.75], ["a1", 78, 0.58, 1.36], ["a3", 44, 0.55, 1]];   // which A, where its feet stand, how tall, how spread
const TREE = Object.fromEntries(TIERS.map(([key, foot, sc, w]) => [key, { ...spot(key, 320, foot, sc), w }]));
const STAR = { x: 320 - DOT.x, y: -19 - DOT.y, s: 1.25 };
// a bauble hanging from the end of every branch
const BAUBLES = TIERS.flatMap(([key, foot, sc, w], i) => { const dx = (L[key][1] / 2 - 9) * sc * w; return [[320 - dx, foot + 3, i * 2], [320 + dx, foot + 3, i * 2 + 1]]; });
const BAUBLE_HUES = ["#FFB01F", "#12B3A0", "#3D7BFF", "#FFB01F", "#12B3A0", "#FF4522"];

function buildTracks(season, dir) {   // dir: +1 the cart works on the right of the word, -1 on its left
  const rest = season ? 16 : 20;
  const tow0 = rest + 1.25;                                   // the cart starts to pull
  const order = dir > 0 ? ["n2", "a3", "a2", "n1", "a1", "k"] : ["k", "a1", "n1", "a2", "a3", "n2"];   // nearest the cart first
  const gone = (tr, key) => { const t = tow0 + order.indexOf(key) * 0.12; return tr.hold(t).to(t + 1.5, { x: 860 * dir, r: 3 * dir }, IN).to(t + 1.51, { o: 0 }); };
  const T = {};
  if (season) {
    const tree0 = rest + 3.4, open0 = rest + 8;
    const tier = (key, t0, home0) => gone(track(), key).drop(t0, TREE[key]).hold(home0).to(home0 + 0.9, { x: 0, y: 0, s: 1, w: 1 }, OUT);
    T.a2 = tier("a2", tree0, open0); T.a1 = tier("a1", tree0 + 0.35, open0 + 0.08); T.a3 = tier("a3", tree0 + 0.7, open0 + 0.16);
    const fall = (key, t0) => gone(track(), key).drop(t0, { x: 0, y: 0, r: 0, s: 1 });
    T.k = fall("k", open0 + 0.5); T.n1 = fall("n1", open0 + 0.75); T.n2 = fall("n2", open0 + 1.0);
    T.dot = gone(track(), "k").to(tree0 + 1.14, { ...STAR, y: STAR.y - 90, s: 0.4, r: -200, o: 0 }).to(tree0 + 1.15, { o: 1 })
      .to(tree0 + 1.7, { ...STAR, s: 1.75, r: 0 }, OUT).to(tree0 + 1.95, { s: STAR.s }, SOFT)
      .to(tree0 + 3.0, { s: STAR.s * 1.18 }, SOFT).to(tree0 + 4.0, { s: STAR.s }, SOFT)
      .hold(open0).to(open0 + 0.95, { x: 0, y: 0, s: 1, r: 360 }, OUT);
    T.snow = { t0: rest, t1: open0 + 1.6 };
    T.deco = { t0: tree0 + 1.0, t1: open0 };
  } else {
    const in0 = rest + 3.6;
    ["k", "a1", "n1", "a2", "a3", "n2"].forEach((key, i) => { T[key] = gone(track(), key).drop(in0 + i * 0.22, { x: 0, y: 0, r: 0, s: 1 }); });
    T.dot = gone(track(), "k").drop(in0 + 0.1, { x: 0, y: 0, r: 0, s: 1 });
  }
  T.cart = track({ x: 190 * dir, o: 0 }).hold(rest + 0.2).to(rest + 0.21, { o: 1 }).to(rest + 0.9, { x: 0 }, OUT).to(rest + 1.02, { x: -7 * dir }, SOFT).hold(tow0).to(tow0 + 1.5, { x: 900 * dir }, IN).to(tow0 + 1.51, { o: 0 });
  return { T, start: season ? rest + 3.1 : rest + 3.4 };
}

export default function LogoShow({ src, season = null, children }) {
  const box = useRef(null), stage = useRef(null);
  const [k, setK] = useState(0);
  const [live, setLive] = useState(false);
  // a phone's header has the logo in the middle with air on its left; a computer's has it on the left with air on its right
  const [dir, setDir] = useState(() => (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(min-width: 1024px)").matches ? 1 : -1));
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia("(min-width: 1024px)"); const on = () => setDir(mq.matches ? 1 : -1);
    mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on);
    return () => { mq.removeEventListener ? mq.removeEventListener("change", on) : mq.removeListener(on); };
  }, []);
  const nye = season === "nye";

  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const fit = () => setK(el.getBoundingClientRect().width / 640);
    fit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const st = stage.current;
    const calm = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!st || calm || typeof st.animate !== "function") return undefined;
    const { T, start } = buildTracks(season, dir);
    const opts = { duration: LOOP * 1000, iterations: Infinity };
    const anims = [];
    const run = (sel, frames) => { const el = st.querySelector(sel); if (el) anims.push(el.animate(frames, opts)); };
    try {
      ["k", "a1", "n1", "a2", "a3", "n2"].forEach((key) => run('[data-p="' + key + '"]', T[key].frames()));
      run('[data-p="dot"]', T.dot.frames());
      run('[data-p="cart"]', T.cart.frames());
      if (T.snow) {
        const a = T.snow.t0 / LOOP, b = T.snow.t1 / LOOP, c = Math.min(1, (T.snow.t1 + 1.8) / LOOP);
        run('[data-p="snow"]', [
          { offset: 0, opacity: 1, clipPath: "inset(0 0 0% 0)", transform: "translateY(0px)" },
          { offset: a, opacity: 1, clipPath: "inset(0 0 0% 0)", transform: "translateY(0px)", easing: IN },
          { offset: a + 0.02, opacity: 0, clipPath: "inset(0 0 0% 0)", transform: "translateY(16px)" },
          { offset: b, opacity: 0, clipPath: "inset(0 0 88% 0)", transform: "translateY(-8px)", easing: OUT },
          { offset: b + 0.006, opacity: 1, clipPath: "inset(0 0 88% 0)", transform: "translateY(-8px)", easing: OUT },
          { offset: c, opacity: 1, clipPath: "inset(0 0 0% 0)", transform: "translateY(0px)" },
          { offset: 1, opacity: 1, clipPath: "inset(0 0 0% 0)", transform: "translateY(0px)" },
        ]);
        const d0 = T.deco.t0 / LOOP, d1 = T.deco.t1 / LOOP;
        run('[data-p="deco"]', [
          { offset: 0, opacity: 0, transform: "scale(0.6)" }, { offset: d0, opacity: 0, transform: "scale(0.6)", easing: OUT },
          { offset: d0 + 0.02, opacity: 1, transform: "scale(1)" }, { offset: d1, opacity: 1, transform: "scale(1)" },
          { offset: d1 + 0.006, opacity: 0, transform: "scale(0.6)" }, { offset: 1, opacity: 0, transform: "scale(0.6)" },
        ]);
        run('[data-p="lights"]', [
          { offset: 0, opacity: 1 }, { offset: a, opacity: 1 }, { offset: a + 0.015, opacity: 0 },
          { offset: Math.min(1, b + 0.03), opacity: 0 }, { offset: Math.min(1, b + 0.06), opacity: 1 }, { offset: 1, opacity: 1 },
        ]);
      }
      // on a phone the cart works where the menu and search stand: they step back while it passes, then return
      const way = dir < 0 ? st.closest(".hd-row") && st.closest(".hd-row").querySelector(".hd-left") : null;
      if (way) {
        const rest = season ? 16 : 20, a0 = rest / LOOP, a1 = (rest + 0.35) / LOOP, b0 = (rest + 3.4) / LOOP, b1 = (rest + 3.85) / LOOP;
        anims.push(way.animate([
          { offset: 0, opacity: 1, transform: "translateX(0px)" }, { offset: a0, opacity: 1, transform: "translateX(0px)", easing: SOFT },
          { offset: a1, opacity: 0, transform: "translateX(-10px)" }, { offset: b0, opacity: 0, transform: "translateX(-10px)", easing: OUT },
          { offset: b1, opacity: 1, transform: "translateX(0px)" }, { offset: 1, opacity: 1, transform: "translateX(0px)" },
        ], opts));
      }
      anims.forEach((an) => { an.currentTime = start * 1000; });
      setLive(true);
    } catch { anims.forEach((an) => an.cancel()); return undefined; }
    // not while the tab is away
    const vis = () => anims.forEach((an) => { try { if (document.hidden) an.pause(); else an.play(); } catch { /* gone */ } });
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); anims.forEach((an) => an.cancel()); setLive(false); };
  }, [season, dir, k > 0]); // eslint-disable-line

  return (
    <span ref={box} className={"ls" + (dir > 0 ? " is-right" : " is-left") + (live ? " is-live" : "") + (season ? " is-season" : "") + (nye ? " is-nye" : "")} data-testid="logo-show" data-season={season || "plain"}>
      {children}
      {k > 0 && (
        <span ref={stage} className="ls-stage" style={{ transform: "scale(" + k + ")", top: -PAD * k }} aria-hidden="true">
          {Object.keys(L).map((key) => (
            <span key={key} data-p={key} className={"ls-p" + (key === "k" ? " is-k" : "")} style={{ left: L[key][0], width: L[key][1], backgroundImage: "url(" + src + ")", backgroundPosition: -L[key][0] + "px 0" }} />
          ))}
          <span data-p="dot" className="ls-dot" style={{ left: DOT.x - DOT.r, top: DOT.y - DOT.r, width: DOT.r * 2, height: DOT.r * 2 }} />
          <svg data-p="cart" className="ls-cart" viewBox="0 0 24 24" width="104" height="104" style={{ left: dir > 0 ? 650 : -114, top: FLOOR - 101 }}>
            <g transform={dir > 0 ? undefined : "translate(24 0) scale(-1 1)"}>
              <path className="ls-rope" d="M-3 12.5 L2.2 5" />
              <circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" />
              <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
            </g>
          </svg>
          {season && (
            <>
              <svg data-p="lights" className="ls-lights" viewBox="0 0 640 116" width="640" height="116">
                <g className="ls-wire">{SPANS.map((s, i) => <path key={i} d={s.d} />)}</g>
                {BULBS.map(([x, y], i) => (
                  <g key={i} className="ls-bulb" style={{ color: nye ? (i % 2 ? "#FFB01F" : "var(--ls-pale)") : HUES[i % HUES.length], animationDelay: (i % 3) * -0.6 + "s" }}>
                    <circle className="ls-halo" cx={x} cy={y + PAD + 4} r="17" />
                    <circle className="ls-lamp" cx={x} cy={y + PAD + 4} r="8.6" />
                  </g>
                ))}
              </svg>
              <svg className="ls-flakes" viewBox="0 0 640 116" width="640" height="116">
                {FLAKES.map(([x, r, delay], i) => (
                  <circle key={i} className="ls-flake" cx={x} cy="0" r={r * 1.3} style={{ animationDelay: delay + "s", animationDuration: 5.5 + (i % 4) * 1.1 + "s" }} />
                ))}
              </svg>
              <svg data-p="deco" className="ls-deco" viewBox="0 0 640 116" width="640" height="116">
                <rect className="ls-trunk" x="311" y="104" width="18" height="24" rx="4" />
                {BAUBLES.map(([x, y, n]) => (
                  <g key={n} className="ls-bulb" style={{ color: BAUBLE_HUES[n], animationDelay: (n % 3) * -0.6 + "s" }}>
                    <circle className="ls-halo" cx={x} cy={y} r="13" />
                    <circle className="ls-lamp" cx={x} cy={y} r="7.5" />
                  </g>
                ))}
              </svg>
              <img data-p="snow" className="ls-snow" src={SNOW} alt="" width="640" height="116" decoding="async" />
            </>
          )}
        </span>
      )}
    </span>
  );
}

export const LOGO_SHOW_CSS = [
  ".ls { position: relative; display: inline-block; line-height: 0; }",
  ".ls.is-live > img { opacity: 0; }",
  ".ls-stage { position: absolute; left: 0; width: 640px; height: 116px; transform-origin: 0 0; pointer-events: none; clip-path: inset(-56px -30px -14px -230px); }",
  ".ls.is-right .ls-stage { clip-path: inset(-56px -230px -14px -30px); }",
  ".ls-stage > * { position: absolute; }",
  ".ls-p { top: 16px; height: 100px; background-repeat: no-repeat; background-size: 640px 100px; filter: var(--logo-filter); transform-origin: 50% 100%; will-change: transform, opacity; display: none; }",
  ".ls.is-live .ls-p { display: block; }",
  ".ls-p.is-k { -webkit-mask-image: radial-gradient(circle at 64px 11.1px, transparent 11.4px, #000 12px); mask-image: radial-gradient(circle at 64px 11.1px, transparent 11.4px, #000 12px); }",
  ".ls-dot { border-radius: 50%; background: #2B2B2B; filter: var(--logo-filter); will-change: transform, opacity; display: none; }",
  ".ls.is-live .ls-dot, .ls.is-season .ls-dot { display: block; }",
  ".ls.is-season .ls-dot { background: radial-gradient(circle at 36% 32%, #FF9C85 0 16%, #FF4522 42%); filter: none; box-shadow: 0 0 10px rgba(255,69,34,0.55); }",
  ".ls.is-nye .ls-dot { background: radial-gradient(circle at 36% 32%, #FFF1C9 0 16%, #FFC24B 46%); box-shadow: 0 0 12px rgba(255,194,75,0.7); }",
  ".ls-cart { fill: none; stroke: var(--fg); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; overflow: visible; opacity: 0; will-change: transform, opacity; }",
  ".ls-rope { stroke-width: 1; stroke-opacity: 0.55; }",
  ".ls { --ls-pale: #4F8DFF; }",
  "[data-theme=\"dark\"] .ls { --ls-pale: #FFFFFF; }",
  ".ls-lights, .ls-flakes, .ls-snow, .ls-deco { left: 0; top: 0; overflow: visible; }",
  ".ls-deco { opacity: 0; transform-origin: 320px 60px; }",
  ".ls-trunk { fill: var(--fg); }",
  /* on a light page white snow needs an edge to be seen at all: a cold blue shade under it */
  ".ls-snow { filter: drop-shadow(0 3px 1.5px rgba(58,98,158,0.85)); }",
  ".ls-snow { width: 640px; height: 116px; }",
  "[data-theme=\"dark\"] .ls-snow { filter: brightness(0.86) sepia(0.35) hue-rotate(175deg) saturate(1.6); }",
  ".ls-wire path { fill: none; stroke: var(--fg); stroke-opacity: 0.5; stroke-width: 2.2; stroke-linecap: round; }",
  /* a lamp is plainly on, then plainly off: full colour with a glow round it, then a dim bead */
  ".ls-bulb { animation: lsTwinkle 1.8s ease-in-out infinite; }",
  ".ls-lamp { fill: currentColor; stroke: rgba(20,20,26,0.35); stroke-width: 1; }",
  ".ls-halo { fill: currentColor; opacity: 0.34; }",
  "[data-theme=\"dark\"] .ls-halo { opacity: 0.26; }",
  "@keyframes lsTwinkle { 0%, 42% { opacity: 1; } 52%, 90% { opacity: 0.14; } 100% { opacity: 1; } }",
  ".ls.is-nye .ls-bulb { animation-duration: 1.1s; }",
  ".ls-flake { fill: #A9C3EA; stroke: #6A90C8; stroke-width: 1.4; opacity: 0; animation: lsFall 6s linear infinite; }",
  "[data-theme=\"dark\"] .ls-flake { fill: #CFE2FA; stroke: none; }",
  "@keyframes lsFall { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: 0.95; } 80% { opacity: 0.9; } 100% { transform: translate(-22px, 122px); opacity: 0; } }",
  "@media (prefers-reduced-motion: reduce) { .ls-bulb { animation: none; } .ls-flake { display: none; } }",
].join("\n");

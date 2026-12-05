/* ============================================================
   THE RAIL — the shop's steel rack, on the homepage
   ------------------------------------------------------------
   Between "New in" and "Shop by category". The pieces hang on the
   shop's black rail, cut out of their own photos (public/rail/, made
   by scripts/rail/ — only the pieces whose photo cuts out cleanly).

   It is flicked through the way a rack is in the shop: the pieces hang
   close together, seen from the side; the one in the middle turns to
   face you and its neighbours move apart to make room. Everything
   hangs from its hook, so it swings when the rail is pushed and
   settles by itself. The piece in the middle wears its price on a
   paper swing tag; its colours turn the hanger round to the other
   colour; a tap on it opens the piece.

   Rules it keeps:
   - the catalogue is the live one: a piece that is sold out, switched
     off or gone simply isn't hung; fewer than five pieces = no rail;
   - nothing moves unless the shopper moves it (no idle animation), and
     the loop stops when everything is still or the rail is off screen;
   - reduced motion: a plain row that scrolls, every piece facing front;
   - every piece is a real link; the keyboard and a screen reader walk
     the rail like any list.
   ============================================================ */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { swatchBackground, colorLabel } from "../palette.js";
import { detectTier } from "../store3d/tier.js";

const MAX_PIECES = 14;
const MIN_PIECES = 5;
const HOOK = 40; // from the rail down to where the piece begins

let manifestOnce = null;
function loadManifest() {
  if (!manifestOnce) {
    manifestOnce = fetch("/rail/rail.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : { pieces: [] }))
      .catch(() => ({ pieces: [] }));
  }
  return manifestOnce;
}

const reduced = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

/* how wide a piece hangs, from the screen */
function useGarmentWidth() {
  const calc = () => (typeof window === "undefined" ? 220 : clamp(Math.round(window.innerWidth * 0.47), 168, window.innerWidth >= 1024 ? 300 : 260));
  const [g, setG] = useState(calc);
  useEffect(() => {
    const on = () => setG(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return g;
}

/* The wire hanger behind a top: its hook, and the two arms that show in the neck. */
function TopHanger({ x, width }) {
  const arm = width * 0.2;
  return (
    <svg className="rail-hanger" width={width} height={HOOK + 60} style={{ left: 0 }} viewBox={`0 0 ${width} ${HOOK + 60}`} aria-hidden="true">
      <path d={`M ${x} ${HOOK - 2} L ${x} 17 C ${x} 9, ${x + 11} 9, ${x + 11} 17 C ${x + 11} 22, ${x + 6} 23, ${x + 5} 20`} fill="none" stroke="var(--rail-steel)" strokeWidth="2.6" strokeLinecap="round" />
      <path d={`M ${x - arm} ${HOOK + 24} Q ${x - arm * 0.4} ${HOOK + 5}, ${x} ${HOOK - 2} Q ${x + arm * 0.4} ${HOOK + 5}, ${x + arm} ${HOOK + 24}`} fill="none" stroke="var(--rail-steel)" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

/* The clip hanger a pair of trousers hangs from: hook, bar, two clips over the waistband. */
function ClipHanger({ x, left, right }) {
  const a = left + (right - left) * 0.1;
  const b = right - (right - left) * 0.1;
  const w = Math.max(right, x + 20) + 12;
  return (
    <svg className="rail-hanger is-front" width={w} height={HOOK + 26} viewBox={`0 0 ${w} ${HOOK + 26}`} aria-hidden="true">
      <path d={`M ${x} ${HOOK - 9} L ${x} 17 C ${x} 9, ${x + 11} 9, ${x + 11} 17 C ${x + 11} 22, ${x + 6} 23, ${x + 5} 20`} fill="none" stroke="var(--rail-steel)" strokeWidth="2.6" strokeLinecap="round" />
      <path d={`M ${a - 9} ${HOOK - 9} L ${b + 9} ${HOOK - 9}`} stroke="var(--rail-steel)" strokeWidth="3.4" strokeLinecap="round" />
      {[a, b].map((cx) => (
        <g key={cx}>
          <rect x={cx - 7} y={HOOK - 12} width="14" height="24" rx="3.5" fill="var(--rail-steel)" />
          <rect x={cx - 3.5} y={HOOK + 2} width="7" height="5" rx="1.5" fill="var(--rail-clip)" />
        </g>
      ))}
    </svg>
  );
}

export default function Rail({ products, openProduct, money, effectivePrice, isOnSale }) {
  const [manifest, setManifest] = useState(null);
  const [near, setNear] = useState(false);
  const [mid, setMid] = useState(0);
  const [picked, setPicked] = useState({});
  const secRef = useRef(null);
  const scRef = useRef(null);
  const els = useRef([]);
  const G = useGarmentWidth();
  const still = useMemo(reduced, []);
  // real 3D where the device draws it well (the same test as the shop walk); else the flat rail below
  const [glOff, setGlOff] = useState(false);
  const wantGL = useMemo(() => { if (still) return false; const t = detectTier(); return t === "high" || t === "mid"; }, [still]);
  const useGL = wantGL && !glOff;
  const [glOn, setGlOn] = useState(false);
  const glRef = useRef(null);
  const canvasRef = useRef(null);
  // a still rail is a plain row (one piece per step); in 3D the pieces hang evenly, clear of each other
  const SLOT = still ? G : useGL ? Math.round(G * 0.8) : Math.round(G * 0.56);

  // the cut-outs' list is fetched only when the rail is about to come on screen
  useEffect(() => {
    const el = secRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setNear(true); return undefined; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => { if (near) loadManifest().then(setManifest); }, [near]);

  // what hangs: the manifest's pieces that the live catalogue still sells, newest first
  const pieces = useMemo(() => {
    if (!manifest || !Array.isArray(manifest.pieces)) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    const out = [];
    for (const m of manifest.pieces) {
      const p = byId.get(m.id);
      if (!p || p.soldOut || p.active === false || p.appExclusive) continue;
      const cuts = (m.cuts || []).filter((c) => !p.colors || !p.colors.length || p.colors.includes(c.color) || c.color === "x");
      if (cuts.length) out.push({ p, cuts, part: m.part });
    }
    out.sort((a, b) => (b.p.createdAt || 0) - (a.p.createdAt || 0));
    // tops and trousers take turns, so the rail reads as outfits, not as two blocks
    const tops = out.filter((x) => x.part === 0), bottoms = out.filter((x) => x.part !== 0), mixed = [];
    while ((tops.length || bottoms.length) && mixed.length < MAX_PIECES) {
      if (tops.length) mixed.push(tops.shift());
      if (tops.length && mixed.length < MAX_PIECES) mixed.push(tops.shift());
      if (bottoms.length && mixed.length < MAX_PIECES) mixed.push(bottoms.shift());
    }
    return mixed;
  }, [manifest, products]);

  const n = pieces.length;
  const show = n >= MIN_PIECES;

  /* ---- the rack's physics: one loop, running only while something moves ---- */
  const sim = useRef({ raf: 0, lastX: 0, lastT: 0, v: 0, th: [], om: [], visible: false, mid: -1 });
  const frame = useCallback((t) => {
    const s = sim.current; const sc = scRef.current;
    s.raf = 0;
    if (!sc) return;
    const dt = clamp((t - (s.lastT || t)) / 1000, 0.001, glRef.current ? 0.1 : 0.034);
    s.lastT = t;
    const x = sc.scrollLeft;
    const vNow = (x - s.lastX) / dt;
    s.lastX = x;
    s.v += (vNow - s.v) * 0.35;
    if (glRef.current) {
      // the 3D rail draws itself; it is never quite still (the air), so it runs while it is on screen
      const m = glRef.current.frame(t, dt, x, s.v, s.px || 0, s.py || 0);
      if (m >= 0 && m !== s.mid) { s.mid = m; setMid(m); }
      if (s.visible) s.raf = requestAnimationFrame(frame); else s.lastT = 0;
      return;
    }
    const cw = sc.clientWidth;
    const centre = x + cw / 2;
    const first = (cw - SLOT) / 2 + SLOT / 2;
    let energy = Math.abs(s.v) > 4 ? 1 : 0;
    // a mouse over the rail turns the middle piece a little toward it (it has a back and a thickness to show)
    s.cx = (s.cx || 0) + ((s.px || 0) - (s.cx || 0)) * 0.12; s.cy = (s.cy || 0) + ((s.py || 0) - (s.cy || 0)) * 0.12;
    if (Math.abs((s.px || 0) - s.cx) > 0.004 || Math.abs((s.py || 0) - s.cy) > 0.004) energy = 1;
    let best = 0, bestD = 1e9;
    for (let i = 0; i < els.current.length; i++) {
      const el = els.current[i];
      if (!el) continue;
      const d = (first + i * SLOT - centre) / SLOT; // in slots, signed
      const ad = Math.abs(d);
      if (ad < bestD) { bestD = ad; best = i; }
      if (ad > 7) { if (s.th[i]) { s.th[i] = 0; s.om[i] = 0; el.style.setProperty("--th", "0deg"); } continue; }
      // the swing: each hanger is a damped pendulum dragged by the rail's speed
      const k = 46 + (i % 4) * 5, c = 4.6 + (i % 3) * 0.5;
      const target = clamp(s.v * 0.011, -15, 15);
      const th = s.th[i] || 0, om = s.om[i] || 0;
      const acc = k * (target - th) - c * om;
      const om2 = om + acc * dt, th2 = th + om2 * dt;
      s.om[i] = om2; s.th[i] = th2;
      if (Math.abs(th2) > 0.04 || Math.abs(om2) > 0.25) energy = 1;
      // the rack: side-on and close together away from the middle, face-on and given room in the middle
      const open = 1 - smooth(ad); // 1 in the middle, 0 from one slot away
      const side = smooth(ad);
      const ry = -Math.sign(d) * side * 62 + open * s.cx * 16;
      const rx = open * s.cy * -7;
      const room = Math.sign(d) * smooth(ad * 1.25) * (G - SLOT) * 0.5;
      const scale = 0.84 + 0.16 * open;
      el.style.transform = `translate3d(${room.toFixed(1)}px,0,${(open * 40).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.zIndex = String(200 - Math.round(ad * 10));
      el.style.setProperty("--th", th2.toFixed(2) + "deg");
      el.style.setProperty("--open", open.toFixed(3));
    }
    if (best !== s.mid) { s.mid = best; setMid(best); }
    if (energy && s.visible) s.raf = requestAnimationFrame(frame);
    else s.lastT = 0;
  }, [G, SLOT]);
  const kick = useCallback(() => { const s = sim.current; if (!s.raf && !still) s.raf = requestAnimationFrame(frame); }, [frame, still]);

  useEffect(() => {
    if (!show || still) return undefined;
    const sc = scRef.current; const s = sim.current;
    if (!sc) return undefined;
    s.lastX = sc.scrollLeft; s.th = []; s.om = [];
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((es) => { s.visible = es.some((e) => e.isIntersecting); if (s.visible) kick(); }, { rootMargin: "80px 0px" }) : null;
    if (io) io.observe(sc); else s.visible = true;
    sc.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    // it opens two pieces in, so there is something on both sides to flick to
    sc.scrollLeft = Math.min(2, n - 1) * SLOT;
    s.visible = true; kick();
    return () => { sc.removeEventListener("scroll", kick); window.removeEventListener("resize", kick); if (io) io.disconnect(); if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0; };
  }, [show, still, kick, n, SLOT]);

  // reduced motion: the middle is still told, for the words under the rail
  useEffect(() => {
    if (!show || !still) return undefined;
    const sc = scRef.current;
    if (!sc) return undefined;
    const on = () => setMid(clamp(Math.round(sc.scrollLeft / SLOT), 0, n - 1));
    sc.addEventListener("scroll", on, { passive: true });
    return () => sc.removeEventListener("scroll", on);
  }, [show, still, SLOT, n]);

  const goTo = useCallback((i) => {
    const sc = scRef.current;
    if (sc) sc.scrollTo({ left: clamp(i, 0, n - 1) * SLOT, behavior: still ? "auto" : "smooth" });
  }, [n, SLOT, still]);

  // a colour: the hanger turns round and comes back wearing it
  const turn = useCallback((i, piece, cut) => {
    const el = els.current[i];
    const body = el && el.querySelector(".rail-turn");
    const pre = new Image();
    pre.src = "/rail/" + cut.file;
    const swap = () => setPicked((m) => ({ ...m, [piece.p.id]: cut.color }));
    if (glRef.current) { glRef.current.spin(i, cut); swap(); return; }
    if (!body || still || typeof body.animate !== "function") { swap(); return; }
    const out = body.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(88deg)" }], { duration: 190, easing: "cubic-bezier(.5,0,.9,.5)", fill: "forwards" });
    out.finished.then(() => (pre.decode ? pre.decode().catch(() => {}) : null)).then(() => {
      swap();
      requestAnimationFrame(() => {
        out.cancel();
        body.animate([{ transform: "rotateY(-88deg)" }, { transform: "rotateY(0deg)" }], { duration: 420, easing: "cubic-bezier(.2,.9,.3,1.25)" });
        const s = sim.current; s.om[i] = (s.om[i] || 0) + 26; kick();
      });
    }, swap);
  }, [still, kick]);

  /* the 3D rail: fetched when the rail is about to show, rebuilt when the pieces, the size or day/night change */
  const [theme, setTheme] = useState(() => (typeof document !== "undefined" && document.querySelector('[data-theme="dark"]') ? "dark" : "light"));
  useEffect(() => {
    const root = document.querySelector("[data-theme]");
    if (!root || typeof MutationObserver === "undefined") return undefined;
    const mo = new MutationObserver(() => setTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light"));
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  const pickedRef = useRef(picked); pickedRef.current = picked;
  useEffect(() => {
    if (!show || !useGL) return undefined;
    let gone = false, gl = null, ro = null;
    const fonts = document.fonts && document.fonts.load ? document.fonts.load("700 54px 'Space Grotesk'").catch(() => {}) : Promise.resolve();
    Promise.all([import("./RailGL.js"), fonts]).then(([mod]) => {
      if (gone || !canvasRef.current) return;
      gl = mod.createRailGL({ canvas: canvasRef.current, dark: theme === "dark" });
      const size = () => { const r = canvasRef.current.parentElement.getBoundingClientRect(); gl.resize(Math.round(r.width), Math.round(r.height)); };
      size();
      gl.setPieces(pieces.map((piece) => ({ piece, cut: piece.cuts.find((c) => c.color === pickedRef.current[piece.p.id]) || piece.cuts[0] })), G, SLOT, (piece) => ({ text: money(effectivePrice(piece.p)), sale: isOnSale(piece.p) }));
      if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(size); ro.observe(canvasRef.current.parentElement); }
      glRef.current = gl; setGlOn(true); kick();
    }).catch(() => { if (!gone) setGlOff(true); });
    return () => { gone = true; if (ro) ro.disconnect(); if (glRef.current === gl) glRef.current = null; if (gl) gl.dispose(); setGlOn(false); };
  }, [show, useGL, pieces, G, SLOT, theme]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!show) return <div ref={secRef} />;

  const cur = pieces[clamp(mid, 0, n - 1)];
  const curCut = (cur.cuts.find((c) => c.color === picked[cur.p.id]) || cur.cuts[0]);
  const HBOX = Math.round(G * 1.3);

  return (
    <section ref={secRef} className={"rail-sec lab-section" + (still ? " is-still" : "") + (glOn ? " has-gl" : "")} data-rail={glOn ? "3d" : still ? "still" : "flat"} aria-labelledby="rail-title" data-testid="rail">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lab-head">
        <h2 id="rail-title" className="lab-h2">On the rail</h2>
        <p className="rail-how">Flick through it, like in the shop</p>
      </div>
      <div className="rail-wall" onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); const s = sim.current; s.px = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1); s.py = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1); kick(); }} onPointerLeave={() => { const s = sim.current; s.px = 0; s.py = 0; kick(); }} style={{ "--rail-g": G + "px", "--rail-slot": SLOT + "px", "--rail-h": HBOX + HOOK + 24 + "px" }}>
        <span className="rail-light" aria-hidden="true" />
        <span className="rail-bar" aria-hidden="true" />
        <span className="rail-bracket is-a" aria-hidden="true" /><span className="rail-bracket is-b" aria-hidden="true" />
        {useGL ? <canvas ref={canvasRef} className="rail-gl" aria-hidden="true" /> : null}
        <ul ref={scRef} className="rail-scroll" aria-label="Pieces on the rail">
          {pieces.map((piece, i) => {
            const cut = piece.cuts.find((c) => c.color === picked[piece.p.id]) || piece.cuts[0];
            const top = piece.part === 0;
            let w = top ? G : G * 0.7;
            let h = (w * cut.h) / cut.w;
            const maxH = top ? HBOX * 0.86 : HBOX;
            if (h > maxH) { w = (w * maxH) / h; h = maxH; }
            const hookX = G / 2;
            const left = hookX - cut.nx * w;
            const isMid = i === mid;
            return (
              <li key={piece.p.id} className="rail-slot">
                <a
                  href={"/product/" + piece.p.slug}
                  className={"rail-item" + (isMid ? " is-mid" : "")}
                  ref={(el) => { els.current[i] = el; }}
                  aria-label={piece.p.name + ", " + money(effectivePrice(piece.p))}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    if (!isMid && !still) { goTo(i); return; }
                    openProduct(piece.p);
                  }}
                  onFocus={() => { if (!isMid) goTo(i); }}
                >
                  <span className="rail-swing">
                    <span className="rail-turn">
                      {top ? <TopHanger x={hookX} width={G} /> : null}
                      {cut.back ? <img className="rail-back" src={"/rail/" + cut.back} alt="" loading="lazy" decoding="async" draggable="false" style={{ left: left + "px", top: (top ? HOOK - 7 : HOOK - 5) + "px", width: w + "px", height: h + "px" }} /> : null}
                      <img
                        className="rail-cut"
                        src={"/rail/" + cut.file}
                        alt=""
                        width={Math.round(w)}
                        height={Math.round(h)}
                        loading={!useGL && Math.abs(i - 2) <= 3 ? "eager" : "lazy"}
                        decoding="async"
                        draggable="false"
                        style={{ left: left + "px", top: (top ? HOOK - 7 : HOOK - 1) + "px", width: w + "px", height: h + "px" }}
                      />
                      {top ? null : <ClipHanger x={hookX} left={left + cut.wl * w} right={left + cut.wr * w} />}
                      <span className="rail-tag" style={{ left: clamp(left + w * (top ? 0.7 : 0.78), 0, G - 58) + "px", top: HOOK + h * (top ? 0.5 : 0.3) + "px" }} aria-hidden="true">
                        <i /><b className={isOnSale(piece.p) ? "is-sale" : ""}>{money(effectivePrice(piece.p))}</b><small>KANAAN</small>
                      </span>
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
        <button type="button" className="rail-arrow is-prev glass tap-scale" onClick={() => goTo(mid - 1)} disabled={mid <= 0} aria-label="Previous piece"><ChevronLeft className="w-5 h-5" aria-hidden="true" /></button>
        <button type="button" className="rail-arrow is-next glass tap-scale" onClick={() => goTo(mid + 1)} disabled={mid >= n - 1} aria-label="Next piece"><ChevronRight className="w-5 h-5" aria-hidden="true" /></button>
      </div>
      <div className="rail-words max-w-6xl mx-auto px-4 sm:px-6" aria-live="polite">
        <p className="rail-name" key={cur.p.id}>{cur.p.name}</p>
        <div className="rail-row">
          {cur.cuts.length > 1 ? (
            <span className="rail-colours" role="group" aria-label="Colours on the rail">
              {cur.cuts.map((c) => (
                <button key={c.color} type="button" className={"rail-colour" + (c.color === curCut.color ? " is-on" : "")} onClick={() => { if (c.color !== curCut.color) turn(mid, cur, c); }} aria-label={colorLabel(c.color)} aria-pressed={c.color === curCut.color}>
                  <span style={{ background: swatchBackground(c.color) }} />
                </button>
              ))}
            </span>
          ) : null}
          <a className="rail-open tap-scale" href={"/product/" + cur.p.slug} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openProduct(cur.p); }}>
            Take it off the rail
          </a>
          <span className="rail-count">{mid + 1} / {n}</span>
        </div>
      </div>
    </section>
  );
}

/* No back-ticks inside this block. */
export const RAIL_CSS = `
.rail-sec { --rail-steel: #1B1B21; --rail-clip: #6E6E78; --rail-wall: color-mix(in srgb, var(--fg) 6%, var(--bg)); --rail-paper: #F7F4EE; }
[data-theme="dark"] .rail-sec { --rail-steel: #D2D2DA; --rail-clip: #8A8A94; --rail-wall: #2A2A31; }
[data-theme="dark"] .rail-wall { background: linear-gradient(180deg, #34343C 0%, #2A2A31 70%, #1D1D23 100%); }
.rail-how { font-family: Inter, system-ui, sans-serif; font-size: 0.92rem; color: var(--fg-muted); margin-top: 16px; }
.rail-wall { position: relative; margin-top: 6px; height: var(--rail-h); background: linear-gradient(180deg, color-mix(in srgb, var(--bg-soft) 50%, var(--rail-wall)) 0%, var(--rail-wall) 78%, color-mix(in srgb, var(--fg) 3%, var(--rail-wall)) 100%); overflow: hidden; }
.rail-light { position: absolute; left: 50%; top: -30%; width: min(760px, 150%); height: 120%; transform: translateX(-50%); background: radial-gradient(closest-side, color-mix(in srgb, #fff 55%, transparent), transparent 72%); opacity: .55; pointer-events: none; }
[data-theme="dark"] .rail-light { background: radial-gradient(closest-side, rgba(255,236,200,.2), transparent 72%); opacity: 1; }
.rail-bar { position: absolute; left: 0; right: 0; top: 13px; height: 7px; background: var(--rail-steel); z-index: 1; box-shadow: 0 6px 10px rgba(20,20,26,.12); }
.rail-bracket { position: absolute; top: 0; width: 9px; height: 17px; background: var(--rail-steel); z-index: 1; }
.rail-bracket.is-a { left: 14%; } .rail-bracket.is-b { right: 14%; }
.rail-scroll { position: absolute; inset: 0; z-index: 3; display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; padding: 0 calc((100% - var(--rail-slot)) / 2); perspective: 900px; scrollbar-width: none; -webkit-overflow-scrolling: touch; list-style: none; margin: 0; overscroll-behavior-x: contain; }
.rail-scroll::-webkit-scrollbar { display: none; }
.rail-slot { flex: 0 0 var(--rail-slot); height: 100%; scroll-snap-align: center; position: relative; transform-style: preserve-3d; }
.rail-item { position: absolute; left: calc((var(--rail-slot) - var(--rail-g)) / 2); top: 0; width: var(--rail-g); height: 100%; display: block; transform-origin: 50% 16px; will-change: transform; outline: none; -webkit-tap-highlight-color: transparent; }
.rail-item, .rail-swing, .rail-turn { transform-style: preserve-3d; }
.rail-swing { position: absolute; inset: 0; display: block; transform-origin: 50% 16px; transform: rotate(var(--th, 0deg)); }
.rail-back, .rail-mid { position: absolute; max-width: none; pointer-events: none; user-select: none; }
.rail-gl { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; }
.rail-sec.has-gl .rail-turn { visibility: hidden; }
.rail-sec.has-gl .rail-item { transform: none !important; }
.rail-turn { position: absolute; inset: 0; display: block; transform-origin: 50% 0; }
.rail-hanger { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; transform: translateZ(-5px); }
.rail-hanger.is-front { z-index: 2; transform: translateZ(4px); }
.rail-cut { position: absolute; max-width: none; z-index: 1; filter: drop-shadow(0 14px 16px rgba(20,20,26,.2)); user-select: none; -webkit-user-drag: none; }
[data-theme="dark"] .rail-cut { filter: drop-shadow(0 0 .6px rgba(255,255,255,.5)) drop-shadow(0 16px 20px rgba(0,0,0,.5)); }
.rail-item:focus-visible .rail-cut { filter: drop-shadow(0 0 0 2px var(--fg)) drop-shadow(0 14px 16px rgba(20,20,26,.2)); }
.rail-tag { position: absolute; z-index: 3; min-width: 54px; padding: 15px 8px 6px; background: var(--rail-paper); color: #14141A; clip-path: polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% 100%, 0 100%, 0 7px); display: flex; flex-direction: column; align-items: flex-start; gap: 3px; transform-origin: 50% -14px; transform: translateZ(9px) rotate(calc(var(--th, 0deg) * 1.7 + 5deg)) scale(var(--open, 0)); opacity: var(--open, 0); filter: drop-shadow(0 5px 6px rgba(20,20,26,.22)); pointer-events: none; }
.rail-tag i { position: absolute; left: 50%; top: 4px; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: #B9B6AE; box-shadow: inset 0 0 0 1.5px #8d8a83; }
.rail-tag b { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 16px; line-height: 1; }
.rail-tag b.is-sale { color: #C93412; }
.rail-tag small { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 6.5px; letter-spacing: .3em; }
.rail-arrow { position: absolute; top: 50%; width: 44px; height: 44px; margin-top: -22px; border-radius: 50%; display: none; align-items: center; justify-content: center; z-index: 5; color: var(--fg); }
.rail-arrow:disabled { opacity: .35; }
.rail-arrow.is-prev { left: max(16px, calc(50% - 560px)); } .rail-arrow.is-next { right: max(16px, calc(50% - 560px)); }
@media (hover: hover) and (min-width: 768px) { .rail-arrow { display: inline-flex; } }
.rail-words { padding-top: 16px; text-align: center; }
.rail-name { font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 1.12rem; color: var(--fg); animation: railName .32s ease both; min-height: 1.5em; }
@keyframes railName { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
.rail-row { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 10px; flex-wrap: wrap; }
.rail-colours { display: inline-flex; gap: 2px; }
.rail-colour { width: 36px; height: 44px; display: grid; place-items: center; }
.rail-colour span { width: 22px; height: 22px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(127,127,127,.4); display: block; }
.rail-colour.is-on span { outline: 1.5px solid var(--fg); outline-offset: 3px; }
.rail-open { display: inline-flex; align-items: center; height: 44px; padding: 0 20px; border-radius: 999px; background: var(--fg); color: var(--bg); font-family: Inter, system-ui, sans-serif; font-weight: 600; font-size: 0.92rem; }
.rail-count { font-family: 'Space Grotesk', sans-serif; font-size: 0.85rem; color: var(--fg-muted); min-width: 3.4em; text-align: left; }
.rail-sec.is-still .rail-scroll { perspective: none; }
.rail-sec.is-still .rail-slot { flex-basis: var(--rail-g); }
.rail-sec.is-still .rail-item { left: 0; }
.rail-sec.is-still .rail-tag { --open: 1; }
.rail-sec.is-still .rail-scroll { padding: 0 calc((100% - var(--rail-g)) / 2); }
@media (prefers-reduced-motion: reduce) { .rail-name { animation: none; } }
`;

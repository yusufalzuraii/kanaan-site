/* The header's logo in its winter coat (every year, 10 Dec → 2 Jan, Beirut time; nothing to switch off):
   snow settles on the tops of the letters, a string of small lights hangs from letter to letter the way the
   streets are dressed, the K's dot is a coral bauble, and a few flakes drift past. From 31 Dec the lights turn
   gold and the bauble goes off like a firework. Pointing at the logo (or tapping it) shakes the snow off; it
   settles again. The snow is drawn from the logo's own shape (scripts/festive/snow.py). Still under reduced motion. */
import { useState } from "react";
import SNOW from "../assets/logo-snow.webp";

// measured from the logo (640 × 100): the K's dot, and the highest point of every upright
const DOT = { x: 64.5, y: 11.5, r: 9.3 };
const PEAKS = [[11, 1], [64.7, 2.6], [152, 1], [227.3, 1], [292.7, 1], [368.3, 1], [487, 1], [562.7, 1], [627.7, 1]];
const PAD = 16;
const HUES = ["#FF4522", "#FFC24B", "#12B3A0", "#FFFFFF"];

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

// the string of lights: from each high point to the next, sagging in between, a bulb or two on the way
const SPANS = PEAKS.slice(0, -1).map(([x0, y0], i) => {
  const [x1, y1] = PEAKS[i + 1];
  const sag = Math.min(15, (x1 - x0) * 0.16);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + sag * 2;
  const at = (t) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
  const ts = x1 - x0 > 100 ? [0.3, 0.7] : x1 - x0 > 58 ? [0.5] : [];
  return { d: "M" + x0 + " " + y0 + " Q" + cx + " " + cy + " " + x1 + " " + y1, bulbs: ts.map(at) };
});
const BULBS = SPANS.flatMap((s) => s.bulbs);
const FLAKES = [[40, 5.2, 0], [118, 4.2, 2.1], [203, 5.6, 4.4], [262, 4, 1.2], [334, 5, 3.3], [421, 4.4, 5.6], [455, 5.8, 0.7], [528, 4.2, 2.9], [596, 5.2, 4.9]];

export default function FestiveLogo({ mode, children }) {
  const [shake, setShake] = useState(0);
  const nye = mode === "nye";
  return (
    <span className={"fx-logo" + (nye ? " is-nye" : "")} onPointerEnter={(e) => { if (e.pointerType === "mouse") setShake((n) => n + 1); }} onClick={() => setShake((n) => n + 1)} data-testid="festive-logo">
      {children}
      <svg className="fx-art" viewBox={"0 " + -PAD + " 640 " + (100 + PAD)} aria-hidden="true" focusable="false">
        <g className="fx-wire">{SPANS.map((s, i) => <path key={i} d={s.d} />)}</g>
        <circle className="fx-bauble" cx={DOT.x} cy={DOT.y} r={DOT.r + 0.6} />
        <circle className="fx-glint" cx={DOT.x - 3} cy={DOT.y - 3} r="2.6" />
        {nye && (
          <g className="fx-burst" style={{ transformOrigin: DOT.x + "px " + DOT.y + "px" }}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => (
              <line key={a} x1={DOT.x} y1={DOT.y - 13} x2={DOT.x} y2={DOT.y - 24} transform={"rotate(" + a + " " + DOT.x + " " + DOT.y + ")"} stroke={HUES[i % 3]} />
            ))}
          </g>
        )}
        {BULBS.map(([x, y], i) => (
          <circle key={i} className="fx-bulb" cx={x} cy={y + 3} r="6.4" fill={nye ? (i % 2 ? "#FFC24B" : "#FFFFFF") : HUES[i % HUES.length]} style={{ animationDelay: (i * 0.37) % 2.2 + "s" }} />
        ))}
        {FLAKES.map(([x, r, delay], i) => (
          <circle key={i} className="fx-flake" cx={x} cy={-PAD} r={r} style={{ animationDelay: delay + "s", animationDuration: 5.5 + (i % 4) * 1.1 + "s" }} />
        ))}
      </svg>
      <img key={shake} className="fx-snow" src={SNOW} alt="" width="1280" height="232" decoding="async" />
    </span>
  );
}

export const FESTIVE_CSS = [
  ".fx-logo { position: relative; display: inline-block; line-height: 0; }",
  ".fx-art, .fx-snow { position: absolute; left: 0; width: 100%; top: -16%; height: 116%; pointer-events: none; overflow: visible; }",
  ".fx-snow { object-fit: fill; animation: fxSettle 2.6s cubic-bezier(0.2,0.7,0.2,1) 0.35s both; }",
  "[data-theme=\"dark\"] .fx-snow { filter: brightness(0.86) sepia(0.35) hue-rotate(175deg) saturate(1.6); }",
  "@keyframes fxSettle { from { clip-path: inset(0 0 86% 0); opacity: 0; transform: translateY(-9%); } 45% { opacity: 1; } to { clip-path: inset(0 0 0 0); opacity: 1; transform: none; } }",
  ".fx-wire path { fill: none; stroke: var(--fg); stroke-opacity: 0.38; stroke-width: 1.6; stroke-linecap: round; }",
  ".fx-bauble { fill: #FF4522; }",
  ".fx-glint { fill: #fff; opacity: 0.85; animation: fxGlint 2.8s ease-in-out infinite; }",
  "@keyframes fxGlint { 0%, 100% { opacity: 0.35; } 50% { opacity: 0.95; } }",
  ".fx-bulb { stroke: rgba(20,20,26,0.28); stroke-width: 0.8; animation: fxTwinkle 2.2s ease-in-out infinite; filter: drop-shadow(0 0 5px currentColor); }",
  "@keyframes fxTwinkle { 0%, 100% { opacity: 1; } 55% { opacity: 0.32; } }",
  ".fx-logo.is-nye .fx-bulb { animation-duration: 1.1s; }",
  ".fx-flake { fill: #fff; stroke: #AFC0D6; stroke-width: 0.9; opacity: 0; animation: fxFall 6s linear infinite; }",
  "[data-theme=\"dark\"] .fx-flake { fill: #CFE2FA; stroke: none; }",
  "@keyframes fxFall { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: 0.95; } 80% { opacity: 0.9; } 100% { transform: translate(-22px, 122px); opacity: 0; } }",
  ".fx-burst line { stroke-width: 2.6; stroke-linecap: round; }",
  ".fx-burst { animation: fxBurst 2.6s cubic-bezier(0.16,1,0.3,1) infinite; }",
  "@keyframes fxBurst { 0% { transform: scale(0.2); opacity: 0; } 18% { opacity: 1; } 60% { transform: scale(1.25); opacity: 0.9; } 100% { transform: scale(1.5); opacity: 0; } }",
  "@media (prefers-reduced-motion: reduce) { .fx-snow, .fx-glint, .fx-bulb, .fx-burst { animation: none; } .fx-flake { display: none; } .fx-burst { opacity: 0.9; } }",
].join("\n");

import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useCallback,
  memo,
  useRef,
  useState,
} from "react";
import {
  ShoppingBag,
  ShoppingCart,
  X,
  Plus,
  Minus,
  Menu,
  MapPin,
  Truck,
  RotateCcw,
  ShieldCheck,
  MessageCircle,
  Shirt,
  Footprints,
  Check,
  AtSign,
  Sun,
  Moon,
  Sparkles,
  BadgeCheck,
  Heart,
  Share2,
  Link2,
  Smartphone,
  Search,
  ChevronDown,
  Tag,
  ArrowRight,
  ArrowLeft,
  Bell,
  Flame,
  Home as HomeIcon,
  SlidersHorizontal,
  Expand,
  Gift,
  User,
  Banknote,
  Ruler,
  RefreshCw,
} from "lucide-react";
/* The website's homepage: the Kanaan shop in 3D, walked into as you
   scroll (and /lab, the same page with a switch between the three
   directions that were tried). Loaded with the app itself, not on demand,
   because it IS the front door; the 3D engine inside it is still its own
   chunk, fetched only when a device can show it. */
import HomeLab from "./home/HomeLab.jsx";
import { AppHome } from "./home/AppHomes.jsx";
// the logo, as small files with their version in their names (cached for good): the PNGs were 114 KB and 163 KB,
// and the header logo was the last thing a phone drew on most pages
import LOGO_COMPACT from "./assets/logo-compact.webp";
import LogoShow, { festiveNow, LOGO_SHOW_CSS } from "./components/LogoShow.jsx";
import LOGO_FULL from "./assets/logo-full.webp";
/* false brings back the previous homepage (HomeView) in one line */
const HOME_3D = true;
import { COLORS as PALETTE, swatchBackground } from "./palette.js";
/* Set from Kanaan POS (Website → Site): the bar at the top, delivery, exchanges, opening hours */
import { applySettings, markSettingsFresh, useSiteSettings, deliveryFor, saidaNote, LOCAL_AREA, welcomeNow, welcomeFits, welcomeOn, markOrdered } from "./lib/siteSettings.js";
import { parsePhone } from "./lib/phone.js";
import { AnnounceBar, FreeDeliveryMeter, WelcomeNote, PieceWords, SITE_BITS_CSS } from "./components/SiteBits.jsx";
import { AppBanner, AppShelf, APP_PROMO_CSS } from "./components/AppPromo.jsx";
import { ReviewPage, ProductReviews, RatingLine, CardStars, REVIEWS_CSS } from "./components/Reviews.jsx";
import { AccountPage, TrackPage, BackInStock, AccountLink, useMemberSync, useMe, MEMBERS_CSS } from "./components/Members.jsx";
/* The shopper's own sizes (learnt from the bag, kept on the device) and what to wear a piece with */
import { rememberSize, mySizeFor, sizeKind, useMySizes, sizeNorm, sizeOrder } from "./lib/mySize.js";
import { lookSlots, moreLikeThis } from "./lib/look.js";
import { startInsight, insightView, insightPiece, insight, insightCart, flush as flushInsight } from "./lib/insight.js";
/* The product photos full screen: pinch / double-tap to zoom, swipe between them */
import PhotoViewer, { PHOTO_VIEWER_CSS } from "./components/PhotoViewer.jsx";
import {
  isNativeApp,
  hapticLight,
  hapticSuccess,
  registerBackButtonHandler,
  syncStatusBar,
  hideSplashScreen,
  nativeShare,
  saveCheckoutInfo,
  loadCheckoutInfo,
  forgetCheckoutInfo,
  registerPushNotifications,
  addRecentlyViewed,
  getRecentlyViewed,
  registerEdgeSwipeBack,
  playSuccessChime,
  updateAppBadge,
  hasSeenWelcome,
  markWelcomeSeen,
  playTapChime,
  registerNetworkListener,
  subscribeToRestock,
  checkAppUpdate,
  scheduleCartReminder,
  cancelCartReminder,
  registerAppStateListener,
} from "./native.js";

/* ============================================================
   SETTINGS — edit before publishing
   ============================================================ */
const WHATSAPP_NUMBER = "96181445681"; // shop's order number, intl format, no + or leading 0
const STORE_NAME = "Kanaan Shop";
const SITE_URL = "https://kanaanshop.com"; // update once the real domain is connected

/* بالتطبيق (Capacitor)، المحتوى بيتحمّل من عنوان داخلي وهمي
   (https://localhost)، مش من kanaanshop.com — فمسارات نسبية زي
   "/api/products" أو "/img/..." ما بتلاقي وجهتها الحقيقية. بالموقع
   العادي apiBase فاضي وكل شي بيضل يشتغل زي ما كان (نسبي لنفس النطاق).
   بالتطبيق بس، منحط الدومين الحقيقي قبل أي مسار يبلش بـ "/". */
const apiBase = isNativeApp ? SITE_URL : "";
/* Delivery comes from the shop's settings now (Kanaan POS → Website → Site → Delivery); $5 until they arrive. */
const INSTAGRAM_URL = "https://www.instagram.com/kanaan.shop";
const INSTAGRAM_HANDLE = "@kanaan.shop";
// Real logo files live in /public/logo-compact.png and /public/logo-full.png.

/* ============================================================
   PRODUCT DATA
   ============================================================ */
/* Ordered deliberately: tops, bottoms, sets & underwear, footwear,
   then accessories and the Old Money edit. Keep in sync with
   CATEGORY_IDS in functions/_shared/util.js. */
const FALLBACK_CATEGORIES = [
  { id: "tshirts", label: "T-Shirts" },
  { id: "shirts", label: "Shirts" },
  { id: "jeans", label: "Jeans" },
  { id: "pants", label: "Pants" },
  { id: "shorts", label: "Shorts" },
  { id: "sets", label: "Sets" },
  { id: "underwear", label: "Underwear" },
  { id: "shoes", label: "Shoes" },
  { id: "slippers", label: "Slippers" },
  { id: "accessories", label: "Accessories" },
  { id: "oldmoney", label: "Old Money Collection" },
];

/* Fits. Built-in fallback; the real list (and new categories) come from Kanaan POS with the products. */
const SUBCATEGORIES = {
  tshirts: [
    { id: "oversized", label: "Oversized" },
    { id: "regular", label: "Regular fit" },
  ],
  jeans: [
    { id: "baggy", label: "Baggy" },
    { id: "regular", label: "Regular" },
  ],
};
const subsFor = (cat) => SUBCATEGORIES[cat] || [];
const subLabel = (cat, sub) => subsFor(cat).find((s) => s.id === sub)?.label || sub;

// The full palette lives in src/palette.js: one list for every page.
const FALLBACK_COLORS = PALETTE;

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}


/* Categories are edited from Kanaan POS (Management → Website → Categories) and arrive with /api/products.
   These arrays are filled in place (applyCategories), so every part of the shop reading them stays in step;
   the built-in list is only the first-paint fallback (and the last list seen is remembered on the device). */
const CATEGORIES = [...FALLBACK_CATEGORIES];

// ترتيب مخصص لشبكة "Browse" بالتطبيق: القطع الأكتر تصفّحاً أول (صف
// أول)، والباقي بصف تاني — و"Old Money Collection" مستثناة عمداً
// لأنها كولكشن منسّق إلها بطاقة خاصة، مش فئة عادية بالشبكة. هيك
// الشبكة بتضل 10 عناصر بالضبط = 5 أعمدة × صفّين متوازنين تماماً.
const BROWSE_GRID_CATEGORIES = [
  "tshirts", "shirts", "jeans", "pants", "shorts",
  "sets", "shoes", "slippers", "underwear", "accessories",
]
  .map((id) => CATEGORIES.find((c) => c.id === id))
  .filter(Boolean);

/* The shop's categories from the server: [{ id, label, sort, active, grid, subs: [{id, label}] }]. */
function applyCategories(list, remember = true) {
  if (!Array.isArray(list) || !list.length) return false;
  const clean = list.filter((c) => c && c.id && c.label && c.active !== 0);
  if (!clean.length) return false;
  CATEGORIES.splice(0, CATEGORIES.length, ...clean.map((c) => ({ id: c.id, label: c.label })));
  for (const k of Object.keys(SUBCATEGORIES)) delete SUBCATEGORIES[k];
  for (const c of clean) if (Array.isArray(c.subs) && c.subs.length) SUBCATEGORIES[c.id] = c.subs.map((x) => ({ id: x.id, label: x.label }));
  const grid = clean.filter((c) => c.grid !== 0).map((c) => ({ id: c.id, label: c.label }));
  BROWSE_GRID_CATEGORIES.splice(0, BROWSE_GRID_CATEGORIES.length, ...grid);
  if (remember) { try { localStorage.setItem("kanaan-cats", JSON.stringify(clean)); } catch { /* private mode */ } }
  return true;
}
try { const saved = JSON.parse(localStorage.getItem("kanaan-cats") || "null"); if (saved) applyCategories(saved, false); } catch { /* first visit */ }

/* The catalogue the shop starts with, before anything is asked for:
   - the one the server wrote into this page (functions/_shared/catalog.js) — current to the second, so the
     pieces show the moment the script runs (no request first, no blank page, nothing jumping when they arrive);
   - else the last one this device saw (kept below; the app, a page from an old cache): shown at once while a
     fresh one is asked for. */
const CATALOG_KEY = isNativeApp ? "kanaan-catalog-app" : "kanaan-catalog";
const BOOT = (() => {
  if (typeof document === "undefined") return null;
  try {
    const el = document.getElementById("kanaan-catalog");
    if (el) {
      const d = JSON.parse(el.textContent);
      el.remove();
      if (d && Array.isArray(d.products)) return { ...d, fresh: true };
    }
  } catch { /* a page without it */ }
  try {
    const c = JSON.parse(localStorage.getItem(CATALOG_KEY) || "null");
    // a week old at most (the pieces, prices and stock are refreshed the moment the page is up anyway)
    if (c && Array.isArray(c.products) && c.products.length && Date.now() - (Number(c.at) || 0) < 7 * 86400000) return { ...c, fresh: false };
  } catch { /* nothing kept */ }
  return null;
})();
if (BOOT) {
  if (Array.isArray(BOOT.categories)) applyCategories(BOOT.categories, BOOT.fresh);
  if (BOOT.settings) { applySettings(BOOT.settings); if (BOOT.fresh) markSettingsFresh(); }
}
function keepCatalog(data) {
  try { localStorage.setItem(CATALOG_KEY, JSON.stringify({ products: data.products, categories: data.categories, settings: data.settings, appExclusiveCount: data.appExclusiveCount, at: Date.now() })); } catch { /* full or private: next visit asks again */ }
}
if (BOOT && BOOT.fresh) keepCatalog(BOOT);

/* What a visit does (pages, time, pieces, sizes, likes, the bag, the order) goes to the shop's program —
   Kanaan POS → Website → Visitors. Anonymous, batched, never slows a page: see lib/insight.js. */
const COLORS = FALLBACK_COLORS;

const LEBANON_GOVERNORATES = [
  "Beirut",
  "Mount Lebanon",
  "North Lebanon",
  "Akkar",
  "Beqaa",
  "Baalbek-Hermel",
  "South Lebanon",
  "Nabatieh",
  "Keserwan-Jbeil",
];

/* ============================================================
   THEME CONTEXT
   ============================================================ */
const AppContext = createContext(null);
const useApp = () => useContext(AppContext);

// Live product catalog (loaded from the database via /api/products).
const ProductsContext = createContext([]);
const useProducts = () => useContext(ProductsContext);

function AppProvider({ children }) {
  /* Light is the shop's look (the owner's choice); dark is there for
     whoever picks it with the toggle, and is remembered on that device. */
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("kanaan-theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch { /* private mode or storage disabled */ }
    return "light";
  });

  const themeChosen = useRef(false);
  useEffect(() => {
    if (!themeChosen.current) { themeChosen.current = true; return; }
    try { localStorage.setItem("kanaan-theme", theme); } catch { /* ignore */ }
  }, [theme]);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    try {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(mq.matches);
      const handler = (e) => setReducedMotion(e.matches);
      mq.addEventListener?.("change", handler);
      return () => mq.removeEventListener?.("change", handler);
    } catch (e) {
      /* ignore */
    }
  }, []);

  // Keep the browser's own chrome (status bar / address bar tint on
  // Android) matching whichever theme the person picked, instead of
  // leaving it on the light default from index.html.
  useEffect(() => {
    try {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", theme === "dark" ? "#0B0B0E" : "#F2F2F4");
    } catch (e) {
      /* ignore */
    }
  }, [theme]);

  return <AppContext.Provider value={{ theme, setTheme, reducedMotion }}>{children}</AppContext.Provider>;
}

/* ============================================================
   TINY ROUTER — gives every category and product a real,
   shareable, indexable URL without adding a router dependency
   ============================================================ */
function useRouter() {
  const [path, setPath] = useState(() => {
    try {
      return window.location.pathname || "/";
    } catch (e) {
      return "/";
    }
  });
  // اتجاه آخر تنقّل — 'forward' لما نفتح صفحة جديدة، 'back' لما نرجع.
  // بيستخدمه مكوّن الانتقال بين الصفحات ليقرر اتجاه الحركة (يمين/يسار).
  const [direction, setDirection] = useState("none");

  useEffect(() => {
    // نعطي أول صفحة "عمق = 0" — هيك منقدر نميّز "القاعدة" (الصفحة
    // الأولى يلي فتح عليها التطبيق) عن أي صفحة توصلها عبر navigate().
    // هاد بالضبط الأساس يلي زر الرجوع الفيزيائي بأندرويد بيعتمد عليه
    // ليقرر "ارجع جوا التطبيق" أو "اطلع من التطبيق".
    if (!window.history.state || typeof window.history.state.depth !== "number") {
      // keep the query string: it carries the visit's source (utm_source,
      // ref) that the visit counter reads right after this, and the /lab
      // preview's options
      try { window.history.replaceState({ depth: 0 }, "", window.location.pathname + window.location.search + window.location.hash); } catch (e) { /* ignore */ }
    }

    // the way back lands where you were (the app puts it back itself, once the page is drawn)
    try { if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual"; } catch (e) { /* ignore */ }

    const onPop = () => {
      setDirection("back");
      setPath(window.location.pathname || "/");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (to) => {
    // remember how far down this page was, for the way back
    try { window.history.replaceState({ ...(window.history.state || {}), y: Math.round(window.scrollY) }, ""); } catch (e) { /* ignore */ }
    const depth = (window.history.state?.depth || 0) + 1;
    try {
      window.history.pushState({ depth }, "", to);
    } catch (e) {
      /* ignore */
    }
    setDirection("forward");
    setPath(to);
    // Jump, don't glide: smooth-scrolling from deep down a long catalog
    // took a visible moment and left people mid-page on the new one.
    window.scrollTo(0, 0);
  };

  // true إذا فيه صفحات فوق بالتاريخ نقدر نرجعلها جوا التطبيق نفسو —
  // false يعني إحنا بالصفحة الأولى، وزر الرجوع لازم يطلع من التطبيق.
  const canGoBack = () => (window.history.state?.depth || 0) > 0;

  return [path, navigate, direction, canGoBack];
}

function parseRoute(path) {
  if (path === "/") return { type: "home" };
  if (path === "/sale") return { type: "sale" };
  if (path === "/favorites") return { type: "favorites" };
  if (path === "/exclusives") return { type: "exclusives" };
  if (path === "/privacy") return { type: "privacy" };
  if (path === "/shop") return { type: "catalog", category: "all", sub: null };
  if (path.startsWith("/shop/")) {
    const [category, sub] = path.slice(6).split("/").filter(Boolean);
    return { type: "catalog", category: category || "all", sub: sub || null };
  }
  if (path.startsWith("/product/")) return { type: "product", slug: path.slice(9) };
  if (path === "/checkout") return { type: "checkout" };
  // a buyer's own review page (the link the shop sends after an order)
  if (path.startsWith("/review/")) return { type: "review", token: path.slice(8).split("/")[0] };
  // "My Kanaan", and an order's own page (the link in the shop's WhatsApp messages)
  if (path === "/account") return { type: "account" };
  if (path.startsWith("/order/")) {
    const [p, q = ""] = path.split("?");
    const t = new URLSearchParams(q).get("t") || (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("t") : "") || "";
    return { type: "order", id: p.slice(7).split("/")[0], t };
  }
  return { type: "home" };
}

/* ============================================================
   HELPERS
   ============================================================ */
const money = (n) => `$${n.toFixed(0)}`;

/* For listeners that hand back their "stop listening" function inside a
   Promise (the native.js register* helpers). An effect must return a plain
   function: returning the Promise itself made React throw "destroy is not a
   function" whenever the component unmounted (every page load in
   development, where React mounts twice on purpose). */
function untilUnmount(promise) {
  let stop = null;
  let gone = false;
  Promise.resolve(promise).then((fn) => {
    if (typeof fn !== "function") return;
    if (gone) fn();
    else stop = fn;
  }).catch(() => {});
  return () => {
    gone = true;
    if (stop) stop();
  };
}

/* طلب شبكة بمهلة زمنية. بدونها، لو الاتصال ضعيف أو الطلب "علق" (شائع
   على شبكات الموبايل هون)، الطلب بيضل معلّق بلا نهاية والمستخدم بيضل
   يحدّق بدوّارة تحميل ما بتخلص — بلا أي تفسير ولا مخرج. */
async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
const effectivePrice = (p) => (p.discount > 0 ? Math.round(p.price * (1 - p.discount / 100)) : p.price);

/* Reveal-on-scroll, rewritten to survive a fast flick.

   The old version only gave itself a 450px head start, and only downwards
   ("0px 0px 450px 0px"). Two things went wrong because of that:

     • Scrolling UP had no head start at all — which is exactly why flicking
       back to the top looked worse than scrolling down.
     • On a tall phone screen a fast flick covers far more than 450px in a
       single frame, so you'd arrive at a section before it had been told to
       appear — and since hidden means opacity:0, what you saw was an empty
       box where a product card should be.

   Now: a generous margin in BOTH directions, and a hard safety net. If a
   section hasn't revealed within a moment of mounting, it reveals anyway.
   An animation that doesn't play is a small loss; a shopper staring at a
   blank rectangle is a real one. */
function useReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const { reducedMotion } = useApp();

  useEffect(() => {
    if (reducedMotion) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    // Already on (or near) screen at mount — show it immediately rather
    // than animating something the visitor is already looking at.
    try {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.5) {
        setVisible(true);
        return;
      }
    } catch { /* fall through to the observer */ }

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      // Roughly a screen-and-a-half of runway in both directions, so even a
      // hard flick can't outrun it.
      { threshold: 0, rootMargin: "150% 0px 150% 0px" }
    );
    obs.observe(el);

    // Safety net: never leave anything invisible.
    const failsafe = setTimeout(() => setVisible(true), 1200);

    return () => { obs.disconnect(); clearTimeout(failsafe); };
  }, [reducedMotion]);

  return [ref, visible];
}

function Reveal({ children, delay = 0, className = "" }) {
  const [ref, visible] = useReveal();
  return (
    <div
      ref={ref}
      className={className}
      style={{
        // Never fully transparent. Even mid-animation there's something
        // there, so a fast scroll shows content settling in rather than
        // empty rectangles filling up.
        opacity: visible ? 1 : 0.25,
        transform: visible ? "none" : "translate3d(0, 12px, 0) scale(0.995)",
        transition: `opacity 0.45s ease ${delay}ms, transform 0.55s cubic-bezier(0.16,1,0.3,1) ${delay}ms`,
        willChange: visible ? "auto" : "opacity, transform",
      }}
    >
      {children}
    </div>
  );
}

function Magnetic({ children, strength = 16, className = "" }) {
  const ref = useRef(null);
  const { reducedMotion } = useApp();
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const onMove = (e) => {
    if (reducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left - rect.width / 2) / rect.width;
    const relY = (e.clientY - rect.top - rect.height / 2) / rect.height;
    setPos({ x: relX * strength, y: relY * strength });
  };
  const onLeave = () => setPos({ x: 0, y: 0 });

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={className}
      style={{
        transform: `translate(${pos.x}px, ${pos.y}px)`,
        transition: pos.x === 0 && pos.y === 0 ? "transform 0.5s cubic-bezier(0.16,1,0.3,1)" : "transform 0.1s linear",
        display: "inline-block",
      }}
    >
      {children}
    </div>
  );
}

/* ============================================================
   MESH BACKGROUND — animated only in dark mode; calm and
   static in light mode, per the brief
   ============================================================ */
function MeshBackground({ variant = "hero" }) {
  // Three blurred, moving blobs are the most expensive thing on the page.
  // No reason for them to keep moving once the hero has scrolled away.
  const meshRef = usePauseOffscreen();
  const { reducedMotion, theme } = useApp();
  /* The drifting glow used to be switched off in light mode, which left
     the hero completely static — the movement that gives the page its
     life only ever existed at night. It runs in both now, just gentler
     against a light background so it stays a suggestion, not a effect. */
  const animate = !reducedMotion;
  const baseOpacity = theme === "dark" ? 0.42 : 0.38;

  /* Sizes are viewport-relative, not fixed pixels.
     They used to be hard-coded at ~400px, which fills a 390px phone screen
     but is a small dot lost in a 1920px desktop hero — which is exactly
     why the glow was visible on a phone and invisible on a laptop.

     The clamp keeps them sensible at both ends: never smaller than a
     phone screen's worth, never so large on an ultrawide that the colours
     merge into one flat wash. */
  const blobs =
    variant === "hero"
      ? [
          { color: "#FF4522", top: "-14%", left: "4%",  size: "clamp(300px, 34vw, 520px)", delay: "0s",   dur: "11s" },
          { color: "#12B3A0", top: "2%",   left: "48%", size: "clamp(280px, 30vw, 470px)", delay: "-3.5s", dur: "13s" },
          { color: "#6E5BFF", top: "44%",  left: "16%", size: "clamp(260px, 27vw, 430px)", delay: "-7s",  dur: "16s" },
        ]
      : [
          { color: "#FF4522", top: "6%",  left: "62%", size: "clamp(200px, 30vw, 420px)", delay: "0s",  dur: "15s" },
          { color: "#12B3A0", top: "55%", left: "4%",  size: "clamp(180px, 26vw, 360px)", delay: "-6s", dur: "18s" },
        ];
  return (
    /* The glow used to run edge to edge of the browser window while every
       other element on the page is held inside a centred container — so
       it read as colour escaping the layout rather than sitting behind
       it. Fading it out towards the sides keeps it inside the page's own
       margins without a hard cut-off line. */
    <div
      ref={meshRef}
      className="absolute inset-0 overflow-hidden pointer-events-none"
      aria-hidden="true"
      style={{
        contain: "paint",
        WebkitMaskImage: "radial-gradient(120% 100% at 50% 40%, #000 45%, transparent 88%)",
        maskImage: "radial-gradient(120% 100% at 50% 40%, #000 45%, transparent 88%)",
      }}
    >
      {blobs.map((b, i) => (
        <span
          key={i}
          className={animate ? "mesh-blob" : ""}
          style={{
            position: "absolute",
            top: b.top,
            left: b.left,
            width: b.size,
            height: b.size,
            background: b.color,
            borderRadius: "50%",
            /* Blur cost scales with the square of the radius, and these
               three blobs are also moving — so the browser re-blurs them
               every frame. A CSS variable lets the phone use a much
               smaller radius without changing anything on desktop. */
            filter: "blur(var(--mesh-blur, 48px))",
            opacity: baseOpacity,
            animationDuration: b.dur,
            animationDelay: b.delay,
            // Promote each blob to its own GPU layer so its blur is rendered
            // once and cached — scrolling just moves the texture (smooth on mobile).
            willChange: "transform",
            transform: "translateZ(0)",
            backfaceVisibility: "hidden",
          }}
        />
      ))}
      <div className="grain-overlay" />
    </div>
  );
}

/* ============================================================
   GLASS CHIP
   ============================================================ */
function GlassChip({ children, tone = "default", className = "" }) {
  const toneColor = tone === "coral" ? "var(--coral)" : tone === "teal" ? "var(--teal)" : "var(--fg)";
  return (
    <span
      className={`glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-num ${className}`}
      style={{ color: toneColor, letterSpacing: "0.03em" }}
    >
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: toneColor, display: "inline-block" }} />
      {children}
    </span>
  );
}

/* ============================================================
   SEGMENTED TOGGLE — light/dark
   ============================================================ */
function SegmentedToggle() {
  const { theme, setTheme } = useApp();
  const isDark = theme === "dark";
  return (
    <div className="glass relative flex items-center rounded-full p-1" style={{ width: 64, height: 34 }}>
      <span
        className="absolute rounded-full"
        style={{
          width: 26,
          height: 26,
          top: 4,
          left: isDark ? 34 : 4,
          background: "var(--fg)",
          transition: "left 0.35s cubic-bezier(0.2,0.9,0.2,1)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
        }}
      />
      <button onClick={() => setTheme("light")} className="relative z-10 flex-1 flex items-center justify-center tap-scale" aria-label="Light mode" style={{ color: !isDark ? "var(--bg)" : "var(--fg-muted)" }}>
        <Sun className="w-3.5 h-3.5" />
      </button>
      <button onClick={() => setTheme("dark")} className="relative z-10 flex-1 flex items-center justify-center tap-scale" aria-label="Dark mode" style={{ color: isDark ? "var(--bg)" : "var(--fg-muted)" }}>
        <Moon className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/* Placeholder icons shown when a product has no photo yet.
   Lucide has no trousers/underwear glyphs, so those two are drawn
   here by hand in the same 24px stroked line style. */
function IconFor({ type, className, style }) {
  const stroke = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  if (type === "shoe") return <Footprints className={className} style={style} />;
  if (type === "pants") {
    return (
      <svg className={className} style={style} {...stroke} xmlns="http://www.w3.org/2000/svg">
        <path d="M6.5 3h11l1 18h-4.5L12 10l-2 11H5.5z" />
        <path d="M6.5 6.5h11" />
      </svg>
    );
  }
  if (type === "underwear") {
    return (
      <svg className={className} style={style} {...stroke} xmlns="http://www.w3.org/2000/svg">
        <path d="M4 8h16v2.5c0 4-3.4 5.5-5.2 8.5h-1.4C12 15 12 15 12 15s0 0-1.4 4H9.2C7.4 16 4 14.5 4 10.5z" />
        <path d="M4 8h16" />
      </svg>
    );
  }
  if (type === "accessory") {
    return (
      <svg className={className} style={style} {...stroke} xmlns="http://www.w3.org/2000/svg">
        <path d="M3.5 16.5c0-4.7 3.8-8.5 8.5-8.5s8.5 3.8 8.5 8.5" />
        <path d="M2 16.5h16.5a2.5 2.5 0 0 1 0 5H4a2 2 0 0 1-2-2z" />
        <path d="M12 8V5.5" />
      </svg>
    );
  }
  if (type === "shirt-button") {
    return (
      <svg className={className} style={style} {...stroke} xmlns="http://www.w3.org/2000/svg">
        <path d="M8.5 2 12 5.5 15.5 2l4.9 1.6a2 2 0 0 1 1.3 2.2l-.6 3.4a1 1 0 0 1-1 .8H18v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V10H3.9a1 1 0 0 1-1-.8l-.6-3.4a2 2 0 0 1 1.3-2.2z" />
        <path d="M12 8v13" />
      </svg>
    );
  }
  return <Shirt className={className} style={style} />;
}

// Keep in sync with iconForCategory() in functions/_shared/util.js
function iconForCategory(category) {
  if (category === "shoes" || category === "slippers") return "shoe";
  if (category === "shirts" || category === "oldmoney") return "shirt-button";
  if (category === "underwear") return "underwear";
  if (category === "accessories") return "accessory";
  if (category === "jeans" || category === "pants" || category === "shorts") return "pants";
  return "shirt";
}

/* ============================================================
   LOGO MARK — the real Kanaan Shop wordmark. "compact" (just
   the KANAAN + SHOP lockup) is used in tight nav spaces, "full"
   (includes the MEN'S FASHION WEAR line) where there's more
   room to breathe, like the footer. The PNG is monochrome, so
   dark mode flips it with a CSS filter instead of needing a
   second asset.
   ============================================================ */
/* ============================================================
   ANIMATED SPLASH — حصري للتطبيق (أندرويد/آيفون).

   ليش هيك وليش مش animation نيتف: شاشة الإقلاع النيتف بأندرويد لازم
   تكون صورة ثابتة — هاد قيد من النظام نفسو، لأنها بتترسم قبل ما
   التطبيق يشتغل أصلاً. فبدل ما نحارب القيد، منخليها ثابتة وقصيرة
   جداً وبـ *نفس لون الخلفية بالضبط*، وبعدها هالشاشة (HTML عادي)
   بتتسلّم بسلاسة — المستخدم بيشوف انتقال واحد متواصل، مش شاشتين.

   الحركة: توهج كورال بيتنفّس من الوسط، الشعار بيطلع بحركة مرنة
   (overshoot خفيف)، حلقة بتتمدد وبتختفي، لمعة بتمر عالشعار،
   والتاغلاين بيفرد حروفو — وبالآخر الشاشة كلها بتتلاشى وبتكبر شوي،
   وكأن التطبيق فتح من ورا الشعار.
   ============================================================ */
const SPLASH_TOTAL_MS = 1650;

function AnimatedSplash({ onDone }) {
  const { reducedMotion } = useApp();

  useEffect(() => {
    // مين مطفّي الحركة من إعدادات جهازو ما منجبرو يستنى — منختصرها
    const t = setTimeout(onDone, reducedMotion ? 350 : SPLASH_TOTAL_MS);
    return () => clearTimeout(t);
  }, [reducedMotion, onDone]);

  return (
    <div className="splash-root" aria-hidden="true">
      <div className="splash-glow" />
      <div className="splash-ring" />
      <div className="splash-logo-wrap">
        <img src={LOGO_COMPACT} alt="" className="splash-logo" />
        <span className="splash-sheen" />
      </div>
      <div className="splash-tagline">MEN'S FASHION WEAR</div>
    </div>
  );
}

function LogoMark({ variant = "compact", className = "", festive = false }) {
  const [ok, setOk] = useState(true);
  const src = variant === "full" ? LOGO_FULL : LOGO_COMPACT;

  if (!ok) {
    return (
      <span className="rounded-xl flex items-center justify-center font-display font-bold w-8 h-8" style={{ background: "linear-gradient(135deg, var(--coral), #ff7a52)", color: "#141414" }}>
        K
      </span>
    );
  }

  const img = (
    <img
      src={src}
      alt={STORE_NAME}
      // its shape, so the space is kept before it's drawn (nothing moves when it arrives)
      width={variant === "full" ? 760 : 640}
      height={variant === "full" ? 202 : 100}
      decoding="async"
      className={className}
      style={{ objectFit: "contain", filter: "var(--logo-filter)" }}
      onError={() => setOk(false)}
    />
  );
  // the header's logo is alive: its letters come apart and back (and wear the season, 10 Dec → 2 Jan)
  return variant === "compact" && festive ? <LogoShow src={src} season={festiveNow()}>{img}</LogoShow> : img;
}

/* ============================================================
   LIKE BUTTON — small glass heart, reusable on cards + detail
   ============================================================ */
function LikeButton({ liked, onToggle, size = "sm" }) {
  const dim = size === "lg" ? 40 : 32;
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="glass rounded-full flex items-center justify-center tap-scale"
      style={{ width: dim, height: dim }}
      aria-label={liked ? "Remove from favorites" : "Add to favorites"}
    >
      <Heart className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} fill={liked ? "var(--coral)" : "none"} style={{ color: liked ? "var(--coral)" : "var(--fg-muted)" }} />
    </button>
  );
}

/* ============================================================
   SWATCH ART
   ============================================================ */
function productImageSrc(image) {
  if (!image) return null;
  const v = String(image).trim();
  if (!v) return null;
  // Full URL, or an absolute path like /img/... (served from R2), is used as-is.
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith("/")) return `${apiBase}${v}`;
  return `${apiBase}/products/${v.replace(/^\/+/, "")}`;
}

// A product's photos, normalized to a clean array of usable image URLs.
// Accepts an array, or a single comma-separated string (from the sheet).
/* A product's photos, normalized to [{ url, color }].
   Accepts the new color-tagged format, a plain array, or a legacy
   comma-separated string — so old and new products both work. */
function getImageList(product) {
  const raw = product.images != null ? product.images : product.image;
  let list = [];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === "string") list = raw.split(",");
  return list
    .map((x) => (typeof x === "string" ? { url: productImageSrc(x), color: null } : { url: productImageSrc(x.url), color: x.color || null }))
    .filter((x) => x.url);
}

// Photos for a specific color. If none are tagged with that color, fall back
// to the untagged ones (or all of them) so the gallery is never empty.
function getImagesForColor(product, colorKey) {
  const all = getImageList(product);
  if (!colorKey || all.length === 0) return all;
  const matching = all.filter((x) => x.color === colorKey);
  if (matching.length > 0) return matching;
  const untagged = all.filter((x) => !x.color);
  return untagged.length > 0 ? untagged : all;
}

/* Every photo of a piece, colour by colour in the piece's own colour order
   (the product page's gallery shows them all — the owner's ask, 8 Nov 2026:
   a shopper sees every colour without tapping each one); photos with no
   colour come last. Each keeps its colour, so the gallery can tell which
   colour a photo shows. */
function galleryImages(product) {
  const all = getImageList(product);
  const order = product.colors || [];
  const tagged = (x) => x.color && order.includes(x.color);
  const out = [];
  for (const c of order) for (const x of all) if (x.color === c) out.push(x);
  for (const x of all) if (!tagged(x)) out.push(x);
  return out;
}

/* A piece about to be opened (the mouse on its card, a finger touching it): its first photo, full size, starts
   coming now — by the time the page opens, it's usually here. Once per piece, never more than that: a phone's
   data isn't spent on pieces nobody reached for. */
/* A card tapped: its photo grows into the product page's big photo (the owner's choice, 9 Nov 2026), with the
   browser's own view transitions (Chrome, Edge, Samsung Internet, Safari 18+). The page opens instantly
   underneath; elsewhere, with reduced motion, or from anything but a card, it simply opens as before. The page's
   own rise-in is held for that moment (.vt-morph) so the photo lands where it stays. */
let morphNav = false; // the next page opens by the photo growing into it: no rise-in of its own (PageTransition)
function morphOpen(fromEl, go) {
  const can = !!fromEl && typeof document !== "undefined" && typeof document.startViewTransition === "function"
    && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (!can) { go(); return; }
  const root = document.documentElement;
  try {
    // a card on a product page (Complete the look): that page's own big photo gives up the name for the moment
    document.querySelectorAll("[data-gallery-photo]").forEach((el) => { if (el !== fromEl) el.style.viewTransitionName = "none"; });
    fromEl.style.viewTransitionName = "kanaan-photo";
    root.classList.add("vt-morph");
    const t = document.startViewTransition(async () => {
      morphNav = true;
      go();
      // the new page is drawn in the next turn (Preact draws after the current task); wait for it
      await new Promise((r) => setTimeout(r, 0));
    });
    const done = () => { root.classList.remove("vt-morph"); try { fromEl.style.viewTransitionName = ""; } catch { /* gone */ } };
    t.finished.then(done, done);
  } catch {
    root.classList.remove("vt-morph");
    go();
  }
}

const warmed = new Set();
function warmProduct(product) {
  if (!product || warmed.has(product.id)) return;
  warmed.add(product.id);
  const first = galleryImages(product)[0];
  if (first && first.url) { const im = new Image(); im.decoding = "async"; im.src = bigUrlFor(first.url); }
}

/* Uploaded photos are stored twice — the full image and a smaller copy
   with "-thumb" before the extension. Grid cards show up to 12 images at
   once, so pulling the small one there is the difference between a page
   that loads instantly on mobile data and one that crawls.

   Products uploaded before thumbnails existed simply don't have one; the
   <img> onError below falls back to the full image, so nothing breaks. */
function thumbUrlFor(url) {
  const cdn = resizedPhoto(url, 480, 75);
  if (cdn) return cdn;
  const u = String(url || "");
  if (!u.startsWith("/img/")) return ""; // external or missing — no thumb to guess at
  const dot = u.lastIndexOf(".");
  if (dot <= 0) return "";
  return `${u.slice(0, dot)}-thumb${u.slice(dot)}`;
}
/* The big photo (the product page): 1000 px wide is sharp on a phone's screen and a computer's half-page. */
function bigUrlFor(url) {
  return resizedPhoto(url, 1000, 80) || url;
}
/* An <img> showing a resized photo: if that ever fails, the original photo itself */
const photoFallback = (full) => (e) => {
  const el = e.currentTarget;
  if (full && el.src !== new URL(full, location.href).href) el.src = full;
};

/* Cloudflare resizes the shop's photos on the way out (Images → Transformations, switched on 9 Nov 2026 — the
   owner's choice): the width the screen needs, as AVIF or WebP when the browser takes them — a card's photo is
   about 20 KB instead of 350. Each size of a photo is made once and cached. Past the free 5,000 a month, or on any
   error, Cloudflare sends the original photo instead (onerror=redirect), so nothing breaks. Two sizes only (480
   for cards, thumbnails and the 3D tags; 1000 for the product page), so a photo counts twice at most. Only on the
   live shop and in the apps (which load from it): a local preview has no /cdn-cgi. functions/_shared/ssr.js
   writes the very same addresses into the pages, so a photo is fetched once. */
const PHOTO_CDN = (() => {
  if (isNativeApp) return true;
  try { return /(^|\.)kanaanshop\.com$/.test(window.location.hostname); } catch { return false; }
})();
function resizedPhoto(url, width, quality) {
  if (!PHOTO_CDN) return "";
  const u = String(url || "");
  const m = u.match(/^(?:https:\/\/(?:www\.)?kanaanshop\.com)?(\/img\/[^?#]+)$/);
  if (!m || /-thumb\.[a-z0-9]+$/i.test(m[1])) return "";
  return `${isNativeApp ? SITE_URL : ""}/cdn-cgi/image/width=${width},quality=${quality},format=auto,fit=scale-down,onerror=redirect${m[1]}`;
}

function getImages(product) {
  return getImageList(product).map((x) => x.url);
}

/* ---------- stock helpers ----------
   product.tracked is true only when the owner entered quantities.
   Untracked products behave exactly as before: always available. */
function stockFor(product, colorKey, size) {
  if (!product || !product.tracked || !product.stock) return Infinity;
  return product.stock[`${colorKey}|${size}`] || 0;
}
function colorHasStock(product, colorKey) {
  if (!product || !product.tracked || !product.stock) return true;
  return product.sizes.some((s) => stockFor(product, colorKey, s) > 0);
}
function productHasStock(product) {
  if (!product || !product.tracked || !product.stock) return true;
  return product.colors.some((c) => colorHasStock(product, c));
}

function SoldOutBadge() {
  return (
    <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <span
        className="rounded-full px-4 py-1.5 font-num text-sm"
        style={{ background: "rgba(18,18,24,0.82)", color: "#fff", letterSpacing: "0.05em", backdropFilter: "blur(2px)" }}
      >
        Sold out
      </span>
    </div>
  );
}

/* One photo on a card: the shimmer until it decodes, the small copy (falling back to the full photo if a small
   copy is missing), then nothing at all if even that fails (the card's colours show instead). */
function CardPhoto({ full, alt, eager, hint, onFail }) {
  const [loaded, setLoaded] = useState(false);
  const [useFull, setUseFull] = useState(false);
  const small = thumbUrlFor(full) || full;
  const src = useFull ? full : small;
  return (
    <>
      {!loaded && <span className="skeleton" aria-hidden="true" />}
      <img
        src={src}
        alt={alt}
        loading={eager ? undefined : "lazy"}
        decoding="async"
        key={src}
        draggable={false}
        className={`absolute inset-0 w-full h-full ph-img${loaded ? " is-loaded photo-settle" : ""}${hint ? " swipe-hint" : ""}`}
        style={{ objectFit: "cover" }}
        onLoad={() => setLoaded(true)}
        onError={() => { if (!useFull && small !== full) setUseFull(true); else if (onFail) onFail(); }}
      />
    </>
  );
}

/* A card's photos (since 9 Nov 2026, the owner's choice: flick through them on the card). They sit side by side
   in a strip that follows the finger and snaps to each photo — the phone's own scrolling, so it's as smooth as
   the page — first the photo the card opens on, then the others colour by colour. Only the photo showing and the
   ones either side of it are loaded, and the neighbours only once the card is touched or pointed at. A computer
   gets arrows on hover. The colour of the photo showing is reported to the card (its dots underneath light up),
   and a dot tapped there brings that colour's photo (`jump`). */
function SwatchPanel({ product, big, liked, onToggleLike, forceSoldOut, swipeable, jump, onShowColor }) {
  const c1 = COLORS[product.colors[0]]?.hex || "#141414";
  const c2 = COLORS[product.colors[1]]?.hex || c1;
  const [imgOk, setImgOk] = useState(true);

  const shots = useMemo(() => {
    const first = getImageList(product)[0];
    if (!first) return [];
    return [first, ...galleryImages(product).filter((x) => x.url !== first.url)];
  }, [product]);
  const canSwipe = !!swipeable && !big && shots.length > 1;
  const [idx, setIdx] = useState(0);
  const idxRef = useRef(0);
  const [armed, setArmed] = useState(false);
  const seen = useRef(new Set([0]));
  const [hinted, setHinted] = useState(false);
  const hintRef = useRef(null);
  const strip = useRef(null);

  // The nudge plays once, on the first card to reach the screen — enough to teach the gesture.
  useEffect(() => {
    if (!canSwipe || hinted) return;
    const el = hintRef.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setHinted(true); obs.disconnect(); }
    }, { threshold: 0.6 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [canSwipe, hinted]);

  const reduced = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goTo = (i) => {
    const el = strip.current;
    if (!el) return;
    const n = Math.max(0, Math.min(shots.length - 1, i));
    setArmed(true);
    el.scrollTo({ left: n * el.clientWidth, behavior: reduced() ? "auto" : "smooth" });
  };
  const onScroll = () => {
    const el = strip.current;
    if (!el) return;
    const i = Math.max(0, Math.min(shots.length - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
    if (i !== idxRef.current) {
      idxRef.current = i;
      seen.current.add(i);
      setIdx(i);
      setHinted(true);
    }
  };

  // a colour dot tapped under the card: that colour's first photo
  useEffect(() => {
    if (!jump || !canSwipe) return;
    const i = shots.findIndex((x) => x.color === jump.key);
    if (i >= 0) goTo(i);
  }, [jump && jump.n]); // eslint-disable-line react-hooks/exhaustive-deps
  // the colour showing, for the card's dots
  useEffect(() => {
    if (onShowColor) onShowColor(canSwipe ? (shots[idx] && shots[idx].color) || null : null);
  }, [idx, canSwipe]); // eslint-disable-line react-hooks/exhaustive-deps

  const fullSrc = shots[0] ? shots[0].url : null;
  return (
    <div
      ref={hintRef}
      className="relative w-full flex items-center justify-center overflow-hidden"
      data-card-photo=""
      style={{
        aspectRatio: "4/5",
        borderRadius: big ? "28px" : "20px",
        background: `radial-gradient(120% 120% at 15% 15%, ${c1} 0%, transparent 55%), radial-gradient(120% 120% at 85% 85%, ${c2} 0%, transparent 55%), #1A1A1E`,
      }}
      onPointerEnter={canSwipe ? () => setArmed(true) : undefined}
      onTouchStart={canSwipe ? () => setArmed(true) : undefined}
    >
      {fullSrc && imgOk ? (
        canSwipe ? (
          <div ref={strip} className="card-strip" onScroll={onScroll} data-testid="card-strip">
            {shots.map((x, i) => (
              <div key={`${x.url}-${i}`} className="card-slide" aria-hidden={i === idx ? undefined : "true"}>
                {(i === 0 || seen.current.has(i) || (armed && Math.abs(i - idx) <= 1)) && (
                  <CardPhoto full={x.url} alt={i === 0 ? product.name : ""} eager={i > 0} hint={i === 0 && hinted && idx === 0} onFail={i === 0 ? () => setImgOk(false) : undefined} />
                )}
              </div>
            ))}
          </div>
        ) : (
          <CardPhoto full={big ? fullSrc : fullSrc} alt={product.name} onFail={() => setImgOk(false)} />
        )
      ) : (
        <>
          <div className="grain-overlay" style={{ opacity: 0.05 }} />
          <IconFor type={product.icon || iconForCategory(product.category)} className={big ? "w-24 h-24" : "w-12 h-12"} style={{ color: "rgba(255,255,255,0.5)" }} />
        </>
      )}
      {product.badge && (
        <div className="absolute top-3 right-3 pointer-events-none">
          <GlassChip tone={product.badge === "sale" ? "coral" : "teal"}>
            {product.badge === "sale" ? `−${product.discount}%` : "New"}
          </GlassChip>
        </div>
      )}
      {/* Arrows (a computer, on hover) and dots only where there's more than one photo. */}
      {canSwipe && imgOk && (
        <>
          {idx > 0 && (
            <button
              type="button"
              className="card-arrow card-arrow-left"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); goTo(idx - 1); }}
              aria-label="Previous photo"
            >
              <ChevronDown className="w-4 h-4" style={{ transform: "rotate(90deg)" }} />
            </button>
          )}
          {idx < shots.length - 1 && (
            <button
              type="button"
              className="card-arrow card-arrow-right"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); goTo(idx + 1); }}
              aria-label="Next photo"
            >
              <ChevronDown className="w-4 h-4" style={{ transform: "rotate(-90deg)" }} />
            </button>
          )}
          {shots.length <= 8 ? (
            <div className="card-dots" aria-hidden="true">
              {shots.map((_, i) => (
                <span key={i} className={`card-dot${i === idx ? " is-active" : ""}`} />
              ))}
            </div>
          ) : (
            <div className="card-count font-num" aria-hidden="true">{idx + 1}/{shots.length}</div>
          )}
        </>
      )}
      {(forceSoldOut || product.soldOut) && <SoldOutBadge />}
      {onToggleLike && (
        <div className="absolute top-3 left-3">
          <LikeButton liked={liked} onToggle={onToggleLike} />
        </div>
      )}
    </div>
  );
}

/* ============================================================
   PRODUCT GALLERY — main image + thumbnails (product page).
   Falls back to the mesh art when a product has no photos, so
   the look is identical to before for image-less products.
   ============================================================ */
function ProductGallery({ product, liked, onToggleLike, activeColor, onColor }) {
  // Every colour's photos, one colour after another (galleryImages). A
  // colour tapped below jumps to its first photo; swiping on to another
  // colour's photos picks that colour (as a tap on it would) — so the photo
  // and the chosen colour always agree.
  const shots = useMemo(() => galleryImages(product), [product]);
  const images = useMemo(() => shots.map((x) => x.url), [shots]);
  const many = new Set(shots.map((x) => x.color).filter(Boolean)).size > 1;
  // the big photo, sharp: once it's in, the full size of the photos either side is fetched quietly (a swipe or a
  // colour tapped then shows its photo at once) — not every photo of the piece up front: a piece in six colours
  // was two megabytes before anything was tapped, on a phone's data
  const [sharp, setSharp] = useState({});

  const c1 = COLORS[activeColor]?.hex || COLORS[product.colors[0]]?.hex || "#141414";
  const c2 = COLORS[product.colors[1]]?.hex || c1;
  const [active, setActive] = useState(0);
  const [broken, setBroken] = useState({});
  const [viewer, setViewer] = useState(null); // the photo open full screen
  const touchX = useRef(null);

  // full screen: a step in the browser's history, so the way back (Android's button, a swipe) closes the photos first
  const openViewer = (k) => {
    insight("photo", { id: product.id, q: k + 1, c: activeColor || "" });
    try { window.history.pushState({ ...(window.history.state || {}), depth: (window.history.state?.depth || 0) + 1, viewer: 1 }, ""); } catch { /* fine */ }
    setViewer(k);
  };
  const closeViewer = (fromBack) => {
    setViewer(null);
    if (!fromBack) { try { if (window.history.state && window.history.state.viewer) window.history.back(); } catch { /* fine */ } }
  };

  // A new piece: its first photo. A colour chosen (a tap on its swatch):
  // that colour's first photo — unless the photo showing is already of it
  // (the colour was chosen by swiping to it).
  const shownColor = useRef(null);
  useEffect(() => { setActive(Math.max(0, shots.findIndex((x) => x.color === activeColor))); shownColor.current = activeColor; }, [product.id]); // eslint-disable-line
  useEffect(() => {
    if (!activeColor || shownColor.current === activeColor) return;
    const at = shots.findIndex((x) => x.color === activeColor);
    if (at >= 0) { setActive(at); shownColor.current = activeColor; }
  }, [activeColor, shots]);

  const idx = Math.min(active, Math.max(0, images.length - 1));
  const activeSrc = images[idx] && !broken[images[idx]] ? images[idx] : null;
  const photoColor = shots[idx] ? shots[idx].color : null;
  useEffect(() => {
    if (!activeSrc || !sharp[activeSrc] || images.length < 2) return undefined;
    const t = setTimeout(() => {
      for (const k of [idx + 1, idx - 1]) { const u = images[(k + images.length) % images.length]; if (u && !sharp[u]) { const im = new Image(); im.decoding = "async"; im.src = bigUrlFor(u); } }
    }, 250);
    return () => clearTimeout(t);
  }, [activeSrc, sharp[activeSrc]]); // eslint-disable-line react-hooks/exhaustive-deps
  // a photo of another colour reached by swiping or a thumbnail: that colour is the one chosen now
  const show = (i) => {
    setActive(i);
    const c = shots[i] && shots[i].color;
    if (c && c !== activeColor && onColor) { shownColor.current = c; onColor(c); }
  };
  const go = (dir) => {
    if (images.length < 2) return;
    show((idx + dir + images.length) % images.length);
  };

  return (
    <div className="min-w-0 w-full">
      <div
        className="relative w-full flex items-center justify-center overflow-hidden"
        data-gallery-photo=""
        onClick={() => { if (activeSrc) openViewer(idx); }}
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
        style={{
          aspectRatio: "4/5",
          borderRadius: "28px",
          background: `radial-gradient(120% 120% at 15% 15%, ${c1} 0%, transparent 55%), radial-gradient(120% 120% at 85% 85%, ${c2} 0%, transparent 55%), #1A1A1E`,
          cursor: activeSrc ? "zoom-in" : undefined,
          // the card's photo grows into this one (morphOpen)
          viewTransitionName: "kanaan-photo",
        }}
      >
        {activeSrc ? (
          <>
            {/* the small copy first — usually already here from the grid, so the photo is up the moment the page
                opens — and the full size fades in over it as it arrives */}
            {!sharp[activeSrc] && thumbUrlFor(activeSrc) && (
              <img
                key={`s-${activeSrc}`}
                src={thumbUrlFor(activeSrc)}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full"
                style={{ objectFit: "cover" }}
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
            )}
            <img
              key={activeSrc}
              src={bigUrlFor(activeSrc)}
              alt={product.name}
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 w-full h-full kanaan-sharpen pg-in"
              style={{ objectFit: "cover", opacity: sharp[activeSrc] ? 1 : 0 }}
              onLoad={() => setSharp((m) => (m[activeSrc] ? m : { ...m, [activeSrc]: true }))}
              onError={(e) => { if (e.currentTarget.src !== new URL(activeSrc, location.href).href) e.currentTarget.src = activeSrc; else setBroken((b) => ({ ...b, [activeSrc]: true })); }}
            />
          </>
        ) : (
          <>
            <div className="grain-overlay" style={{ opacity: 0.05 }} />
            <IconFor type={product.icon || iconForCategory(product.category)} className="w-24 h-24" style={{ color: "rgba(255,255,255,0.5)" }} />
          </>
        )}
        {/* one short line per photo along the top, a wider gap where the next colour's photos begin: how many there
            are and where you are, without a strip to drag sideways */}
        {images.length > 1 && activeSrc && (
          <div className="pg-bars" data-testid="photo-bars" onClick={(e) => e.stopPropagation()}>
            {images.map((src, i) => broken[src] ? null : (
              <button key={src} type="button" className={`pg-bar ${idx === i ? "is-on" : ""} ${many && i > 0 && shots[i].color !== shots[i - 1].color ? "is-new" : ""}`} onClick={() => show(i)}
                aria-label={`Photo ${i + 1} of ${images.length}${shots[i].color && COLORS[shots[i].color] ? `, ${COLORS[shots[i].color].label}` : ""}`} aria-current={idx === i ? "true" : undefined} data-color={shots[i].color || ""}><i /></button>
            ))}
          </div>
        )}
        {product.badge && (
          <div className={`absolute right-3 ${images.length > 1 ? "top-7" : "top-3"}`}>
            <GlassChip tone={product.badge === "sale" ? "coral" : "teal"}>
              {product.badge === "sale" ? `−${product.discount}%` : "New"}
            </GlassChip>
          </div>
        )}
        {(product.soldOut || !productHasStock(product)) && <SoldOutBadge />}
        <div className={`absolute left-3 ${images.length > 1 ? "top-7" : "top-3"}`}>
          <LikeButton liked={liked} onToggle={onToggleLike} size="lg" />
        </div>
        {/* which colour this photo shows (a piece in more than one colour) */}
        {many && activeSrc && photoColor && COLORS[photoColor] && (
          <div className="absolute bottom-3 left-3 glass rounded-full flex items-center gap-2 pl-1.5 pr-3" style={{ height: 32 }} data-testid="photo-colour">
            <span className="rounded-full" style={{ width: 20, height: 20, background: COLORS[photoColor].hex, boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.12)" }} />
            <span className="font-body text-xs text-fg">{COLORS[photoColor].label}</span>
          </div>
        )}
        {activeSrc && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openViewer(idx); }}
            className="absolute bottom-3 right-3 glass rounded-full flex items-center justify-center tap-scale"
            style={{ width: 40, height: 40 }}
            aria-label="See the photos full screen"
            data-testid="photo-open"
          >
            <Expand className="w-[18px] h-[18px]" style={{ color: "var(--fg)" }} />
          </button>
        )}
      </div>
      {viewer !== null && (
        <PhotoViewer images={images.filter((u) => !broken[u])} start={Math.max(0, images.filter((u) => !broken[u]).indexOf(images[viewer]))} name={product.name} onClose={closeViewer} />
      )}

      {images.length > 1 && (
        <div className="hidden md:flex flex-wrap gap-2 mt-3 max-w-full" data-testid="photo-thumbs">
          {images.map((src, i) =>
            broken[src] ? null : (
              <button
                key={src}
                onClick={() => show(i)}
                className="relative flex-shrink-0 rounded-xl overflow-hidden tap-scale"
                style={{
                  width: 64, height: 80,
                  border: idx === i ? "2px solid var(--coral)" : "1px solid var(--border)",
                  // a little more room before each new colour's photos
                  marginLeft: many && i > 0 && shots[i].color !== shots[i - 1].color ? 8 : 0,
                }}
                aria-label={`Photo ${i + 1}${shots[i].color && COLORS[shots[i].color] ? `, ${COLORS[shots[i].color].label}` : ""}`}
                data-color={shots[i].color || ""}
              >
                {/* the small copy (a thumbnail doesn't need the full photo) */}
                <img
                  src={thumbUrlFor(src) || src}
                  alt=""
                  decoding="async"
                  className="w-full h-full"
                  style={{ objectFit: "cover" }}
                  onError={(e) => { if (e.currentTarget.src !== new URL(src, location.href).href) e.currentTarget.src = src; else setBroken((b) => ({ ...b, [src]: true })); }}
                />
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   PRODUCT CARD
   ============================================================ */
/* Memoised. The homepage renders twelve of these, each with its own
   state, observers and image loading — re-rendering the lot because the
   cart drawer opened is work the phone can't spare.

   The onToggleLike prop now takes the product id rather than being a
   pre-bound closure created inline at the call site, which is what
   makes the props stable enough for memo to actually hold. */
// A single shared no-op, so "no like button here" doesn't create a new
// function — and defeat memo — on every render.
const NOOP = () => {};

const ProductCard = memo(function ProductCard({ product, onOpen, liked, onToggleLike }) {
  const isOut = product.soldOut || !productHasStock(product);
  const tiltRef = useCardTilt();
  // a few words when it matters: the last one in the shopper's own size, or only a few left at all
  const mySizes = useMySizes();
  let scarce = null;
  if (!isOut && product.tracked && product.stock) {
    const mine = mySizeFor(product, mySizes);
    const mineLeft = mine ? product.colors.reduce((a, c) => a + Math.max(0, stockFor(product, c, mine)), 0) : 0;
    const left = Object.values(product.stock).reduce((a, n) => a + Math.max(0, Number(n) || 0), 0);
    if (mine && mineLeft === 1) scarce = `Last one in ${mine}`;
    else if (left > 0 && left <= 3) scarce = `Only ${left} left`;
  }
  // Bound here, once per card, instead of a fresh arrow at every call site
  // on every parent render.
  const handleToggle = useCallback(() => onToggleLike(product.id), [onToggleLike, product.id]);
  const quickAdd = useContext(QuickAddCtx);
  // the colour of the photo showing on the card, and a dot tapped to show a colour's photo
  const [shownColor, setShownColor] = useState(null);
  const [jump, setJump] = useState(null);
  const photoColors = useMemo(() => new Set(getImageList(product).map((x) => x.color).filter(Boolean)), [product]);
  return (
    <button onClick={(e) => onOpen(product, e.currentTarget.querySelector("[data-card-photo]"))} onPointerEnter={() => warmProduct(product)} onTouchStart={() => warmProduct(product)} onFocus={() => warmProduct(product)} className="text-left group focus:outline-none w-full" data-product-card={product.id}>
      <div
        ref={tiltRef}
        className="card-tilt relative"
        style={{ opacity: isOut ? 0.7 : 1 }}
      >
        <SwatchPanel product={product} liked={liked} onToggleLike={handleToggle} forceSoldOut={isOut} swipeable jump={jump} onShowColor={setShownColor} />
        {quickAdd && !isOut && <QuickAddButton product={product} onOpen={quickAdd} />}
      </div>
      <div className="mt-3.5 space-y-1">
        <p className="font-body font-medium text-fg text-sm">{product.name}</p>
        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
          {isOut ? (
            <span className="font-num text-muted text-base">Sold out</span>
          ) : product.discount > 0 ? (
            <>
              <span className="font-num text-coral text-base">{money(effectivePrice(product))}</span>
              <span className="font-num text-muted text-xs line-through">{money(product.price)}</span>
            </>
          ) : (
            <span className="font-num text-fg text-base">{money(product.price)}</span>
          )}
          {scarce && <span className="font-body text-[11px] font-medium" style={{ color: "var(--coral-text)" }} data-testid="card-scarce">{scarce}</span>}
        </div>
        <div className="flex items-center gap-1 pt-1">
          {product.colors.map((key) => (
            photoColors.has(key) && photoColors.size > 1 ? (
              // a colour with its own photos: tapping it shows that colour on the card (the ring = the colour showing)
              <span
                key={key}
                role="button"
                tabIndex={-1}
                className={`card-swatch${shownColor === key ? " is-on" : ""}`}
                aria-label={`Show ${COLORS[key]?.label || key}`}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setJump((j) => ({ key, n: (j ? j.n : 0) + 1 })); }}
              >
                <span className="w-3 h-3 rounded-full border block" style={{ background: swatchBackground(key), borderColor: "var(--border)" }} />
              </span>
            ) : (
              <span key={key} className="w-3 h-3 rounded-full border" style={{ background: swatchBackground(key), borderColor: "var(--border)" }} />
            )
          ))}
          <CardStars reviews={product.reviews} />
        </div>
      </div>
    </button>
  );
});

/* Quick add (since 9 Nov 2026, the owner's choice): the round + on a card's photo opens the size sheet right
   there (SizeSheet, the same one the product page uses), and the piece goes in the bag without leaving the
   grid — a small note says so, with a way to the bag. */
const QuickAddCtx = createContext(null);
function QuickAddButton({ product, onOpen }) {
  return (
    <button
      type="button"
      className="quick-add glass tap-scale"
      aria-label={`Quick add ${product.name}`}
      data-testid="quick-add"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); hapticLight(); onOpen(product); }}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <Plus className="w-4 h-4" />
    </button>
  );
}
function QuickAddSheet({ product, onClose, addToCart }) {
  const firstColor = product.colors.find((c) => colorHasStock(product, c)) || product.colors[0];
  const [color, setColor] = useState(firstColor);
  const [size, setSize] = useState(() => {
    const left = product.sizes.filter((s) => stockFor(product, firstColor, s) > 0);
    return product.sizes.length === 1 && left.length === 1 ? left[0] : null;
  });
  const [qty, setQty] = useState(1);
  const [guide, setGuide] = useState(false);
  const pickColor = (key) => { setColor(key); if (size && stockFor(product, key, size) <= 0) setSize(null); setQty(1); };
  return (
    <>
      <SizeSheet
        product={product}
        color={color}
        onColor={pickColor}
        size={size}
        onSize={setSize}
        qty={qty}
        setQty={setQty}
        onAdd={() => { const s = size, c = color, q = qty; onClose(); setTimeout(() => addToCart(product, s, c, COLORS[c]?.label || c, q, { stay: true }), 170); }}
        onClose={onClose}
        onSizeGuide={() => setGuide(true)}
      />
      {guide && <SizeGuideModal category={product.category} onClose={() => setGuide(false)} />}
    </>
  );
}
/* "Added to your bag" — the note after a quick add: the piece, its size and colour, and "View bag". */
function AddedNote({ item, onView, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3800); return () => clearTimeout(t); }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  const img = getImagesForColor(item.product, item.colorKey)[0]?.url;
  return (
    <div className="added-note glass" role="status" data-testid="added-note" style={{ bottom: isNativeApp ? "calc(96px + env(safe-area-inset-bottom, 0px))" : "calc(18px + env(safe-area-inset-bottom, 0px))" }}>
      {img ? <img src={thumbUrlFor(img) || img} alt="" className="added-note-img" onError={photoFallback(img)} /> : <span className="added-note-img" />}
      <div className="min-w-0 flex-1">
        <p className="font-body text-sm font-medium leading-tight flex items-center gap-1.5"><Check className="w-3.5 h-3.5" style={{ color: "var(--teal-text)" }} /> Added to your bag</p>
        <p className="font-body text-xs text-muted truncate mt-0.5">{item.product.name} · {item.size}{item.colorLabel ? ` · ${item.colorLabel}` : ""}</p>
      </div>
      <button type="button" onClick={onView} className="added-note-btn tap-scale">View bag</button>
    </div>
  );
}

/* ============================================================
   SEARCH OVERLAY
   ------------------------------------------------------------
   Opens from the header (or ⌘K / Ctrl-K). Filters as you type across
   product names, categories and colours, and shows real thumbnails so
   you recognise the piece before you click. Arrow keys + Enter work
   on desktop; it's a full-height sheet on a phone.
   ============================================================ */
function scoreProduct(product, q) {
  const name = product.name.toLowerCase();
  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (name.includes(q)) return 60;

  const category = (CATEGORIES.find((c) => c.id === product.category)?.label || "").toLowerCase();
  const colorNames = (product.colors || []).map((k) => (COLORS[k]?.label || k).toLowerCase());
  const sub = String(product.subcategory || "").toLowerCase();
  const desc = (product.desc || "").toLowerCase();

  // "black shirt", "jeans 32": every word must match somewhere, in any order
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    let total = 0;
    for (const w0 of words) {
      const forms = w0.length > 3 && w0.endsWith("s") ? [w0, w0.slice(0, -1)] : [w0];
      const hit = (t) => forms.some((w) => t.includes(w));
      const sc = hit(name) ? 20 : hit(category) ? 14 : colorNames.some(hit) ? 12 : hit(sub) ? 10 : (product.sizes || []).some((z) => forms.includes(String(z).toLowerCase())) ? 10 : hit(desc) ? 4 : 0;
      if (!sc) return 0;
      total += sc;
    }
    return Math.min(59, total);
  }

  const forms = q.length > 3 && q.endsWith("s") ? [q, q.slice(0, -1)] : [q];
  const hit = (t) => forms.some((w) => t.includes(w));
  if (forms.length > 1 && hit(name)) return 55;
  if (hit(category)) return 40;
  if (colorNames.some(hit)) return 30;
  if (hit(sub)) return 20;

  // last resort: match against the description
  if (hit(desc)) return 10;
  return 0;
}

function SearchOverlay({ open, onClose, products, openProduct, goCatalog, goSale }) {
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);
  // what people look for (counted once they stop typing), for the shop's statistics
  useEffect(() => {
    const t = q.trim();
    if (!open || t.length < 2) return undefined;
    const timer = setTimeout(() => insight("search", { x: t.slice(0, 60), v: results.length }), 1400);
    return () => clearTimeout(timer);
  }, [q, open]);

  useEffect(() => {
    if (open) {
      setQ("");
      setCursor(0);
      // let the sheet mount before focusing, or mobile keyboards misfire
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Don't let the page scroll behind the sheet.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const query = q.trim().toLowerCase();
  const results = useMemo(() => {
    if (!query) return [];
    return products
      .map((p) => ({ p, score: scoreProduct(p, query) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.p);
  }, [query, products]);

  useEffect(() => setCursor(0), [query]);

  if (!open) return null;

  const pick = (p) => {
    onClose();
    openProduct(p);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") { onClose(); return; }
    if (results.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => (c + 1) % results.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => (c - 1 + results.length) % results.length); }
    if (e.key === "Enter") { e.preventDefault(); pick(results[cursor]); }
  };

  return (
    <div className="fixed inset-0 z-50 search-fade" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search the shop">
      <div className="absolute inset-0" style={{ background: "rgba(8,8,12,0.55)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }} />
      <div
        className="relative mx-auto px-4 search-rise"
        style={{ maxWidth: 560, paddingTop: "12vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glass glass-sheen rounded-3xl overflow-hidden" style={{ boxShadow: "0 24px 60px rgba(0,0,0,0.35)" }}>
          <div className="flex items-center gap-3 px-4" style={{ height: 58 }}>
            <Search className="w-5 h-5 text-muted flex-shrink-0" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search for a piece, a colour, a category…"
              className="flex-1 bg-transparent border-0 font-body outline-none"
              style={{ fontSize: 16, color: "var(--fg)" }}
            />
            <button onClick={onClose} className="p-1.5 rounded-full tap-scale text-muted hover:text-coral flex-shrink-0" aria-label="Close search">
              <X className="w-4 h-4" />
            </button>
          </div>

          {query && (
            <div style={{ borderTop: "1px solid var(--glass-border)", maxHeight: "56vh", overflowY: "auto" }}>
              {results.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="font-body text-sm text-muted mb-3">Nothing matched “{q}”.</p>
                  <button
                    onClick={() => { onClose(); goCatalog("all"); }}
                    className="font-body text-sm text-coral hover:underline"
                  >
                    Browse the full shop instead →
                  </button>
                </div>
              ) : (
                results.map((p, i) => {
                  const out = p.soldOut || !productHasStock(p);
                  return (
                    <button
                      key={p.id}
                      onClick={() => pick(p)}
                      onMouseEnter={() => setCursor(i)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors"
                      style={{ background: cursor === i ? "var(--glass-bg)" : "transparent" }}
                    >
                      <SearchThumb product={p} />
                      <span className="flex-1 min-w-0">
                        <span className="block font-body text-sm truncate">{p.name}</span>
                        <span className="block font-body text-xs text-muted">
                          {CATEGORIES.find((c) => c.id === p.category)?.label}
                          {out ? " · Sold out" : ""}
                        </span>
                      </span>
                      <span className="font-num text-sm flex-shrink-0" style={{ color: p.discount > 0 ? "var(--coral)" : "var(--fg)" }}>
                        {money(effectivePrice(p))}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {!query && (
            <div className="px-4 pb-4" style={{ borderTop: "1px solid var(--glass-border)", paddingTop: 14 }}>
              <p className="font-body text-xs text-muted mb-2.5">Jump to</p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => { onClose(); goSale(); }}
                  className="font-body text-xs px-3 py-1.5 rounded-full tap-scale flex items-center gap-1"
                  style={{ background: "rgba(255,69,34,0.14)", border: "1px solid rgba(255,69,34,0.4)", color: "var(--coral)" }}
                >
                  <Tag className="w-3 h-3" /> Sale
                </button>
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => { onClose(); goCatalog(c.id); }}
                    className="font-body text-xs px-3 py-1.5 rounded-full tap-scale"
                    style={{ background: "var(--glass-bg)", border: "1px solid var(--glass-border)" }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SearchThumb({ product }) {
  const [ok, setOk] = useState(true);
  const full = getImages(product)[0];
  const src = thumbUrlFor(full) || full; // 40×50 preview — never needs the full file
  if (src && ok) {
    return (
      <span className="rounded-lg overflow-hidden flex-shrink-0 block" style={{ width: 40, height: 50, border: "1px solid var(--glass-border)" }}>
        <img src={src} alt="" className="w-full h-full" style={{ objectFit: "cover" }} loading="lazy" onError={(e) => { if (src !== full) e.currentTarget.src = full; else setOk(false); }} />
      </span>
    );
  }
  const c1 = COLORS[product.colors[0]]?.hex || "#141414";
  return (
    <span
      className="rounded-lg flex-shrink-0 flex items-center justify-center block"
      style={{ width: 40, height: 50, border: "1px solid var(--glass-border)", background: `radial-gradient(120% 120% at 25% 25%, ${c1} 0%, transparent 70%), #1A1A1E` }}
    >
      <IconFor type={product.icon || iconForCategory(product.category)} className="w-4 h-4" style={{ color: "rgba(255,255,255,0.5)" }} />
    </span>
  );
}

/* ============================================================
   COLOUR PICKER
   ------------------------------------------------------------
   Rendered twice on the product page: directly under the gallery on
   mobile (so you can see the photos change as you tap a colour), and
   in the details column on desktop.
   ============================================================ */
function ColorPicker({ product, color, onPick }) {
  const name = (key) => COLORS[key]?.label || key;
  // one colour: said, not asked
  if (product.colors.length < 2) {
    return (
      <p className="buy-label buy-one" data-testid="buy-colour">
        Colour <b>{name(color)}</b>
        <span className="buy-dot" style={{ background: swatchBackground(color) }} aria-hidden="true" />
      </p>
    );
  }
  return (
    <>
      <div className="buy-head">
        <p className="buy-label" data-testid="buy-colour">
          Colour <b>{name(color)}</b>
          {!colorHasStock(product, color) && <span> · sold out</span>}
        </p>
        <span className="buy-count font-num">{product.colors.length} colours</span>
      </div>
      <div className="buy-colors" role="radiogroup" aria-label="Colour" data-no-swipe>
        {product.colors.map((key) => {
          const inStock = colorHasStock(product, key);
          const photo = getImagesForColor(product, key)[0];
          const mine = photo && photo.color === key ? photo.url : null;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={color === key}
              onClick={() => { onPick(key); hapticLight(); }}
              className={`buy-color tap-scale ${color === key ? "is-on" : ""} ${inStock ? "" : "is-out"}`}
              aria-label={`${name(key)}${inStock ? "" : " (sold out)"}`}
              title={inStock ? name(key) : `${name(key)} — sold out`}
              data-testid={`colour-${key}`}
            >
              {mine ? (
                <img src={thumbUrlFor(mine) || mine} alt="" width="56" height="70" loading="lazy" decoding="async" onError={photoFallback(mine)} />
              ) : (
                <span className="sw" style={{ background: swatchBackground(key) }} />
              )}
              {mine && <span className="buy-dot is-corner" style={{ background: swatchBackground(key) }} aria-hidden="true" />}
              {!inStock && <span className="buy-slash" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </>
  );
}

/* Pauses an element's animation whenever it scrolls out of view.

   content-visibility already stops the browser PAINTING off-screen
   sections, but it doesn't stop their animations — a marquee or a
   spinning ring keeps ticking the compositor forward at 60fps while
   sitting a full screen away, which on a phone is work taken directly
   from the scroll it's competing with.

   Toggling animation-play-state is free, and the browser drops the
   element's compositor work entirely while it's paused. */
function usePauseOffscreen() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const obs = new IntersectionObserver(
      ([e]) => {
        // A class rather than an inline style, so descendants can opt in
        // via CSS — the animation being paused is often on a child or a
        // pseudo-element, which can't be observed directly.
        el.classList.toggle("anim-paused", !e.isIntersecting);
      },
      // A little margin so it's already moving by the time it's visible.
      { threshold: 0, rootMargin: "120px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return ref;
}

/* Cards lean toward the cursor.

   Writes the transform straight onto the element rather than going
   through React state — a state update per mouse-move would re-render
   the card dozens of times a second. This touches one style property on
   one node, which the compositor handles on its own.

   Pointer devices only: a phone has no cursor to lean toward, and the
   listeners would be dead weight. */
function useCardTilt() {
  const ref = useRef(null);
  const { reducedMotion } = useApp();

  useEffect(() => {
    if (reducedMotion) return;
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return;

    let raf = 0;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      // -1 .. 1 from the centre of the card
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.transform = `perspective(900px) rotateY(${px * 5}deg) rotateX(${-py * 5}deg) translateY(-6px)`;
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(raf);
      el.style.transform = "";
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, [reducedMotion]);

  return ref;
}

/* Counts up to a number the first time it reaches the screen.

   Deliberately driven by requestAnimationFrame rather than a timer: it
   updates once per painted frame, so it can never queue up work faster
   than the screen can show it, and it stops the moment it arrives. The
   easing is a cubic ease-out — quick off the mark, gentle at the end,
   which is what makes a number feel like it lands rather than stops. */
function useCountUp(rawTarget, { duration = 1900 } = {}) {
  const ref = useRef(null);
  const [value, setValue] = useState(0);
  const { reducedMotion } = useApp();

  /* Guard the input. If the shop has no discounted products the caller
     can pass undefined, and every arithmetic step below then produces
     NaN — which React renders literally into the badge. */
  const target = Number.isFinite(Number(rawTarget)) ? Number(rawTarget) : 0;

  useEffect(() => {
    if (reducedMotion) { setValue(target); return; }
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") { setValue(target); return; }

    let raf = 0;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const start = performance.now() + 260; // let the eye settle first
      const tick = (now) => {
        if (now < start) { raf = requestAnimationFrame(tick); return; }
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setValue(Math.round(target * eased));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      /* Fired at 40% visible, which on a card this size meant it had
         already finished counting by the time you actually looked at it.
         Waiting until it's almost fully on screen — and a beat after
         that — means the count starts when someone is looking at it. */
    }, { threshold: 0.85 });

    obs.observe(el);
    return () => { obs.disconnect(); cancelAnimationFrame(raf); };
  }, [target, duration, reducedMotion]);

  return [ref, Number.isFinite(value) ? value : 0, value >= target && target > 0];
}

/* A product counts as "on sale" only if it's really cheaper than its
   list price — a 0% sale badge shouldn't pull anyone in. */
function isOnSale(p) {
  return p.discount > 0 && effectivePrice(p) < p.price;
}

/* ============================================================
   SHOP MENU (desktop)
   ------------------------------------------------------------
   Eleven categories won't sit in a row without turning the header
   into a wall of text, so they live in one calm panel — with fits
   listed under the categories that have them.
   ============================================================ */
function ShopMenu({ goCatalog }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onEsc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onEsc); };
  }, [open]);

  const pick = (cat, sub) => { setOpen(false); goCatalog(cat, sub); };

  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        onClick={() => setOpen((v) => !v)}
        className="hover:text-coral transition-colors flex items-center gap-1"
        aria-expanded={open}
        aria-haspopup="true"
      >
        Shop
        <ChevronDown className="w-3.5 h-3.5" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
      </button>

      {open && (
        <div className="absolute left-1/2 pt-3 search-fade" style={{ transform: "translateX(-50%)", top: "100%", zIndex: 60 }}>
          <div className="glass glass-sheen rounded-2xl p-4" style={{ width: 460, boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
            <button
              onClick={() => pick("all")}
              className="w-full text-left font-body text-sm px-3 py-2 rounded-xl hover:text-coral transition-colors flex items-center justify-between"
              style={{ background: "var(--glass-bg)" }}
            >
              All products <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-3">
              {CATEGORIES.map((c) => {
                const subs = subsFor(c.id);
                return (
                  <div key={c.id} className="py-1">
                    <button
                      onClick={() => pick(c.id)}
                      className="font-body text-sm hover:text-coral transition-colors block text-left"
                    >
                      {c.label}
                    </button>
                    {subs.length > 0 && (
                      <div className="flex gap-2 mt-0.5">
                        {subs.map((sb) => (
                          <button
                            key={sb.id}
                            onClick={() => pick(c.id, sb.id)}
                            className="font-body text-muted hover:text-coral transition-colors"
                            style={{ fontSize: "0.7rem" }}
                          >
                            {sb.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   SALE CARD — the permanent hook on the home page
   ------------------------------------------------------------
   Uses the house glass + mesh language, but flips the weighting:
   coral is the surface here instead of an accent, so it stands out
   from the calm cards around it without inventing a new style.
   ============================================================ */
function SaleCard({ onOpen, count, maxDiscount }) {
  const [countRef, shownDiscount, countDone] = useCountUp(maxDiscount);
  const glowRef = usePauseOffscreen();
  return (
    <button
      onClick={onOpen}
      className="glass glass-sheen sale-card group rounded-3xl p-6 h-full w-full flex flex-col justify-between relative overflow-hidden text-left tap-scale"
      style={{ minHeight: 150, borderColor: "rgba(255,69,34,0.45)" }}
      aria-label={`Sale — ${count} pieces, up to ${maxDiscount}% off`}
    >
      {/* coral wash + slow drifting glow, same family as MeshBackground */}
      <span className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{ background: "linear-gradient(135deg, rgba(255,69,34,0.22), rgba(255,69,34,0.04) 60%)" }} />
      <span className="sale-glow" aria-hidden="true" ref={glowRef} />
      <span className="grain-overlay" aria-hidden="true" />

      <span className="relative flex items-start justify-between gap-4 w-full">
        <span className="block min-w-0">
          <Tag className="w-5 h-5 text-coral mb-3" />
          <span className="block font-display font-bold text-xl leading-snug">
            On sale now
          </span>
          <span className="block font-body text-xs text-muted mt-1.5">
            {count} {count === 1 ? "piece" : "pieces"} across the shop
          </span>
        </span>

        <span
          ref={countRef}
          className={`font-num font-bold flex-shrink-0 rounded-2xl text-center flex flex-col items-center justify-center${countDone ? " count-landed" : ""}`}
          style={{ background: "var(--coral)", color: "#fff", width: 86, height: 62, boxShadow: "0 8px 20px rgba(255,69,34,0.35)" }}
        >
          {/* Counts up as it arrives — a static number is a fact, a number
              climbing to it is an event. tabular-nums stops the digits
              jittering as their widths change mid-count. */}
          <span className="block text-2xl leading-none" style={{ fontVariantNumeric: "tabular-nums" }}>−{shownDiscount}%</span>
          <span className="block font-body" style={{ fontSize: "0.55rem", letterSpacing: "0.12em", marginTop: 3, opacity: 0.9 }}>UP TO</span>
        </span>
      </span>

      <span className="relative font-body text-sm font-medium text-coral mt-5 inline-flex items-center gap-1.5">
        Shop the sale
        <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
      </span>
    </button>
  );
}

/* ============================================================
   SALE VIEW — its own page, deliberately louder than the shop
   ------------------------------------------------------------
   Same glass/mesh vocabulary as the rest of the site, but coral leads
   instead of accents, cards carry the saving in money (not just a %),
   and the biggest discounts come first.
   ============================================================ */
function SaleView({ products, loading, goCatalog, openProduct, likes, toggleLike }) {
  const [shown, setShown] = useState(PAGE_SIZE);

  useEffect(() => {
    document.title = `Sale — ${STORE_NAME}`;
  }, []);

  // Deepest discounts first — that's what people came for.
  const items = useMemo(
    () => products.filter(isOnSale).sort((a, b) => b.discount - a.discount),
    [products]
  );
  const visible = items.slice(0, shown);
  const remaining = items.length - visible.length;
  const maxDiscount = items.length ? items[0].discount : 0;
  const biggestSaving = items.length
    ? Math.max(...items.map((p) => p.price - effectivePrice(p)))
    : 0;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <MeshBackground variant="hero" />
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{ background: "linear-gradient(180deg, rgba(255,69,34,0.14), transparent 70%)" }} />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-12 text-center">
          <div className="hero-fade-1 mb-5 flex justify-center">
            <GlassChip tone="coral"><Tag className="w-3 h-3" /> Limited time</GlassChip>
          </div>
          <h1 className="font-display font-bold text-6xl sm:text-7xl leading-[0.95] mb-3 hero-fade-2 text-coral" style={{ letterSpacing: "-0.02em" }}>
            Sale
          </h1>
          <p className="font-body text-muted text-sm sm:text-base hero-fade-3 mx-auto leading-7" style={{ maxWidth: 400 }}>
            Every discounted piece in the shop, gathered in one place.
            <span className="block font-medium" style={{ color: "var(--fg)" }}>When it's gone, it's gone.</span>
          </p>

          {items.length > 0 && (
            <div className="flex items-center justify-center gap-2.5 mt-7 hero-fade-4 flex-wrap">
              <SaleStat value={`${items.length}`} label={items.length === 1 ? "piece" : "pieces"} />
              <SaleStat value={`−${maxDiscount}%`} label="up to" accent />
              <SaleStat value={money(biggestSaving)} label="biggest saving" />
            </div>
          )}
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        {loading && items.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl glass" style={{ aspectRatio: "4/5", opacity: 0.5 }} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="glass rounded-3xl py-16 px-6 text-center">
            <Tag className="w-8 h-8 text-muted mx-auto mb-4" style={{ opacity: 0.5 }} />
            <p className="font-display font-bold text-lg mb-2">No sale on right now</p>
            <p className="font-body text-sm text-muted mb-5">
              Nothing is discounted at the moment — but pieces go on sale often, so keep an eye here.
            </p>
            <button onClick={() => goCatalog("all")} className="glass glass-btn rounded-full font-body font-medium px-6 py-3 tap-scale">
              Browse the shop
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {visible.map((p, i) => (
                <Reveal key={p.id} delay={(i % 8) * 50}>
                  <SaleProductCard product={p} onOpen={openProduct} liked={likes.includes(p.id)} onToggleLike={toggleLike} />
                </Reveal>
              ))}
            </div>

            {remaining > 0 && (
              <div className="flex flex-col items-center gap-3 mt-10">
                <p className="font-body text-xs text-muted">Showing {visible.length} of {items.length}</p>
                <button
                  onClick={() => setShown((n) => n + PAGE_SIZE)}
                  className="glass glass-btn rounded-full font-body font-medium px-8 py-3 tap-scale flex items-center gap-2"
                >
                  Load {Math.min(remaining, PAGE_SIZE)} more
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function SaleStat({ value, label, accent }) {
  return (
    <div
      className="glass rounded-2xl py-3 text-center"
      style={{
        minWidth: 104,
        ...(accent ? { borderColor: "rgba(255,69,34,0.5)", background: "rgba(255,69,34,0.07)" } : {}),
      }}
    >
      <p className="font-num font-bold text-xl leading-tight" style={accent ? { color: "var(--coral)" } : undefined}>{value}</p>
      <p className="font-body text-muted uppercase" style={{ fontSize: "0.62rem", letterSpacing: "0.09em", marginTop: 2 }}>{label}</p>
    </div>
  );
}

/* Like ProductCard, but the saving is spelled out in money — a shopper
   shouldn't have to do the percentage maths in their head. */
/* Same treatment as ProductCard — the sale page renders a full grid of
   these too. */
const SaleProductCard = memo(function SaleProductCard({ product, onOpen, liked, onToggleLike }) {
  const isOut = product.soldOut || !productHasStock(product);
  const saving = product.price - effectivePrice(product);
  const handleToggle = useCallback(() => onToggleLike(product.id), [onToggleLike, product.id]);
  const quickAdd = useContext(QuickAddCtx);
  return (
    <button onClick={(e) => onOpen(product, e.currentTarget.querySelector("[data-card-photo]"))} onPointerEnter={() => warmProduct(product)} onTouchStart={() => warmProduct(product)} onFocus={() => warmProduct(product)} className="text-left group focus:outline-none w-full" data-product-card={product.id}>
      <div
        className="relative transition-transform duration-500 group-hover:-translate-y-2"
        style={{ transitionTimingFunction: "cubic-bezier(0.16,1,0.3,1)", opacity: isOut ? 0.7 : 1 }}
      >
        <SwatchPanel product={product} liked={liked} onToggleLike={handleToggle} forceSoldOut={isOut} swipeable />
        {quickAdd && !isOut && <QuickAddButton product={product} onOpen={quickAdd} />}
      </div>
      <div className="mt-3.5 space-y-1">
        <p className="font-body font-medium text-fg text-sm truncate">{product.name}</p>
        {isOut ? (
          <span className="font-num text-sm text-muted">Sold out</span>
        ) : (
          <div className="flex items-baseline gap-2">
            <span className="font-num text-base text-coral">{money(effectivePrice(product))}</span>
            <span className="font-num text-xs text-muted line-through">{money(product.price)}</span>
            <span className="font-body rounded-full ml-auto flex-shrink-0" style={{ fontSize: "0.62rem", padding: "2px 8px", background: "rgba(255,69,34,0.12)", border: "1px solid rgba(255,69,34,0.25)", color: "var(--coral-text)" }}>
              save {money(saving)}
            </span>
          </div>
        )}
      </div>
    </button>
  );
});

/* ============================================================
   ERROR BOUNDARY
   ------------------------------------------------------------
   If anything anywhere in the app throws during render, React
   normally unmounts everything and the visitor is left staring at a
   blank white page with zero explanation — exactly what happened on
   2026-07-24. This catches that class of crash, shows a plain
   "something went wrong, reload" screen instead of a blank one, and
   quietly reports the error so it can be fixed without relying on a
   customer complaining.

   Deliberately styled with plain inline styles, not Tailwind classes
   or the app's CSS custom properties — if GlobalStyles itself is
   what failed to mount, this fallback still has to render correctly
   on its own.
   ============================================================ */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, errorInfo) {
    try {
      fetch(`${apiBase}/api/log-error`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: String(error?.message || error || "Unknown error"),
          stack: String(error?.stack || ""),
          componentStack: String(errorInfo?.componentStack || ""),
          url: typeof window !== "undefined" && window.location ? window.location.href : "",
          platform: isNativeApp ? "app" : "web",
        }),
      }).catch(() => { /* best effort — never let logging itself throw */ });
    } catch { /* ignore */ }
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", background: "#F2F2F4", fontFamily: "Inter, sans-serif" }}>
        <div style={{ textAlign: "center", maxWidth: 340 }}>
          <p style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 22, color: "#14141A", marginBottom: 8 }}>
            Something went wrong
          </p>
          <p style={{ fontSize: 14, color: "rgba(20,20,26,0.6)", marginBottom: 24, lineHeight: 1.6 }}>
            Sorry about that — please try reloading the page. If it keeps happening, message us on WhatsApp and we'll sort it out.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{ background: "#FF4522", color: "#fff", border: "none", borderRadius: 999, padding: "12px 28px", fontFamily: "Inter, sans-serif", fontWeight: 500, fontSize: 14, cursor: "pointer" }}
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}

/* ============================================================
   ROOT
   ============================================================ */
export default function KanaanShopRoot() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <KanaanShop />
      </AppProvider>
    </ErrorBoundary>
  );
}

function KanaanShop() {
  const { theme } = useApp();
  const [path, navigate, navDirection, canGoBack] = useRouter();
  const route = parseRoute(path);
  useEffect(() => {
    if (route.type === "review" || route.type === "order" || route.type === "account") return; // private pages: not in the visits
    startInsight({ base: apiBase, app: isNativeApp });
    insightView(path);
    if (route.type === "checkout") insight("checkout", { q: cartCount, v: cartTotal });
  }, [path]);

  const [cart, setCart] = useState([]);
  const [likes, setLikes] = useState([]);
  // signed in to My Kanaan (the website): the hearts and the bag reach the shop's customer file
  useMemberSync(likes, cart, !isNativeApp);
  const [cartOpen, setCartOpen] = useState(false);
  useEffect(() => { if (cartOpen) insight("cart_open", { q: cartCount, v: cartTotal }); }, [cartOpen]); // eslint-disable-line
  const [menuOpen, setMenuOpen] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // شريط الحالة بيتبع الثيم الحالي (بس جوا التطبيق — على الموقع ما في تأثير)
  useEffect(() => {
    syncStatusBar(theme);
  }, [theme]);

  // شاشة البداية المتحركة — بالتطبيق بس. الترتيب هون مقصود: الشاشة
  // النيتف الثابتة بتضل ظاهرة لحد ما شاشتنا المتحركة تكون مرسومة
  // فعلياً، وبعدين منخفيها — هيك ما في ولا إطار فاضي أو أبيض بينهن.
  const [showSplash, setShowSplash] = useState(isNativeApp);

  useEffect(() => {
    if (!isNativeApp) { hideSplashScreen(); return; }
    // rAF مضاعف = "بعد ما المتصفح رسم الإطار الأول فعلياً"
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => hideSplashScreen());
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  // شاشة الترحيب الأولى — تظهر مرة وحدة بس، أول تشغيل للتطبيق
  const [showWelcome, setShowWelcome] = useState(() => isNativeApp && !hasSeenWelcome());

  // حالة الاتصال — بانر بسيط بدل ما نسكت أو نخلي المستخدم يشوف
  // شاشة خطأ المتصفح المزعجة
  const [isOffline, setIsOffline] = useState(false);
  useEffect(() => untilUnmount(registerNetworkListener((connected) => setIsOffline(!connected))), []);

  // إشعار داخلي بسيط لما يوصل إشعار والتطبيق مفتوح قدام المستخدم
  const [inAppNotification, setInAppNotification] = useState(null);

  // إشعارات Push — بنسأل الإذن بعد ما شاشة الترحيب تتقفل (أو فوراً
  // لو المستخدم شافها قبل)، مش فجأة بلا سياق أول ما التطبيق يفتح
  useEffect(() => {
    if (!showWelcome) {
      const openNotificationUrl = (url) => {
        // نستخرج بس المسار من الرابط الكامل ("/sale" من
        // "https://kanaanshop.com/sale") ونفتحو بالراوتر الداخلي —
        // هيك ما في نقلة صفحة كاملة لنطاق تاني (يلي كانت بتفتح
        // متصفح خارجي بدل التطبيق).
        try {
          const path = new URL(url, SITE_URL).pathname;
          navigate(path || "/");
        } catch {
          navigate("/");
        }
      };

      registerPushNotifications(
        apiBase,
        openNotificationUrl,
        (n) => {
          hapticLight();
          setInAppNotification(n);
          setTimeout(() => setInAppNotification(null), 5000);
        }
      );
    }
  }, [showWelcome]);

  const dismissWelcome = () => {
    markWelcomeSeen();
    setShowWelcome(false);
  };

  // سحب من حافة الشاشة اليسرى للرجوع — بس إذا في فعلاً وين نرجع
  useEffect(() => {
    return registerEdgeSwipeBack(() => {
      if (canGoBack()) {
        hapticLight();
        window.history.back();
      }
    });
  }, []);

  // Belt and braces on the scroll reset: navigate() jumps immediately, and
  // this runs again once the new page has actually rendered, so a tall
  // catalog can't leave you stranded halfway down the product page.
  // Coming back (the back button, a swipe): to where that page was, as the catalog shows as many pieces as before.
  useLayoutEffect(() => {
    const y = navDirection === "back" ? Number(window.history.state && window.history.state.y) || 0 : 0;
    window.scrollTo(0, y);
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  // ⌘K / Ctrl-K opens search, the way people expect on desktop.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The bag and the likes are kept on this device, so they are still there after a reload.
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem("kanaan-cart");
      if (savedCart) setCart(JSON.parse(savedCart));
    } catch {}
    try {
      const savedLikes = localStorage.getItem("kanaan-likes");
      if (savedLikes) setLikes(JSON.parse(savedLikes));
    } catch {}
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    try {
      localStorage.setItem("kanaan-cart", JSON.stringify(cart));
    } catch {}
    insightCart(cart);
  }, [cart, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    try {
      localStorage.setItem("kanaan-likes", JSON.stringify(likes));
    } catch {}
  }, [likes, storageReady]);

  const [products, setProducts] = useState(() => (BOOT ? BOOT.products : []));
  const [catalogLoading, setCatalogLoading] = useState(!BOOT);
  const [appExclusiveCount, setAppExclusiveCount] = useState(() => (BOOT && typeof BOOT.appExclusiveCount === "number" ? BOOT.appExclusiveCount : 0));
  const [updateInfo, setUpdateInfo] = useState({ available: false });

  // بانر "نسخة جديدة متوفرة". بما إنو التطبيق بيشتغل من نسخة محزّمة
  // جواه، أي إصلاح جديد ما بيوصل لحدا إلا لما يحدّث من المتجر.
  // checkAppUpdate بتقرا رقم النسخة المثبّتة فعلياً من التطبيق نفسو
  // وبتقارنو مع المعلن بالسيرفر — فما في رقم ثابت بالكود لازم نفتكر
  // نحدّثو يدوياً كل مرة، وبالتالي ما في احتمال ينسى ويصير غلط.
  useEffect(() => {
    if (!isNativeApp) return;
    checkAppUpdate(apiBase).then(setUpdateInfo).catch(() => {});
  }, []);
  const [productsError, setProductsError] = useState(false);

  const catalogAt = useRef(Date.now());
  // quiet: brought up to date in the background (see below) — a failure then changes nothing on screen
  const refreshProducts = async (opts) => {
    const quiet = !!(opts && opts.quiet === true);
    try {
      const res = await fetchWithTimeout(`${apiBase}/api/products`, {
        headers: isNativeApp ? { "X-Kanaan-Client": "app" } : {},
      });
      const data = await res.json();
      if (Array.isArray(data.categories)) applyCategories(data.categories);
      if (data.settings) { applySettings(data.settings); markSettingsFresh(); }
      // the database failing answers "no products" with an error: keep what's shown and say so
      if (!res.ok || (data.error && !(data.products || []).length)) { if (!quiet) setProductsError(true); return; }
      catalogAt.current = Date.now();
      if (Array.isArray(data.products)) {
        setProducts(data.products);
        setProductsError(false);
        keepCatalog(data);
      }
      if (typeof data.appExclusiveCount === "number") setAppExclusiveCount(data.appExclusiveCount);
    } catch {
      // انقطاع أو مهلة خلصت — منعلّم حالة خطأ واضحة بدل ما نسكت
      // ونخلي المستخدم يظن إنو المتجر فاضي فعلاً
      if (!quiet) setProductsError(true);
    }
  };

  useEffect(() => {
    // the page came with the catalogue (current to the second): nothing to ask for now
    if (BOOT && BOOT.fresh) return undefined;
    let alive = true;
    (async () => {
      await refreshProducts();
      if (alive) setCatalogLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  // a tab (or the app) left open and come back to after ten minutes or more: prices, stock and new pieces are
  // brought up to date quietly — no spinner, and nothing changes if the network isn't there
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - catalogAt.current < 10 * 60000) return;
      catalogAt.current = Date.now();
      refreshProducts({ quiet: true });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const goHome = () => { navigate("/"); setMenuOpen(false); };
  const goCatalog = (cat, sub) => {
    if (!cat || cat === "all") navigate("/shop");
    else navigate(sub ? `/shop/${cat}/${sub}` : `/shop/${cat}`);
    setMenuOpen(false);
  };
  const goSale = () => { navigate("/sale"); setMenuOpen(false); };
  const goFavorites = () => { navigate("/favorites"); setMenuOpen(false); };
  const goExclusives = () => { navigate("/exclusives"); setMenuOpen(false); };
  /* Stable identities for anything passed down to the product grid.

     Without useCallback these are recreated on every render of
     KanaanShop — which has nineteen pieces of state, so it renders often.
     A new function is a new prop, a new prop defeats memo, and every card
     re-renders because the cart drawer opened. */
  // from a card: its photo grows into the product page's photo (morphOpen); from anywhere else the page just opens
  const openProduct = useCallback((product, fromEl) => morphOpen(fromEl, () => navigate(`/product/${product.slug}`)), [navigate]);
  // quick add from a card: the size sheet over the grid, then a small "Added to your bag" note
  const [quickPiece, setQuickPiece] = useState(null);
  const [addedNote, setAddedNote] = useState(null);
  const openQuickAdd = useCallback((product) => { insight("size_open", { id: product.id, x: "card" }); setQuickPiece(product); }, []);
  const goCheckout = () => { setCartOpen(false); setOrderPlaced(false); navigate("/checkout"); };

  const likesNow = useRef(likes); likesNow.current = likes;
  const toggleLike = useCallback((id) => {
    hapticLight();
    playTapChime();
    insight(likesNow.current.includes(id) ? "unlike" : "like", { id });
    setLikes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const cartKey = (pid, size, colorKey) => `${pid}-${size}-${colorKey}`;


  // زر الرجوع الفيزيائي بأندرويد — عندو أولويات بالترتيب:
  // 1) لو في نافذة منبثقة مفتوحة (سلة/بحث/ستوري/قائمة)، سكّرها بس
  // 2) لو لأ، بس لسا في صفحات نرجعلها جوا الراوتر، ارجع
  // 3) لو لأ (إحنا بالصفحة الأولى وما في نوافذ مفتوحة)، اطلع من التطبيق
  // بدون هالترتيب، كانت أي نافذة منبثقة مفتوحة بتخلي زر الرجوع يطلع
  // من التطبيق كامل بدل ما يسكّر النافذة بس — بالظبط المشكلة يلي صارت.
  useEffect(() => {
    let cleanup = () => {};
    const hasOpenOverlay = cartOpen || searchOpen || menuOpen;
    registerBackButtonHandler({
      canGoBack: () => hasOpenOverlay || canGoBack(),
      onBackWithinApp: () => {
        if (cartOpen) { setCartOpen(false); return; }
        if (searchOpen) { setSearchOpen(false); return; }
        if (menuOpen) { setMenuOpen(false); return; }
        window.history.back();
      },
      onExitApp: () => {
        import("@capacitor/app").then(({ App }) => App.exitApp());
      },
    }).then((fn) => { cleanup = fn; });
    return () => cleanup();
  }, [cartOpen, searchOpen, menuOpen]);

  // colorKey = the palette key we track stock against ("black")
  // colorLabel = what the shopper reads ("Black")
  const addToCart = (product, size, colorKey, colorLabel, qty, opts) => {
    insight("add", { id: product.id, c: colorKey, s: size, q: qty, v: effectivePrice(product) });
    rememberSize(product, size); // "you usually take L" next time
    setCart((prev) => {
      const key = cartKey(product.id, size, colorKey);
      const limit = stockFor(product, colorKey, size); // Infinity when untracked
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const capped = Math.min(existing.qty + qty, limit);
        return prev.map((i) => (i.key === key ? { ...i, qty: capped } : i));
      }
      return [...prev, {
        key, productId: product.id, name: product.name, price: effectivePrice(product),
        size, colorKey, color: colorLabel, qty: Math.min(qty, limit),
      }];
    });
    hapticLight();
    playTapChime();
    // a quick add from the grid stays on the grid (a note says it's in the bag); everywhere else the bag opens
    if (opts && opts.stay) setAddedNote({ product, size, colorKey, colorLabel, at: Date.now() });
    else setCartOpen(true);
  };

  const cartNow = useRef(cart); cartNow.current = cart;
  const updateQty = (key, delta) => {
    const was = cartNow.current.find((i) => i.key === key);
    if (was) insight("qty", { id: was.productId, c: was.colorKey, s: was.size, q: delta, v: was.price });
    setCart((prev) => prev.map((i) => {
      if (i.key !== key) return i;
      const product = products.find((p) => p.id === i.productId);
      const limit = product ? stockFor(product, i.colorKey, i.size) : Infinity;
      const next = Math.max(1, Math.min(i.qty + delta, limit));
      return { ...i, qty: next };
    }).filter((i) => i.qty > 0));
  };
  const removeFromCart = (key) => {
    const was = cartNow.current.find((i) => i.key === key);
    if (was) insight("remove", { id: was.productId, c: was.colorKey, s: was.size, q: was.qty, v: was.price });
    setCart((prev) => prev.filter((i) => i.key !== key));
  };
  // a piece kept in the bag since another day shows today's price and name: what the checkout will charge
  useEffect(() => {
    if (!products.length) return;
    setCart((prev) => {
      let changed = false;
      const next = prev.map((i) => {
        const p = products.find((x) => x.id === i.productId);
        if (!p) return i;
        const price = effectivePrice(p);
        if (price === i.price && p.name === i.name) return i;
        changed = true;
        return { ...i, price, name: p.name };
      });
      return changed ? next : prev;
    });
  }, [products]); // eslint-disable-line

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);

  useEffect(() => {
    updateAppBadge(cartCount);
  }, [cartCount]);

  // تذكير السلة المتروكة. منستخدم ref حتى يضل مستمع حالة التطبيق
  // شايف آخر عدد بالسلة، بدون ما نعيد تسجيلو كل مرة السلة تتغيّر
  // (تسجيل واحد بس طول عمر التطبيق).
  const cartCountRef = useRef(cartCount);
  useEffect(() => { cartCountRef.current = cartCount; }, [cartCount]);

  useEffect(() => untilUnmount(registerAppStateListener((isActive) => {
      if (isActive) {
        // رجع فتح التطبيق — ما في داعي للتذكير
        cancelCartReminder();
      } else if (cartCountRef.current > 0) {
        // طلع من التطبيق وسلتو مش فاضية — منجدول تذكير لطيف
        scheduleCartReminder(cartCountRef.current);
      }
    })), []);

  // فضّى سلتو أو خلص طلبو — منلغي أي تذكير مجدول
  useEffect(() => {
    if (cartCount === 0) cancelCartReminder();
  }, [cartCount]);

  const cartTotal = cart.reduce((sum, i) => sum + i.qty * i.price, 0);

  const filteredProducts = useMemo(() => {
    if (route.type !== "catalog") return products;
    let list = route.category === "all" ? products : products.filter((p) => p.category === route.category);
    if (route.sub) list = list.filter((p) => p.subcategory === route.sub);
    return list;
  }, [route.type, route.category, route.sub, products]);

  const currentProduct = route.type === "product" ? products.find((p) => p.slug === route.slug) : null;
  const seenProduct = useRef("");
  useEffect(() => {
    if (currentProduct && seenProduct.current !== currentProduct.id) { seenProduct.current = currentProduct.id; insightPiece(currentProduct.id); insight("product", { id: currentProduct.id, v: effectivePrice(currentProduct) }); }
    if (!currentProduct) seenProduct.current = "";
  }, [currentProduct && currentProduct.id]);

  return (
    <ProductsContext.Provider value={products}>
    <QuickAddCtx.Provider value={openQuickAdd}>
    <div
      data-theme={theme}
      className="min-h-screen bg-app text-fg font-body relative"
      style={isNativeApp ? { paddingBottom: "calc(84px + env(safe-area-inset-bottom))" } : undefined}
    >
      <GlobalStyles />
      {isNativeApp ? (
        route.type !== "home" && (
          <AppTopBar
            title={routeTitle(route, currentProduct)}
            canGoBack={canGoBack()}
            onBack={() => window.history.back()}
            cartCount={cartCount}
            onCart={() => setCartOpen(true)}
          />
        )
      ) : (
        <>
        <AppBanner path={path} />
        <Header cartCount={cartCount} likesCount={likes.length} onHome={goHome} onCart={() => setCartOpen(true)} onSearch={() => setSearchOpen(true)} onSale={goSale} onFavorites={goFavorites} menuOpen={menuOpen} setMenuOpen={setMenuOpen} goCatalog={goCatalog} navigate={navigate} />
        </>
      )}
      {isNativeApp && isOffline && (
        <div className="px-4 sm:px-6" style={{ paddingTop: route.type === "home" ? "calc(0.75rem + env(safe-area-inset-top, 0px))" : 8 }}>
          <div className="glass rounded-2xl px-4 py-2.5 flex items-center gap-2">
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--coral)", flexShrink: 0 }} />
            <p className="font-body text-xs text-muted">You're offline — showing what's saved on your phone.</p>
          </div>
        </div>
      )}
      {/* Announces cart changes to screen readers. Visually hidden, but
          without it a blind shopper gets no confirmation that "Add to
          cart" did anything at all. */}
      <div
        aria-live="polite"
        aria-atomic="true"
        style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}
      >
        {cartCount > 0 ? `${cartCount} ${cartCount === 1 ? "item" : "items"} in your cart` : ""}
      </div>

      {isNativeApp && !isOffline && updateInfo.available && (
        <div className="px-4 sm:px-6" style={{ paddingTop: route.type === "home" ? "calc(0.75rem + env(safe-area-inset-top, 0px))" : 8 }}>
          <div className="glass rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--teal)", flexShrink: 0 }} />
              <p className="font-body text-xs text-muted truncate">A new version of the app is available.</p>
            </div>
            <a
              href="https://play.google.com/store/apps/details?id=com.kanaanshop.app"
              target="_blank"
              rel="noopener noreferrer"
              className="font-body text-xs font-medium flex-shrink-0"
              style={{ color: "var(--coral)" }}
            >
              Update
            </a>
          </div>
        </div>
      )}
      <main>
        <PageTransition path={path} direction={navDirection}>
        {route.type === "home" && isNativeApp && (
          <AppHome which="kanaan" products={products} loading={catalogLoading} error={productsError} onRetry={refreshProducts} kit={APP_HOME_KIT} nav={{ openProduct, goCatalog, goSale, goExclusives, goFavorites, onCart: () => setCartOpen(true) }} likes={likes} toggleLike={toggleLike} cart={cart} recent={getRecentlyViewed().map((id) => products.find((p) => p.id === id)).filter(Boolean).slice(0, 8)} />
        )}
        {route.type === "home" && !isNativeApp && (HOME_3D ? (
          <HomeLab home products={products} loading={catalogLoading} goCatalog={goCatalog} goSale={goSale} openProduct={openProduct} likes={likes} toggleLike={toggleLike} appExclusiveCount={appExclusiveCount} />
        ) : (
          <HomeView products={products} loading={catalogLoading} goCatalog={goCatalog} goSale={goSale} openProduct={openProduct} likes={likes} toggleLike={toggleLike} appExclusiveCount={appExclusiveCount} />
        ))}
        {route.type === "sale" && (
          <SaleView products={products} loading={catalogLoading} goCatalog={goCatalog} openProduct={openProduct} likes={likes} toggleLike={toggleLike} />
        )}
        {route.type === "catalog" && (
          <CatalogView activeCategory={route.category} activeSub={route.sub} loading={catalogLoading} error={productsError} onRetry={refreshProducts} goCatalog={goCatalog} products={filteredProducts} openProduct={openProduct} likes={likes} toggleLike={toggleLike} />
        )}
        {route.type === "favorites" && (
          <FavoritesView products={products} loading={catalogLoading} likes={likes} openProduct={openProduct} toggleLike={toggleLike} goCatalog={goCatalog} />
        )}
        {route.type === "exclusives" && (
          <ExclusivesView products={products} loading={catalogLoading} likes={likes} openProduct={openProduct} toggleLike={toggleLike} />
        )}
        {route.type === "privacy" && <PrivacyPolicyView />}
        {route.type === "product" && currentProduct && (
          <ProductView product={currentProduct} products={products} addToCart={addToCart} openProduct={openProduct} liked={likes.includes(currentProduct.id)} toggleLike={() => toggleLike(currentProduct.id)} goCatalog={goCatalog} />
        )}
        {route.type === "product" && !currentProduct && catalogLoading && (
          <div className="max-w-lg mx-auto px-6 py-24 text-center">
            <p className="font-body text-muted">Loading…</p>
          </div>
        )}
        {route.type === "product" && !currentProduct && !catalogLoading && (
          <div className="max-w-lg mx-auto px-6 py-24 text-center">
            <p className="font-body text-muted mb-4">We couldn't find that product.</p>
            <button onClick={() => goCatalog("all")} className="text-coral font-body hover:underline">Back to shop</button>
          </div>
        )}
        {route.type === "checkout" && !orderPlaced && (
          <CheckoutView
            cart={cart}
            products={products}
            total={cartTotal}
            goCatalog={goCatalog}
            onSubmitted={(orderInfo) => {
              insight("order", { x: String((orderInfo && orderInfo.orderNumber) || ""), v: orderInfo && orderInfo.total, q: cart.reduce((a, i) => a + i.qty, 0) });
              flushInsight(false);
              setLastOrder(orderInfo);
              setCart([]);
              setOrderPlaced(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onPaying={(o) => {
              // a Whish order: its own page sends them to Whish and shows the payment come in
              insight("order", { x: String(o.orderNumber || ""), v: o.total, q: cart.reduce((a, i) => a + i.qty, 0) });
              flushInsight(false);
              setCart([]);
              navigate(`/order/${o.orderNumber}?t=${encodeURIComponent(o.track)}&go=1`);
            }}
          />
        )}
        {route.type === "checkout" && orderPlaced && <ConfirmationView order={lastOrder} goHome={goHome} />}
        {route.type === "review" && <ReviewPage token={route.token} apiBase={apiBase} goHome={goHome} />}
        {route.type === "account" && <AccountPage navigate={navigate} />}
        {route.type === "order" && <TrackPage id={route.id} t={route.t} navigate={navigate} api={apiBase} />}
        </PageTransition>
      </main>

      {isNativeApp ? <AppFootnote /> : <Footer goCatalog={goCatalog} goSale={goSale} />}
      {/* the checkout has its own WhatsApp step, the order's page its own "Ask about this order": the round button would sit on them */}
      {route.type !== "checkout" && route.type !== "review" && route.type !== "order" && route.type !== "product" && <WhatsAppFab raised={route.type === "product"} product={route.type === "product" ? currentProduct : null} />}
      <SearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        products={products}
        openProduct={openProduct}
        goCatalog={goCatalog}
        goSale={goSale}
      />
      {quickPiece && <QuickAddSheet product={quickPiece} onClose={() => setQuickPiece(null)} addToCart={addToCart} />}
      {addedNote && !cartOpen && (
        <AddedNote key={addedNote.at} item={addedNote} onView={() => { setAddedNote(null); setCartOpen(true); }} onDone={() => setAddedNote(null)} />
      )}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        products={products}
        updateQty={updateQty}
        removeFromCart={removeFromCart}
        total={cartTotal}
        onCheckout={goCheckout}
      />
      {isNativeApp && route.type !== "checkout" && (
        <BottomTabBar
          activeType={route.type}
          goHome={goHome}
          goCatalog={goCatalog}
          onSearch={() => setSearchOpen(true)}
          goFavorites={goFavorites}
          onCart={() => setCartOpen(true)}
          cartCount={cartCount}
          likesCount={likes.length}
        />
      )}
      {/* شاشة الترحيب ما بتطلع إلا بعد ما السبلاش يخلص — حتى ما
          يتراكبوا فوق بعض بأول تشغيل */}
      {showWelcome && !showSplash && <WelcomeSheet onDismiss={dismissWelcome} />}
      {showSplash && <AnimatedSplash onDone={() => setShowSplash(false)} />}
      <InAppNotificationBanner
        notification={inAppNotification}
        onDismiss={() => setInAppNotification(null)}
        onTap={() => {
          if (inAppNotification?.url) {
            try {
              const path = new URL(inAppNotification.url, SITE_URL).pathname;
              navigate(path || "/");
            } catch { /* ignore */ }
          }
        }}
      />
    </div>
    </QuickAddCtx.Provider>
    </ProductsContext.Provider>
  );
}

/* ============================================================
   GLOBAL STYLES
   ============================================================ */
function GlobalStyles() {
  return (
    <style>{`
      [data-theme="dark"] {
        color-scheme: dark;
        --bg: #0B0B0E;
        --bg-soft: #101014;
        --fg: #F5F5F7;
        --fg-muted: rgba(245,245,247,0.6);
        --border: rgba(245,245,247,0.12);
        --glass-bg: rgba(255,255,255,0.06);
        --glass-border: rgba(255,255,255,0.14);
        --glass-shadow: 0 8px 32px rgba(0,0,0,0.35);
        --field-bg: rgba(255,255,255,0.05);
        --logo-filter: invert(1) brightness(1.1);
        /* the brand colours as small text (readable: 4.5:1 and up) */
        --coral-text: #FF7A5C;
        --teal-text: #3FD2BF;
      }
      [data-theme="light"] {
        color-scheme: light;
        --bg: #F2F2F4;
        --bg-soft: #FFFFFF;
        --fg: #14141A;
        --fg-muted: rgba(20,20,26,0.62); /* 0.58 read 4.3:1 on the page; 0.62 reads 5:1 (small grey words stay legible) */
        --border: rgba(20,20,26,0.1);
        --glass-bg: rgba(255,255,255,0.55);
        --glass-border: rgba(255,255,255,0.9);
        --glass-shadow: 0 8px 32px rgba(20,20,26,0.08);
        --field-bg: rgba(255,255,255,0.7);
        --logo-filter: none;
        /* the brand colours as small text (readable: 4.5:1 and up) */
        --coral-text: #C93412;
        --teal-text: #0B7A6D;
      }
      :root { --coral: #FF4522; --teal: #12B3A0; }

      /* This site's light/dark mode is a manual toggle only, never tied to
         the OS setting (see the header switch) — so this block doesn't
         redefine any colours. Its only job is to make an actual
         @media (prefers-color-scheme) rule exist in the stylesheet, because
         some Android browsers use "does this page reference
         prefers-color-scheme at all" as their signal for "this site already
         handles its own dark mode, don't force one on top of it." */
      @media (prefers-color-scheme: dark) {
        html { color-scheme: light dark; }
      }

      .font-display { font-family: 'Space Grotesk', sans-serif; }
      .font-body { font-family: 'Inter', sans-serif; }
      .font-num { font-family: 'Space Grotesk', sans-serif; }

      .bg-app { background-color: var(--bg); }
      .bg-soft { background-color: var(--bg-soft); }
      .text-fg { color: var(--fg); }
      .text-muted { color: var(--fg-muted); }
      .border-app { border-color: var(--border); }
      .text-coral { color: var(--coral); }
      .piece-words .pw-lead { margin: 0 0 14px; font-size: 15px; line-height: 1.7; color: var(--fg); white-space: pre-line; }
      .piece-words .pw-rows { margin: 0; padding: 4px 16px; border-radius: 22px; background: var(--bg-soft); border: 1px solid var(--border); }
      .piece-words .pw-row { display: grid; grid-template-columns: 28px 104px minmax(0, 1fr); gap: 10px; align-items: start; padding: 11px 0; border-top: 1px solid var(--border); }
      .piece-words .pw-row:first-child { border-top: 0; }
      .piece-words .pw-ic { width: 28px; height: 28px; border-radius: 999px; display: grid; place-items: center; color: var(--teal-text); background: color-mix(in srgb, var(--teal) 14%, transparent); }
      .piece-words dt { font-size: 12.5px; font-weight: 600; letter-spacing: .01em; color: var(--fg-muted); padding-top: 5px; }
      .piece-words dd { margin: 0; font-size: 14px; line-height: 1.55; color: var(--fg); padding-top: 4px; min-width: 0; overflow-wrap: anywhere; }
      @media (max-width: 640px) { .piece-words .pw-row { grid-template-columns: 28px minmax(0, 1fr); column-gap: 12px; row-gap: 2px; } .piece-words .pw-ic { grid-row: span 2; } .piece-words dt { padding-top: 1px; font-size: 12px; } .piece-words dd { grid-column: 2; padding-top: 0; } }
      .bg-coral { background-color: var(--coral); }
      .text-teal { color: var(--teal); }
      .bg-teal { background-color: var(--teal); }
      .text-required { color: #E0392B; }

      .glass {
        background: var(--glass-bg);
        backdrop-filter: blur(20px) saturate(180%);
        -webkit-backdrop-filter: blur(20px) saturate(180%);
      }
      @media (max-width: 640px) {
        .glass {
          backdrop-filter: blur(14px) saturate(170%);
          -webkit-backdrop-filter: blur(14px) saturate(170%);
        }
      }
      .glass {
        border: 1px solid var(--glass-border);
        box-shadow: var(--glass-shadow),
                    inset 0 1px 0 rgba(255,255,255,0.28),
                    inset 0 -1px 1px rgba(255,255,255,0.04);
      }
      /* A soft top-edge specular sheen makes the "liquid glass" read as glass. */
      .glass-sheen { position: relative; }
      .glass-sheen::before {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        background: linear-gradient(160deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.05) 22%, transparent 45%);
        opacity: 0.7;
      }

      .glass-btn { position: relative; overflow: hidden; }
      .glass-btn::after {
        content: '';
        position: absolute;
        top: 0; left: -60%;
        width: 40%; height: 100%;
        background: linear-gradient(120deg, transparent, rgba(255,255,255,0.35), transparent);
        transform: skewX(-20deg);
        transition: left 0.7s ease;
      }
      .glass-btn:hover::after { left: 130%; }

      /* The drift used to cover 30px over 22 seconds — technically moving,
         but far too slow and too small for anyone to notice. Travel is in
         percentages now, so it scales with the blob, and a cycle takes
         about a quarter as long: still calm, but alive. */
      /* Wider travel and more scale contrast, so the drift is legible as
         movement rather than something you only notice by comparing two
         screenshots. */
      @keyframes meshFloat {
        0%   { transform: translate(0,0) scale(1) translateZ(0); }
        25%  { transform: translate(16%,-13%) scale(1.22) translateZ(0); }
        50%  { transform: translate(-13%,11%) scale(0.86) translateZ(0); }
        75%  { transform: translate(10%,8%) scale(1.13) translateZ(0); }
        100% { transform: translate(0,0) scale(1) translateZ(0); }
      }
      .mesh-blob { animation-name: meshFloat; animation-timing-function: ease-in-out; animation-iteration-count: infinite; animation-play-state: inherit; }

      /* Floating help button */
      /* The pulse used to animate box-shadow, which the browser can only
         do by repainting — every frame, forever, even while scrolling.
         A ring that scales is handled entirely by the GPU instead, and
         looks identical. */
      @keyframes fabPulse {
        0%   { transform: scale(1);   opacity: 0.45; }
        70%  { transform: scale(1.6); opacity: 0; }
        100% { transform: scale(1.6); opacity: 0; }
      }
      /* The animation goes on a ring behind the button, not the button
         itself — otherwise the whole thing would grow and shrink. */
      .fab-pulse { position: relative; }
      .fab-pulse::before {
        content: ''; position: absolute; inset: 0; border-radius: 9999px;
        background: var(--coral); z-index: -1;
        animation: fabPulse 2.6s cubic-bezier(0.4,0,0.6,1) infinite;
        will-change: transform, opacity;
      }
      /* The WhatsApp button is fixed to the screen, so it's never off it —
         an intersection observer would never fire. Instead the pulse stops
         itself after a while: its job is to draw the eye when the page
         settles, and a ring still pulsing minutes later is decoration the
         phone is paying for continuously. */
      .fab-pulse::before { animation-iteration-count: 6; }
      @media (max-width: 900px) {
        /* Fewer still on a phone, where the button is proportionally
           larger and the pulse more obvious. */
        .fab-pulse::before { animation-iteration-count: 4; }
      }
      .fab-label {
        max-width: 0; opacity: 0; overflow: hidden; white-space: nowrap;
        transition: max-width 0.45s cubic-bezier(0.16,1,0.3,1), opacity 0.3s ease, margin 0.45s ease;
      }
      .fab-wrap:hover .fab-label { max-width: 160px; opacity: 1; margin-left: 2px; }

      .grain-overlay {
        position: absolute;
        inset: 0;
        opacity: 0.05;
        mix-blend-mode: overlay;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
      }

      @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
      .hero-fade-1 { animation: fadeUp 0.8s cubic-bezier(0.16,1,0.3,1) both; }
      .hero-fade-2 { animation: fadeUp 0.8s cubic-bezier(0.16,1,0.3,1) 0.1s both; }
      .hero-fade-3 { animation: fadeUp 0.8s cubic-bezier(0.16,1,0.3,1) 0.22s both; }
      .hero-fade-4 { animation: fadeUp 0.8s cubic-bezier(0.16,1,0.3,1) 0.34s both; }

      @keyframes dockIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      .dock-in { animation: dockIn 0.5s cubic-bezier(0.16,1,0.3,1) both; }

      /* The size sheet on a product page: rises from the bottom, the size
         buttons pop in one by one, the chosen one springs; "Add" without a
         size gives the sizes a small shake and a coral ring. */
      @keyframes sheetIn { from { transform: translateY(100%); } to { transform: translateY(0); } }
      @keyframes sheetFade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes sizePop { 0% { opacity: 0; transform: translateY(10px) scale(0.92); } 100% { opacity: 1; transform: none; } }
      @keyframes sizeSpring { 0% { transform: scale(1); } 40% { transform: scale(0.9); } 75% { transform: scale(1.06); } 100% { transform: scale(1); } }
      @keyframes sizeNudge { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-7px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(3px); } }
      .pick-backdrop { animation: sheetFade 0.25s ease both; background: rgba(10,10,14,0.42); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
      .pick-sheet { animation: sheetIn 0.42s cubic-bezier(0.16,1,0.3,1) both; background: rgba(255,255,255,0.9); border: 1px solid var(--glass-border); border-bottom: 0; box-shadow: 0 -18px 60px rgba(20,20,26,0.18); backdrop-filter: blur(24px) saturate(160%); -webkit-backdrop-filter: blur(24px) saturate(160%); }
      [data-theme="dark"] .pick-sheet { background: rgba(18,18,22,0.92); box-shadow: 0 -18px 60px rgba(0,0,0,0.5); }
      .pick-size { animation: sizePop 0.4s cubic-bezier(0.16,1,0.3,1) both; transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease; }
      .pick-size.is-on { animation: sizeSpring 0.38s cubic-bezier(0.16,1,0.3,1); }
      .size-nudge { animation: sizeNudge 0.5s ease; box-shadow: 0 0 0 2px var(--coral); border-radius: 22px; }
      .pick-cta { transition: background 0.25s ease, color 0.25s ease, transform 0.2s ease; }

      /* The product page's buy box: colour, size and the button in one place (18 Dec 2026) */
      .buy { background: var(--bg-soft); border: 1px solid var(--border); border-radius: 26px; padding: 18px 16px 14px; }
      @media (min-width: 768px) { .buy { padding: 22px 22px 16px; } }
      .buy-row + .buy-row { margin-top: 18px; }
      .buy-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; min-height: 24px; }
      .buy-label { font-family: 'Inter', sans-serif; font-size: 14px; color: var(--fg-muted); display: flex; align-items: center; gap: 6px; min-width: 0; }
      .buy-label b { color: var(--fg); font-weight: 600; font-size: 15px; }
      .buy-label b.font-num { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 17px; }
      .buy-label b.is-ask { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 17px; }
      .buy-count { font-size: 12px; color: var(--fg-muted); flex-shrink: 0; }
      .buy-dot { width: 14px; height: 14px; border-radius: 50%; box-shadow: 0 0 0 1px var(--border); flex-shrink: 0; }
      .buy-dot.is-corner { position: absolute; right: 5px; bottom: 5px; width: 12px; height: 12px; box-shadow: 0 0 0 1.5px #fff; }
      .buy-colors { display: flex; gap: 10px; overflow-x: auto; padding: 4px; margin: -4px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
      .buy-colors::-webkit-scrollbar { display: none; }
      .buy-color { flex: 0 0 auto; position: relative; border-radius: 16px; line-height: 0; transition: box-shadow 0.18s ease, transform 0.18s ease; }
      .buy-color img, .buy-color .sw { display: block; width: 56px; height: 70px; border-radius: 16px; object-fit: cover; background: var(--field-bg); }
      .buy-color.is-on { box-shadow: 0 0 0 2px var(--bg-soft), 0 0 0 4px var(--coral); }
      .buy-color.is-out img, .buy-color.is-out .sw { opacity: 0.4; }
      .buy-slash { position: absolute; left: 50%; top: 50%; width: 120%; height: 1.5px; background: var(--fg); opacity: 0.55; transform: translate(-50%, -50%) rotate(-52deg); }
      .buy-guide { display: inline-flex; align-items: center; gap: 5px; font-family: 'Inter', sans-serif; font-size: 13px; color: var(--coral-text); min-height: 32px; flex-shrink: 0; }
      .buy-sizes { display: grid; grid-template-columns: repeat(auto-fill, minmax(60px, 1fr)); gap: 8px; }
      @media (min-width: 768px) { .buy-sizes { grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); } }
      .buy-size { position: relative; height: 54px; border-radius: 16px; border: 1px solid var(--border); background: var(--field-bg); color: var(--fg); display: flex; flex-direction: column; align-items: center; justify-content: center; transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease; }
      [data-theme="light"] .buy-size { background: var(--bg); }
      .buy-size .n { font-size: 17px; line-height: 1; }
      .buy-size .left { font-family: 'Inter', sans-serif; font-size: 10.5px; line-height: 1; margin-top: 5px; color: var(--coral-text); font-weight: 500; }
      .buy-size.is-on { background: var(--fg); color: var(--bg); border-color: var(--fg); animation: sizeSpring 0.38s cubic-bezier(0.16,1,0.3,1); }
      .buy-size.is-on .left { color: inherit; opacity: 0.8; }
      .buy-size.is-out, [data-theme="light"] .buy-size.is-out { background: transparent; border-style: dashed; color: var(--fg-muted); }
      .buy-size.is-out .n { text-decoration: line-through; opacity: 0.75; }
      .buy-size.is-out:disabled { cursor: not-allowed; opacity: 0.5; }
      .buy-size.is-want { border-style: solid; border-color: var(--fg); color: var(--fg); }
      .buy-size .bell { position: absolute; top: 6px; left: 7px; width: 11px; height: 11px; opacity: 0.6; }
      .buy-note { display: flex; align-items: center; gap: 7px; margin-top: 10px; font-family: 'Inter', sans-serif; font-size: 12.5px; line-height: 1.35; color: var(--fg-muted); }
      .buy-cta { display: flex; align-items: center; gap: 10px; }
      .buy-add { min-height: 52px; font-size: 16px; }
      .buy-add.is-wait { background: var(--field-bg); border: 1px solid var(--border); color: var(--fg); }
      [data-theme="light"] .buy-add.is-wait { background: var(--bg); }
      .buy-qty { border: 1px solid var(--border); }
      .buy-trust { list-style: none; margin: 14px 0 0; padding: 12px 0 0; border-top: 1px solid var(--border); display: grid; gap: 8px; }
      .buy-trust li { display: flex; align-items: center; gap: 9px; font-family: 'Inter', sans-serif; font-size: 13px; color: var(--fg-muted); }
      @media (min-width: 420px) { .buy-trust { grid-template-columns: repeat(3, auto); justify-content: space-between; gap: 6px 14px; } .buy-trust li { font-size: 12.5px; gap: 7px; } }
      .buy-ask { display: flex; align-items: center; gap: 9px; margin-top: 12px; padding: 11px 12px; border-radius: 16px; background: var(--field-bg); border: 1px solid var(--border); font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.35; color: var(--fg-muted); }
      [data-theme="light"] .buy-ask { background: var(--bg); }
      .buy-ask span { flex: 1; min-width: 0; }
      .buy-ask b { color: var(--fg); font-weight: 600; }
      .buy-ask svg:first-child { color: var(--teal); }
      .buy-dock { transition: opacity 0.22s ease, translate 0.28s cubic-bezier(0.16,1,0.3,1); }
      .buy-dock.is-away { opacity: 0; translate: 0 24px; pointer-events: none; }

      /* The shopper's own size: one coral dot, on the size itself and on the line that offers it */
      .my-size-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--coral); flex-shrink: 0; box-shadow: 0 0 0 3px rgba(255,69,34,0.16); }
      .my-size-dot.is-corner { position: absolute; top: 5px; right: 6px; box-shadow: none; }
      .my-size-hint { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 13px 0 11px; border-radius: 999px; background: rgba(255,69,34,0.08); color: var(--fg); font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.25; text-align: left; }
      .my-size-hint b { font-weight: 700; color: var(--coral-text); }
      .my-size-hint.is-out { background: var(--field-bg); color: var(--fg-muted); border: 1px solid var(--border); }
      .my-size-hint.is-out b { color: inherit; }

      /* Complete the look: the outfit as one board that fits the screen; and the shelf of more like it */
      .lk, .also { margin-top: 56px; }
      .lk-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; margin-bottom: 16px; }
      .lk-sub { margin-top: 3px; font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.35; color: var(--fg-muted); }
      .lk-sum { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; font-family: 'Inter', sans-serif; font-size: 12px; color: var(--fg-muted); line-height: 1.2; }
      .lk-sum b { font-size: 22px; color: var(--fg); font-weight: 700; line-height: 1.15; }
      .lk-board { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 14px 10px; }
      .lk-tile { position: relative; min-width: 0; display: flex; flex-direction: column; }
      .lk-art { position: relative; aspect-ratio: 4 / 5; border-radius: 22px; overflow: hidden; background: var(--field-bg); border: 1px solid var(--border); display: grid; place-items: center; }
      .lk-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.5s cubic-bezier(0.16,1,0.3,1); }
      .lk-open { position: absolute; inset: 0; display: grid; place-items: center; animation: lkIn 0.34s cubic-bezier(0.16,1,0.3,1); }
      .lk-open:hover img { transform: scale(1.04); }
      @keyframes lkIn { from { opacity: 0; transform: scale(1.06); } to { opacity: 1; transform: none; } }
      .lk-board.n2 .lk-tile.is-this { grid-row: span 2; }
      .lk-board.n2 .lk-tile.is-this .lk-art { flex: 1 1 auto; aspect-ratio: auto; min-height: 0; }
      .lk-tile.is-this .lk-art { box-shadow: 0 0 0 2px var(--fg); border-color: transparent; }
      .lk-role { position: absolute; left: 9px; top: 9px; z-index: 2; padding: 4px 10px; border-radius: 999px; font-family: 'Inter', sans-serif; font-size: 11.5px; font-weight: 600; line-height: 1.3; background: rgba(255,255,255,0.86); color: #14141A; pointer-events: none; }
      .lk-role.is-this { background: #14141A; color: #fff; }
      .lk-role.is-sale { background: var(--coral); color: #fff; }
      .lk-swap { position: absolute; right: 9px; top: 9px; z-index: 2; width: 34px; height: 34px; border-radius: 999px; display: flex; align-items: center; justify-content: center; color: var(--fg); }
      .lk-swap::before { content: ""; position: absolute; inset: -5px; }
      .lk-swap:active svg { transform: rotate(180deg); }
      .lk-swap svg { transition: transform 0.35s cubic-bezier(0.16,1,0.3,1); }
      .lk-name { margin-top: 9px; font-family: 'Inter', sans-serif; font-size: 13.5px; font-weight: 500; line-height: 1.3; color: var(--fg); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .lk-name.is-two { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; min-height: 2.6em; }
      .lk-price { margin-top: 2px; font-size: 15px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .look-fit { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--coral-text); font-family: 'Inter', sans-serif; font-weight: 600; }
      .look-fit .my-size-dot { width: 6px; height: 6px; box-shadow: none; }
      @media (min-width: 768px) {
        .lk-board { gap: 18px; grid-template-columns: repeat(4, 1fr); }
        .lk-board.n2 .lk-tile.is-this { grid-row: auto; }
        .lk-board.n2 .lk-tile.is-this .lk-art { flex: none; aspect-ratio: 4 / 5; }
      }
      .also-all { display: inline-flex; align-items: center; gap: 5px; font-family: 'Inter', sans-serif; font-size: 13px; color: var(--coral-text); flex-shrink: 0; min-height: 32px; }
      .also-rail { list-style: none; display: grid; grid-auto-flow: column; grid-auto-columns: 43%; gap: 12px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-left: 16px; scrollbar-width: none; padding: 2px 16px 8px; margin: 0 -16px; -webkit-overflow-scrolling: touch; }
      .also-rail::-webkit-scrollbar { display: none; }
      .also-card { scroll-snap-align: start; min-width: 0; }
      .also-colours { font-family: 'Inter', sans-serif; font-size: 11.5px; color: var(--fg-muted); margin-left: auto; }
      .also-card.is-all { display: flex; }
      .also-more { flex: 1; aspect-ratio: 4 / 5; align-self: flex-start; border-radius: 22px; border: 1px dashed var(--border); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; font-family: 'Inter', sans-serif; font-size: 13.5px; font-weight: 500; color: var(--fg); padding: 10px; text-align: center; }
      .also-more-ring { width: 46px; height: 46px; border-radius: 999px; background: var(--fg); color: var(--bg); display: grid; place-items: center; }
      @media (min-width: 640px) { .also-rail { grid-auto-columns: 30%; } }
      @media (min-width: 1024px) {
        .also-rail { grid-auto-flow: row; grid-template-columns: repeat(5, 1fr); gap: 20px 16px; overflow: visible; margin: 0; padding: 0; }
        .also-card.is-all { display: none; }
      }
      @media (prefers-reduced-motion: reduce) { .lk-art img, .lk-swap svg { transition: none; } .lk-open { animation: none; } .lk-open:hover img { transform: none; } }

      /* The catalog's size row and sort */
      .cat-sizes { display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 2px; margin: 0 -2px; }
      .cat-sizes::-webkit-scrollbar { display: none; }
      .cat-size { position: relative; flex-shrink: 0; min-width: 44px; height: 38px; padding: 0 14px; border-radius: 999px; font-family: 'Space Grotesk', sans-serif; font-size: 14px; background: var(--glass-bg); border: 1px solid var(--glass-border); color: var(--fg); }
      .cat-size.is-on { background: var(--fg); color: var(--bg); border-color: var(--fg); }
      /* colour and price chips: a sideways row each, under the sizes; the number is how many pieces */
      .cat-more { display: flex; flex-direction: column; gap: 10px; }
      .cat-chip { position: relative; flex-shrink: 0; height: 38px; border-radius: 999px; background: var(--glass-bg); border: 1px solid var(--glass-border); color: var(--fg); }
      .cat-chip.is-on { background: var(--fg); color: var(--bg); border-color: var(--fg); }
      .cat-color, .cat-price { display: inline-flex; align-items: center; gap: 7px; padding: 0 12px; font-family: 'Inter', sans-serif; font-size: 13px; }
      .cat-swatch { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(127,127,127,0.35); flex-shrink: 0; }
      .cat-n { font-family: 'Space Grotesk', sans-serif; font-size: 12px; color: var(--fg-muted); }
      .cat-chip.is-on .cat-n { color: var(--bg); opacity: 0.75; }
      .cat-clear { margin-left: 10px; font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 500; color: var(--coral-text); text-decoration: underline; text-underline-offset: 3px; }
      .cat-order { display: flex; flex-direction: column-reverse; gap: 10px; }
      /* the footer */
      .ft-shop { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 12px; }
      @media (min-width: 640px) { .ft-shop { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .ft-touch { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      @media (max-width: 420px) { .ft-arrow { display: none; } }
      /* the catalogue on a phone: sections, one Filter button, the count */
      .cat-sections { display: flex; flex-wrap: wrap; gap: 8px; }
      .cat-sec { font-family: 'Inter', sans-serif; font-size: 14px; padding: 8px 16px; border-radius: 999px; }
      .cat-sec.is-more { background: transparent; border: 1px dashed var(--border); color: var(--fg-muted); }
      @media (max-width: 767px) { .cat-sections { gap: 6px; } .cat-sec { font-size: 13.5px; padding: 7px 13px; } }
      .cat-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .cat-bar > p { text-align: right; min-width: 0; }
      .cat-filter { flex: none; display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px; border-radius: 999px; background: var(--fg); color: var(--bg); font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 500; }
      .cat-filter-n { min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px; background: var(--coral); color: #fff; font-size: 12px; line-height: 20px; text-align: center; }
      .cat-sheet { display: flex; flex-direction: column; max-height: 84vh; }
      .cat-sheet-head { display: flex; align-items: center; justify-content: space-between; padding: 18px 20px 10px; }
      .cat-sheet-body { overflow-y: auto; padding: 4px 20px 16px; }
      .cat-sheet-label { font-family: 'Inter', sans-serif; font-size: 12px; color: var(--fg-muted); margin: 6px 0 8px; }
      /* in the sheet nothing is dragged sideways: every choice wraps onto the next line under its own label */
      .cat-wrap { margin-top: 18px; display: flex; flex-direction: column; gap: 18px; }
      .cat-wrap .cat-sizes { flex-wrap: wrap; overflow: visible; margin: 0; padding: 0; }
      .cat-wrap .cat-sizes > span:first-child { flex: 0 0 100%; margin: 0 0 2px; }
      .cat-wrap .cat-more { gap: 18px; margin: 0; }
      .cat-wrap > * { margin-bottom: 0 !important; }
      .cat-sheet-foot { display: flex; gap: 10px; padding: 12px 20px calc(14px + env(safe-area-inset-bottom)); border-top: 1px solid var(--border); }
      .cat-sheet-clear { flex: none; height: 50px; padding: 0 16px; border-radius: 999px; font-family: 'Inter', sans-serif; font-size: 14px; color: var(--fg-muted); border: 1px solid var(--border); }
      .cat-sheet-go { flex: 1; height: 50px; border-radius: 999px; background: var(--coral); color: #fff; font-family: 'Inter', sans-serif; font-size: 15px; font-weight: 600; }
      @media (min-width: 640px) { .cat-order { flex-direction: row; align-items: center; justify-content: space-between; gap: 16px; } }
      .sort-toggle { position: relative; display: grid; grid-template-columns: repeat(var(--n), 1fr); align-items: center; height: 40px; padding: 4px; border-radius: 999px; }
      @media (min-width: 640px) { .sort-toggle { width: 380px; flex-shrink: 0; } }
      .sort-knob { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc((100% - 8px) / var(--n)); border-radius: 999px; background: var(--fg); box-shadow: 0 2px 8px rgba(0,0,0,0.25); transform: translateX(calc(100% * var(--i))); transition: transform 0.35s cubic-bezier(0.2,0.9,0.2,1); }
      .sort-toggle button { position: relative; z-index: 1; height: 32px; padding: 0 6px; border-radius: 999px; font-family: 'Inter', sans-serif; font-size: 13px; color: var(--fg-muted); white-space: nowrap; transition: color 0.25s ease; }
      .sort-toggle button.is-on { color: var(--bg); font-weight: 600; }
      @media (prefers-reduced-motion: reduce) { .sort-knob { transition: none; } }

      /* Search overlay */
      @keyframes searchFade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes searchRise { from { opacity: 0; transform: translateY(-10px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
      .search-fade { animation: searchFade 0.18s ease both; }
      .search-rise { animation: searchRise 0.32s cubic-bezier(0.16,1,0.3,1) both; }

      /* Hero promise chips — slide in one after the other, then a slow
         breathing glow keeps them alive without shouting. */
      @keyframes chipIn {
        from { opacity: 0; transform: translateY(10px) scale(0.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      /* This used to animate box-shadow — a paint property, running
         forever on two elements sitting in the hero. Same trap the
         WhatsApp button was in. It's a glow layer fading in and out
         behind the chip now, which is pure opacity and free. */
      @keyframes chipBreath {
        0%, 100% { opacity: 0; }
        50%      { opacity: 1; }
      }
      .promise-chip { opacity: 0; position: relative; }
      .promise-chip::after {
        content: ''; position: absolute; inset: -2px; border-radius: 9999px;
        box-shadow: 0 0 18px 2px rgba(18,179,160,0.22);
        opacity: 0; pointer-events: none;
      }
      .promise-chip-1 { animation: chipIn 0.6s cubic-bezier(0.16,1,0.3,1) 0.45s both; }
      .promise-chip-2 { animation: chipIn 0.6s cubic-bezier(0.16,1,0.3,1) 0.62s both; }
      .promise-chip-1::after { animation: chipBreath 5s ease-in-out 1.2s infinite; }
      .promise-chip-2::after { animation: chipBreath 5s ease-in-out 3.7s infinite; }
      .promise-divider {
        width: 18px; height: 1px; flex-shrink: 0;
        background: linear-gradient(90deg, transparent, var(--fg-muted), transparent);
        opacity: 0; animation: chipIn 0.5s ease 0.8s both;
      }

      /* Anything inside a paused container stops animating.
         ------------------------------------------------------------
         An animation that has scrolled off screen still costs the
         compositor a frame of work every 16ms — it's simply doing that
         work where nobody can see it. On a laptop that's spare capacity;
         on a phone it's taken directly out of the scroll the visitor is
         actually performing.

         The universal selector plus the pseudo-element selectors covers
         including animations that live on ::before / ::after and so
         can't be observed individually. */
      .anim-paused,
      .anim-paused *,
      .anim-paused *::before,
      .anim-paused *::after {
        animation-play-state: paused !important;
      }

      /* ============================================================
         MOBILE PERFORMANCE
         ------------------------------------------------------------
         Desktop is smooth; phones stutter. The cause isn't the number of
         animations — they're all compositor-only. It's that a phone GPU
         is asked to do the same work a laptop GPU does, on a fraction of
         the hardware, at a higher pixel density.

         Three things dominate, and all three are per-frame costs that
         apply whether anything is animating or not:

           • backdrop-filter — the page has 66 glass surfaces. Each one
             makes the browser sample and blur everything behind it, on
             every frame. This is the single most expensive property in
             CSS on mobile hardware.
           • blur(48px) on the drifting gradient blobs. Blur radius cost
             is roughly quadratic, so halving the radius is closer to a
             quarter of the work.
           • mix-blend-mode on the grain overlay, which forces the
             browser out of its fast compositing path for that whole
             stacking context.

         None of this is removed on desktop — it's what gives the site
         its look. It's dialled back only where the hardware can't carry
         it, and only in ways that keep the design recognisably itself.
         ============================================================ */
      @media (max-width: 900px) {
        /* Roughly a third of the desktop radius — close to a tenth of the
           work, and at phone size the blobs are small enough that it
           still reads as a soft glow. */
        :root { --mesh-blur: 26px; }

        .glass {
          /* Half the blur radius, roughly a quarter of the sampling work.
             The translucency and the hairline border do most of the
             visual job anyway. */
          backdrop-filter: blur(8px) saturate(150%);
          -webkit-backdrop-filter: blur(8px) saturate(150%);
        }

        /* Grain is a texture you feel rather than see. On a phone it
           costs a whole compositing path for something invisible at
           arm's length. */
        .grain-overlay { display: none; }

        /* Cards don't tilt on a phone (no cursor) and the hero pieces
           aren't shown, so neither needs a promoted layer. Every
           unnecessary will-change is GPU memory a phone doesn't have. */
        .card-tilt { will-change: auto; }
      }

      /* Very small phones — the ones that actually struggle. Drop the
         backdrop blur entirely and lean on opacity instead: still reads
         as a translucent panel, costs nothing per frame. */
      @media (max-width: 480px) {
        .glass {
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
          background: color-mix(in srgb, var(--bg) 82%, var(--glass-bg));
        }
      }

      /* One source of truth for the header's height. The hero reaches up
         behind it by exactly this much, so the two can never drift apart. */
      :root { --header-h: calc(76px + var(--announce-h, 0px)); }
      @media (min-width: 640px) { :root { --header-h: calc(84px + var(--announce-h, 0px)); } }
      ${SITE_BITS_CSS}
      ${LOGO_SHOW_CSS}
      ${APP_PROMO_CSS}
      ${PHOTO_VIEWER_CSS}
      ${REVIEWS_CSS}
      ${MEMBERS_CSS}

      /* ============================================================
         HOMEPAGE MOTION
         ------------------------------------------------------------
         Everything here animates transform and opacity only. Those are
         the two properties the GPU can handle on its own, without asking
         the browser to recalculate layout or repaint — which is why none
         of this costs anything while scrolling.
         ============================================================ */

      /* 1 — Kinetic headline.
         Each line sits inside a clipping window and rises into it, the way
         a fashion title sequence resolves. Reads as one deliberate motion
         rather than text simply appearing. */
      @keyframes lineRise {
        from { transform: translate3d(0, 108%, 0) skewY(4deg); }
        to   { transform: translate3d(0, 0, 0) skewY(0deg); }
      }
      .kinetic-line { display: block; overflow: hidden; padding-bottom: 0.06em; }
      .kinetic-line > span {
        display: block;
        animation: lineRise 1s cubic-bezier(0.16, 1, 0.3, 1) both;
        will-change: transform;
      }
      .kinetic-1 > span { animation-delay: 0.05s; }
      .kinetic-2 > span { animation-delay: 0.19s; }

      /* 2 — Marquee.
         A slow band of the things that actually win the sale — free
         delivery, cash on delivery, where you are. Duplicated once and
         shifted by exactly -50%, which is what makes the loop seamless. */
      @keyframes marquee { to { transform: translate3d(-50%, 0, 0); } }
      .marquee-track {
        display: flex; width: max-content;
        animation: marquee 32s linear infinite;
        will-change: transform;
      }
      .marquee-mask {
        -webkit-mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
        mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
      }
      @media (max-width: 900px) {
        /* A mask forces its own compositing pass on every frame of a
           continuously scrolling strip. The rounded container already
           clips the ends, so the fade is a refinement the phone can skip. */
        .marquee-mask { -webkit-mask-image: none; mask-image: none; }
      }

      /* 3 — Scroll progress.
         A hairline that fills as the page does. Small, but it's the cue
         that tells you the page is a single considered thing with a
         beginning and an end. */
      .scroll-progress {
        position: fixed; top: 0; left: 0; right: 0; height: 2px; z-index: 60;
        transform-origin: 0 50%;
        background: linear-gradient(90deg, var(--coral), var(--teal));
        will-change: transform; pointer-events: none;
      }

      /* 4 — Photos settle.
         A product photo eases down from a hair oversized as it arrives,
         so a grid filling in feels like it's landing rather than blinking. */
      .photo-settle { animation: photoSettle 0.7s cubic-bezier(0.16,1,0.3,1) both; }
      @keyframes photoSettle {
        from { transform: scale(1.06); }
        to   { transform: scale(1); }
      }

      /* 5 — Sticky header on its own GPU layer.
         A sticky element with a backdrop blur is repainted on every single
         scroll frame. Promoting it to its own layer is what stops that
         showing up as stutter on a phone. */
      .header-layer { transform: translateZ(0); will-change: transform; }
      /* The header (18 Dec 2026): a phone has the menu, the logo in the middle, search and the bag; going down the
         page it folds into a capsule */
      .hd header { transition: max-width 0.5s cubic-bezier(0.16,1,0.3,1), padding 0.3s ease, border-radius 0.4s ease, transform 0.42s cubic-bezier(0.16,1,0.3,1); }
      /* folding moves things, it never changes the height: a header that grew and shrank would push the page under the finger */
      .hd { overflow-anchor: none; }
      /* over the page's content the bar must read whatever the browser does with the blur behind it (Safari sometimes
         leaves it sharp): mostly solid once the page has moved, and solid while the menu is open */
      .hd.is-over header { background: color-mix(in srgb, var(--bg-soft) 86%, transparent); }
      .hd.is-menu header { background: color-mix(in srgb, var(--bg-soft) 97%, transparent); }
      .hd-row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; column-gap: 8px; }
      /* the menu */
      .mn { margin-top: 8px; padding: 12px 12px 12px; border-top: 1px solid var(--border); max-height: min(74vh, 620px); overflow-y: auto; font-family: 'Inter', sans-serif; }
      .mn-doors { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .mn-door { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 52px; padding: 0 14px 0 16px; border-radius: 16px; font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 16px; }
      .mn-door span { display: inline-flex; align-items: center; gap: 7px; }
      .mn-door.is-all { background: var(--fg); color: var(--bg); }
      .mn-door.is-sale { background: rgba(255,69,34,0.12); border: 1px solid rgba(255,69,34,0.3); color: var(--coral-text); }
      .mn-label { margin: 16px 4px 8px; font-size: 12px; color: var(--fg-muted); }
      .mn-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .mn-cat { border-radius: 14px; background: var(--bg); padding: 0 14px; min-height: 46px; display: flex; flex-direction: column; justify-content: flex-start; }
      .mn-cat-name { text-align: left; font-size: 15px; font-weight: 500; color: var(--fg); padding: 12px 0; }
      .mn-subs { display: flex; flex-wrap: wrap; gap: 4px 10px; margin: -4px 0 10px; }
      .mn-subs button { font-size: 12px; color: var(--fg-muted); padding: 2px 0; }
      .mn-mine { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border); }
      .mn-mine button { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 10px 4px; border-radius: 14px; font-size: 12.5px; color: var(--fg); background: var(--bg); }
      .mn-look { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 10px; padding: 0 4px; font-size: 13px; color: var(--fg-muted); }
      .hd-left { justify-self: start; display: flex; align-items: center; }
      .hd-btn { width: 40px; height: 40px; display: inline-grid; place-items: center; flex: none; border-radius: 12px; }
      .hd-ic { width: 22px; height: 22px; }
      /* the four marks are drawn to one height and stand on one line: the bag is a tall drawing, so it is set a touch smaller */
      .hd-ic.is-bag { width: 20px; height: 20px; }
      @media (min-width: 1024px) { .hd-left, .hd-phone-only { display: none; } }
      @media (max-width: 1023px) { .hd-wide-only { display: none; } }
      @media (max-width: 359px) { .hd-tiny-hide { display: none; } }
      .hd-count { position: absolute; top: 1px; right: 0; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; font-size: 10px; line-height: 17px; text-align: center; font-family: var(--font-num, inherit); }
      /* the menu mark: two lines, the lower one shorter, as heavy as the other marks' strokes */
      .hd-burger { position: relative; width: 22px; height: 22px; display: block; }
      .hd-burger i { position: absolute; left: 2px; height: 2px; border-radius: 2px; background: currentColor; transition: transform 0.38s cubic-bezier(0.16,1,0.3,1), width 0.3s ease, top 0.38s cubic-bezier(0.16,1,0.3,1); }
      .hd-burger i:first-child { top: 6.5px; width: 18px; }
      .hd-burger i:last-child { top: 13.5px; width: 11px; }
      .hd-burger.is-open i { top: 10px; width: 18px; }
      .hd-burger.is-open i:first-child { transform: rotate(45deg); }
      .hd-burger.is-open i:last-child { transform: rotate(-45deg); }
      /* while the menu is open its tools never step aside for the logo's cart */
      .hd-left:has(.hd-burger.is-open) { opacity: 1 !important; transform: none !important; }
      .hd-right { justify-self: end; }
      .hd-fold { transition: opacity 0.25s ease, transform 0.35s cubic-bezier(0.16,1,0.3,1), width 0.35s cubic-bezier(0.16,1,0.3,1); }
      .hd-announce { transition: transform 0.42s cubic-bezier(0.16,1,0.3,1), opacity 0.25s ease; }
      @media (min-width: 1024px) { .hd-row { display: flex; justify-content: space-between; gap: 12px; } }
      @media (max-width: 1023px) {
        .hd header { max-width: 100%; }
        /* folded: the capsule is the logo's — full size and a little larger, with the bag at its end; the menu and
           search give up their room, and the glass turns almost solid so nothing underneath argues with the letters */
        .hd-logo img:not(.ls-snow) { transition: height 0.42s cubic-bezier(0.16,1,0.3,1); }
        .hd-row { transition: padding 0.3s ease; min-height: 40px; }
        .hd.is-folded header { max-width: 262px; border-radius: 999px; background: color-mix(in srgb, var(--bg-soft) 94%, transparent); }
        .hd.is-folded .hd-row { grid-template-columns: 0fr auto 1fr; column-gap: 0; padding-left: 20px; padding-right: 8px; }
        .hd.is-folded .hd-fold { opacity: 0; transform: scale(0.6); pointer-events: none; width: 0; min-width: 0; overflow: hidden; }
        .hd.is-folded .hd-logo img:not(.ls-snow) { height: 28px; }
        /* an empty bag has nothing to show: the capsule is the logo alone. With something in it, the bag stays within reach */
        .hd.is-folded.is-bare header { max-width: 222px; }
        .hd.is-folded.is-bare .hd-row { grid-template-columns: 0fr auto 0fr; padding-left: 20px; padding-right: 20px; }
        .hd.is-folded.is-bare .hd-right { gap: 0; }
        .hd.is-folded .ls.is-left .ls-stage { clip-path: inset(-40px -30px -14px -56px); }
        .hd.is-folded .ls-cart { display: none; }
        .hd.is-folded { --hd-shift: calc(-1 * var(--ann-h, 0px)); pointer-events: none; }
        .hd.is-folded header { pointer-events: auto; }
        .hd.is-folded .hd-announce { transform: translateY(-60%); opacity: 0; }
      }
      @media (prefers-reduced-motion: reduce) { .hd header, .hd-fold, .hd-announce { transition: none; } }

      /* A number quietly counting up is easy to miss entirely. A single
         beat as it lands is what turns it from something happening into
         something you noticed happening. */
      @keyframes countLand {
        0%   { transform: scale(1); }
        45%  { transform: scale(1.14); }
        100% { transform: scale(1); }
      }
      .count-landed { animation: countLand 0.5s cubic-bezier(0.34, 1.56, 0.64, 1); }

      /* Page transitions.
         Moving between pages used to be an instant swap — the old page
         gone, the new one simply there. A short rise-and-fade makes it
         read as one continuous place you're moving around inside, rather
         than a series of documents. Kept under 400ms: any longer and it
         stops feeling responsive and starts feeling slow. */
      @keyframes pageIn {
        from { opacity: 0; transform: translate3d(0, 10px, 0); }
        to   { opacity: 1; transform: none; }
      }
      .page-in { animation: pageIn 0.38s cubic-bezier(0.16, 1, 0.3, 1) both; }

      /* Cards lean very slightly toward the cursor. Only where there IS a
         cursor, and only a couple of degrees — enough that the grid feels
         responsive to you, not so much that it becomes a toy. */
      @media (hover: hover) and (pointer: fine) {
        .card-tilt { transition: transform 0.35s cubic-bezier(0.16,1,0.3,1); transform-style: preserve-3d; }
      }

      /* Hero pieces drift very gently — enough that the right side of the
         page is alive rather than a static collage, not enough to pull
         attention off the headline. */
      @keyframes heroFloat {
        0%, 100% { translate: 0 0; }
        50%      { translate: 0 -14px; }
      }
      .hero-float {
        animation: heroFloat 6s ease-in-out infinite;
        transition: scale 0.4s cubic-bezier(0.16,1,0.3,1);
      }
      .hero-float:hover { scale: 1.03; }

      /* Swipeable product cards.
         ------------------------------------------------------------
         A shopper had to open a product to discover it had more than one
         photo. Now the card itself swipes, and a short nudge on the first
         one that scrolls into view teaches that without a word of
         instruction — the image drifts a few pixels and settles, the way
         a card does when it's asking to be moved. */
      @keyframes swipeHint {
        0%, 62%, 100% { transform: translate3d(0, 0, 0); }
        72%           { transform: translate3d(-13px, 0, 0); }
        84%           { transform: translate3d(4px, 0, 0); }
      }
      .swipe-hint { animation: swipeHint 2.6s cubic-bezier(0.4, 0, 0.2, 1) 0.9s 2; }

      /* Arrows are for pointers, not fingers — a phone has the swipe and
         doesn't need them taking up space over the photo. The hover media
         query is what distinguishes a device with a real cursor from a
         touchscreen, so they only ever exist where they're useful. */
      .card-arrow { display: none; }
      @media (hover: hover) and (pointer: fine) {
        .card-arrow {
          display: flex; align-items: center; justify-content: center;
          position: absolute; top: 50%; transform: translateY(-50%);
          width: 30px; height: 30px; border-radius: 9999px;
          background: rgba(255,255,255,0.92); color: #14141A;
          box-shadow: 0 2px 10px rgba(0,0,0,0.18);
          opacity: 0; transition: opacity 0.22s ease, transform 0.22s ease;
          z-index: 3; cursor: pointer;
        }
        .card-arrow-left  { left: 8px; }
        .card-arrow-right { right: 8px; }
        /* Revealed by hovering the card, not the arrow itself — otherwise
           you'd have to find an invisible target before it appeared. */
        .group:hover .card-arrow { opacity: 1; }
        .card-arrow:hover { transform: translateY(-50%) scale(1.08); }
      }

      /* the next / previous piece of the category, by its name on the product page */
      /* the product page's top block */
      .pd-top { margin-bottom: 16px; }
      .pd-crumb { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
      .pd-cat { display: inline-flex; align-items: center; gap: 4px; height: 32px; padding: 0 8px 0 12px; border-radius: 999px; background: var(--glass-bg); border: 1px solid var(--glass-border); font-family: 'Inter', sans-serif; font-size: 13px; color: var(--fg-muted); }
      .piece-steps { display: flex; align-items: center; gap: 2px; height: 32px; padding: 0 2px; border-radius: 999px; background: var(--glass-bg); border: 1px solid var(--glass-border); font-size: 13px; color: var(--fg-muted); }
      .piece-steps > span { min-width: 46px; text-align: center; }
      .piece-step { width: 30px; height: 28px; border-radius: 999px; display: flex; align-items: center; justify-content: center; position: relative; color: var(--fg); }
      .pd-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 16px; align-items: start; }
      .pd-name { font-size: 26px; line-height: 1.14; letter-spacing: -0.015em; text-wrap: balance; }
      .pd-price { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; padding-top: 1px; }
      .pd-now { font-size: 26px; line-height: 1.14; }
      .pd-was { font-size: 13px; color: var(--fg-muted); white-space: nowrap; }
      .pd-off { color: var(--coral-text); font-weight: 600; }
      @media (min-width: 768px) { .pd-name, .pd-now { font-size: 32px; } }
      /* the photo's page marks */
      .pg-bars { position: absolute; z-index: 2; top: 0; left: 0; right: 0; display: flex; gap: 3px; padding: 10px 12px 14px; background: linear-gradient(rgba(0,0,0,0.26), rgba(0,0,0,0)); }
      .pg-bar { flex: 1 1 0; min-width: 0; height: 16px; display: flex; align-items: flex-start; }
      .pg-bar.is-new { margin-left: 6px; }
      .pg-bar i { display: block; width: 100%; height: 3px; border-radius: 3px; background: rgba(255,255,255,0.42); transition: background 0.25s ease; }
      .pg-bar.is-on i { background: #fff; box-shadow: 0 0 0 0.5px rgba(0,0,0,0.12); }
      .pg-in { animation: pgIn 0.28s ease both; }
      @keyframes pgIn { from { transform: scale(1.025); } to { transform: none; } }
      @media (prefers-reduced-motion: reduce) { .pg-in { animation: none; } }
      .piece-step::before { content: ""; position: absolute; inset: -5px; }
      /* quick add: the round + on a card's photo (bottom right; the hit area is 44 px) */
      .quick-add {
        position: absolute; right: 10px; bottom: 10px; z-index: 2;
        width: 34px; height: 34px; border-radius: 999px;
        display: flex; align-items: center; justify-content: center; color: var(--fg);
      }
      .quick-add::before { content: ""; position: absolute; inset: -5px; }
      /* the colour dots under a card: a colour with photos can be tapped (24 px to tap, a ring on the colour showing) */
      .card-swatch { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; margin: -4px -2px; border-radius: 999px; position: relative; cursor: pointer; }
      .card-swatch::before { content: ""; position: absolute; inset: -2px; }
      .card-swatch.is-on { box-shadow: 0 0 0 1.5px var(--fg); }
      /* "Added to your bag" after a quick add — floating chrome, so glass */
      .added-note {
        position: fixed; left: 50%; transform: translateX(-50%); z-index: 80;
        width: min(420px, calc(100vw - 24px)); display: flex; align-items: center; gap: 12px;
        padding: 8px 8px 8px 8px; border-radius: 22px; animation: addedIn 0.32s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @keyframes addedIn { from { opacity: 0; transform: translate(-50%, 14px); } to { opacity: 1; transform: translate(-50%, 0); } }
      .added-note-img { width: 40px; height: 50px; border-radius: 12px; object-fit: cover; flex-shrink: 0; background: var(--field-bg); }
      .added-note-btn { flex-shrink: 0; height: 38px; padding: 0 16px; border-radius: 999px; background: var(--fg); color: var(--bg); font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 600; }
      @media (prefers-reduced-motion: reduce) { .added-note { animation: none; } }
      /* the card's photo growing into the product page's (morphOpen): the page itself doesn't rise in meanwhile */
      .vt-morph .page-in { animation: none !important; }
      ::view-transition-group(kanaan-photo) { animation-duration: 0.42s; animation-timing-function: cubic-bezier(0.2, 0.9, 0.25, 1); }
      ::view-transition-old(kanaan-photo), ::view-transition-new(kanaan-photo) { animation-duration: 0.42s; height: 100%; object-fit: cover; }
      ::view-transition-old(root), ::view-transition-new(root) { animation-duration: 0.26s; }
      /* a card's photos side by side, snapping one at a time under the finger (SwatchPanel) */
      .card-strip {
        position: absolute; inset: 0; display: flex;
        overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory;
        overscroll-behavior-x: contain; scrollbar-width: none; -webkit-overflow-scrolling: touch;
        touch-action: pan-x pan-y;
      }
      .card-strip::-webkit-scrollbar { display: none; }
      .card-slide { position: relative; flex: 0 0 100%; height: 100%; scroll-snap-align: center; scroll-snap-stop: always; overflow: hidden; }
      .card-count {
        position: absolute; left: 10px; bottom: 10px; padding: 2px 8px; border-radius: 999px;
        font-size: 11px; color: #fff; background: rgba(18,18,24,0.55); pointer-events: none;
      }
      .card-dots {
        position: absolute; left: 0; right: 0; bottom: 8px;
        display: flex; justify-content: center; gap: 4px;
        pointer-events: none;
      }
      .card-dot {
        width: 5px; height: 5px; border-radius: 9999px;
        background: rgba(255,255,255,0.5);
        box-shadow: 0 1px 2px rgba(0,0,0,0.3);
        transition: width 0.25s ease, background 0.25s ease;
      }
      .card-dot.is-active { width: 14px; background: #fff; }

      /* Skeleton shimmer
         ------------------------------------------------------------
         A product photo that hasn't arrived yet used to leave a flat dark
         rectangle — on a fast scroll the grid looked broken rather than
         loading. This reads as "arriving", which is the truth. */
      @keyframes shimmer { 100% { transform: translateX(100%); } }
      .skeleton {
        position: absolute; inset: 0; overflow: hidden;
        background: var(--field-bg);
        /* Skeletons are only ever mounted while a photo is still loading —
           the moment it arrives React unmounts them, so the animation
           stops with the element. Nothing to pause here; noted so it
           isn't "fixed" later by adding an observer that does nothing. */
      }
      .skeleton::after {
        content: ''; position: absolute; inset: 0;
        transform: translateX(-100%);
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent);
        animation: shimmer 1.4s infinite;
      }
      [data-theme="dark"] .skeleton::after {
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent);
      }

      /* Photos fade in instead of snapping, so a grid filling up during a
         scroll feels like one motion rather than things popping. */
      .ph-img { opacity: 0; transition: opacity 0.35s ease; }
      .ph-img.is-loaded { opacity: 1; }

      /* Scroll performance
         ------------------------------------------------------------
         The homepage stacks glass panels, blurred mesh gradients and a
         grain overlay. All three are expensive to repaint, and the browser
         was repainting sections far off-screen on every scroll frame —
         which is where the stutter came from.

         content-visibility lets it skip work for anything not near the
         viewport entirely. contain-intrinsic-size keeps the scrollbar
         honest by reserving the right height, so nothing jumps. */
      .section-lazy {
        content-visibility: auto;
        contain-intrinsic-size: auto 620px;
      }

      /* Keeps the blurred blobs on the GPU instead of forcing a main-thread
         repaint every frame. */
      .mesh-blob, .sale-glow { transform: translateZ(0); backface-visibility: hidden; }

      /* Sale card */
      @keyframes saleGlow {
        0%, 100% { transform: translate(-10%, -10%) scale(1); opacity: 0.55; }
        50% { transform: translate(10%, 10%) scale(1.25); opacity: 0.8; }
      }
      .sale-glow {
        position: absolute; right: -20%; bottom: -40%;
        width: 70%; padding-bottom: 70%;
        border-radius: 9999px;
        background: radial-gradient(circle, rgba(255,69,34,0.55) 0%, transparent 70%);
        filter: blur(30px);
        animation: saleGlow 9s ease-in-out infinite;
        will-change: transform, opacity;
        pointer-events: none;
      }
      .sale-card { transition: transform 0.4s cubic-bezier(0.16,1,0.3,1), border-color 0.3s ease; }
      .sale-card:hover { transform: translateY(-3px); border-color: rgba(255,69,34,0.9); }

      @media (prefers-reduced-motion: reduce) {
        .pick-backdrop, .pick-sheet, .pick-size, .pick-size.is-on, .size-nudge, .buy-size.is-on,
        .mesh-blob, .hero-fade-1, .hero-fade-2, .hero-fade-3, .hero-fade-4, .dock-in, .fab-pulse::before, .search-fade, .search-rise, .sale-glow, .promise-divider, .skeleton::after, .marquee-track, .photo-settle, .swipe-hint, .hero-float, .page-in, .count-landed { animation: none !important; }
        .kinetic-line > span { animation: none !important; transform: none !important; }
        .promise-chip, .promise-chip::after { animation: none !important; }
        .promise-chip { opacity: 1 !important; }
        .promise-divider { opacity: 1 !important; }
      }

      .tap-scale { transition: transform 0.15s ease; }

      /* شريط التنقل السفلي — حصري للتطبيق. env(safe-area-inset-bottom)
         بيحسب مساحة أزرار التنقل الأصلية بأندرويد (gesture bar) حتى
         الشريط ما يضل ملزوق تحتها مباشرة. */
      /* ---------- ANIMATED SPLASH (التطبيق بس) ---------- */
      .splash-root {
        position: fixed; inset: 0; z-index: 999;
        display: flex; flex-direction: column;
        align-items: center; justify-content: center;
        background: var(--bg);
        overflow: hidden;
        animation: splashOut 0.45s cubic-bezier(0.4,0,0.2,1) ${SPLASH_TOTAL_MS - 450}ms both;
      }
      .splash-glow {
        position: absolute;
        width: 340px; height: 340px; border-radius: 50%;
        background: radial-gradient(circle, var(--coral) 0%, transparent 70%);
        filter: blur(50px); opacity: 0;
        animation: splashGlow 1.5s ease-out both;
      }
      .splash-ring {
        position: absolute;
        width: 120px; height: 120px; border-radius: 50%;
        border: 2px solid var(--coral);
        opacity: 0;
        animation: splashRing 1.25s cubic-bezier(0.16,1,0.3,1) 0.28s both;
      }
      .kanaan-sharpen { transition: opacity 0.28s ease; }
      @media (prefers-reduced-motion: reduce) { .kanaan-sharpen { transition: none; } }
      .splash-logo-wrap { position: relative; display: inline-block; overflow: hidden; }
      .splash-logo {
        display: block; width: 210px; height: auto;
        filter: var(--logo-filter);
        animation: splashLogo 0.95s cubic-bezier(0.34,1.56,0.64,1) 0.12s both;
      }
      .splash-sheen {
        /* Animating the left property makes the browser redo layout every frame.
           Positioning it once and moving it with a transform instead is
           the same effect with none of that — and this runs during app
           startup, the moment the device is busiest. */
        position: absolute; top: 0; bottom: 0; left: 0; width: 45%;
        background: linear-gradient(100deg, transparent, rgba(255,255,255,0.75), transparent);
        animation: splashSheen 0.85s ease-in-out 0.75s both;
      }
      .splash-tagline {
        margin-top: 14px;
        font-family: 'Space Grotesk', sans-serif;
        font-size: 10px; font-weight: 600;
        letter-spacing: 0.42em; text-indent: 0.42em;
        color: var(--fg-muted);
        animation: splashTagline 0.7s ease-out 0.68s both;
      }
      @keyframes splashLogo {
        0%   { opacity: 0; transform: scale(0.72) translateY(14px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
      @keyframes splashGlow {
        0%   { opacity: 0; transform: scale(0.4); }
        45%  { opacity: 0.30; transform: scale(1.05); }
        100% { opacity: 0.16; transform: scale(1); }
      }
      @keyframes splashRing {
        0%   { opacity: 0; transform: scale(0.5); }
        35%  { opacity: 0.5; }
        100% { opacity: 0; transform: scale(3.6); }
      }
      @keyframes splashSheen {
        0%   { transform: translateX(-160%) skewX(-18deg); opacity: 0; }
        35%  { opacity: 1; }
        100% { transform: translateX(290%) skewX(-18deg); opacity: 0; }
      }
      @keyframes splashTagline {
        0%   { opacity: 0; transform: translateY(8px); letter-spacing: 0.2em; }
        100% { opacity: 1; transform: translateY(0); letter-spacing: 0.42em; }
      }
      @keyframes splashOut {
        0%   { opacity: 1; transform: scale(1); }
        100% { opacity: 0; transform: scale(1.06); visibility: hidden; }
      }
      @media (prefers-reduced-motion: reduce) {
        .splash-root, .splash-glow, .splash-ring, .splash-logo, .splash-sheen, .splash-tagline {
          animation-duration: 0.01ms !important;
          animation-delay: 0ms !important;
        }
        .splash-root { animation: none !important; }
      }

      /* min-height بدل height ثابت: لو المستخدم مكبّر خط النظام، النص
         بيحتاج مساحة أطول — بارتفاع ثابت كان بيطلع برا الشريط. هيك
         الشريط بيتمدد لتحت بهدوء بدل ما ينكسر. */
      .native-tab-bar {
        min-height: 60px;
      }
      /* نفس المنطق للبادجات: بدل أبعاد ثابتة بتقص الرقم لما يكبر الخط،
         منخلي الحد الأدنى ثابت والباقي بيتمدد مع المحتوى. */
      .native-badge {
        min-width: 1.25em;
        min-height: 1.25em;
        padding: 0 0.35em;
        line-height: 1;
      }

      /* انتقالات الصفحات — حصري للتطبيق. الصفحة الجديدة بتنزلق من
         اليمين لما نفتح شي جديد، ومن اليسار لما نرجع، بدل ما تظهر
         فجأة. */
      @keyframes pageSlideForward {
        from { opacity: 0; transform: translateX(28px); }
        to   { opacity: 1; transform: translateX(0); }
      }
      @keyframes pageSlideBack {
        from { opacity: 0; transform: translateX(-28px); }
        to   { opacity: 1; transform: translateX(0); }
      }
      .page-slide-forward { animation: pageSlideForward 0.32s cubic-bezier(0.16,1,0.3,1) both; }
      .page-slide-back { animation: pageSlideBack 0.32s cubic-bezier(0.16,1,0.3,1) both; }
      .tap-scale:active { transform: scale(0.94); }

      ::selection { background: var(--coral); color: #fff; }
    `}</style>
  );
}

/* ============================================================
   HEADER
   ============================================================ */
function Header({ cartCount, likesCount = 0, onHome, onCart, onSearch, onSale, onFavorites, menuOpen, setMenuOpen, goCatalog, navigate }) {
  const [scrolled, setScrolled] = useState(false);
  // going down the page, a phone's header folds into a small capsule (the logo and the bag) and the bar above it
  // steps away, so the pieces get the screen; it opens again as soon as the page is pulled back up
  const [folded, setFolded] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      if (y < 90) setFolded(false);
      else if (y - last > 10) setFolded(true);
      else if (last - y > 10) setFolded(false);
      if (Math.abs(y - last) > 10) last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // how far the capsule rises when it folds: the height of the bar above it
  const hdRef = useRef(null), annRef = useRef(null);
  useEffect(() => {
    const el = annRef.current, box = hdRef.current;
    if (!el || !box) return;
    const set = () => { const h = box.querySelector("header"); box.style.setProperty("--ann-h", `${h ? Math.max(0, h.offsetTop - el.offsetTop) : el.offsetHeight}px`); };
    set();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(set); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={hdRef} className={`sticky top-0 z-40 px-3 sm:px-6 pt-3 header-layer hd ${folded && !menuOpen ? "is-folded" : ""} ${cartCount > 0 ? "" : "is-bare"} ${scrolled ? "is-over" : ""} ${menuOpen ? "is-menu" : ""}`} data-testid="site-header">
      <div ref={annRef} className="hd-announce"><div><AnnounceBar navigate={navigate} /></div></div>
      <header className="glass max-w-6xl mx-auto rounded-2xl" style={{ paddingTop: 8, paddingBottom: 8, transform: "translate3d(0, var(--hd-shift, 0px), 0)", willChange: "transform" }}>
        {/* a phone: the menu on the left, the logo in the middle, search and the bag on the right;
            a computer: the logo, the sections, then the tools */}
        <div className="hd-row px-2 sm:px-4">
          {/* a phone: two tools on each side of the logo, every one in the same 40 px box with the same line weight */}
          <div className="hd-left">
            <button className="hd-btn hd-fold tap-scale" onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? "Close the menu" : "Menu"} aria-expanded={menuOpen} tabIndex={folded && !menuOpen ? -1 : 0}>
              {/* the menu mark: two lines, the lower one shorter; they cross into an X while the menu is open */}
              <span className={`hd-burger ${menuOpen ? "is-open" : ""}`} aria-hidden="true"><i /><i /></span>
            </button>
            <button onClick={onSearch} className="hd-btn hd-fold tap-scale" aria-label="Search products" tabIndex={folded && !menuOpen ? -1 : 0}>
              <Search className="hd-ic" strokeWidth={1.9} />
            </button>
          </div>
          <button onClick={onHome} className="hd-logo flex items-center tap-scale shrink-0" aria-label={STORE_NAME}>
            <LogoMark variant="compact" className="h-6 sm:h-8 w-auto" festive />
          </button>

          <nav className="hidden lg:flex items-center gap-5 font-body text-sm">
            <button onClick={onHome} className="hover:text-coral transition-colors">Home</button>
            <ShopMenu goCatalog={goCatalog} />
            <button onClick={onSale} className="hover:opacity-80 transition-opacity flex items-center gap-1.5" style={{ color: "var(--coral)" }}>
              <Tag className="w-3.5 h-3.5" /> Sale
            </button>
          </nav>

          <div className="hd-right flex items-center lg:gap-2">
            <span className="hidden lg:block"><SegmentedToggle /></span>
            <button onClick={onSearch} className="hd-btn hd-wide-only tap-scale hover:text-coral transition-colors" aria-label="Search products">
              <Search className="hd-ic" strokeWidth={1.9} />
            </button>
            {/* the pieces you saved with the heart, on the website too */}
            {/* a phone always has the heart: it is the bag's partner on this side, as search is the menu's on the other */}
            <button onClick={onFavorites} className={`hd-btn hd-fold relative tap-scale hover:text-coral transition-colors hd-tiny-hide ${likesCount > 0 ? "" : "hd-phone-only"}`} aria-label={likesCount ? `Saved pieces (${likesCount})` : "Saved pieces"} tabIndex={folded && !menuOpen ? -1 : 0}>
              <Heart className="hd-ic" strokeWidth={1.9} />
              {likesCount > 0 && <span className="hd-count" style={{ background: "var(--fg)", color: "var(--bg)" }}>{likesCount}</span>}
            </button>
            {/* My Kanaan (the website): from tablets up here, on a phone in the menu */}
            {!isNativeApp && <AccountLink navigate={navigate} className="hidden sm:inline-flex" />}
            <button onClick={onCart} className={`hd-btn relative tap-scale hover:text-coral transition-colors ${cartCount > 0 ? "" : "hd-fold"}`} aria-label="Cart" tabIndex={folded && !menuOpen && !cartCount ? -1 : 0}>
              <ShoppingBag className="hd-ic is-bag" strokeWidth={2} />
              {cartCount > 0 && <span className="hd-count bg-coral text-white">{cartCount}</span>}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="mn lg:hidden" data-testid="menu-panel">
            {/* two doors first, then every section in two columns, then what is yours */}
            <div className="mn-doors">
              <button type="button" className="mn-door is-all tap-scale" onClick={() => goCatalog("all")}>
                <span>Shop all</span><ArrowRight className="w-4 h-4" />
              </button>
              <button type="button" className="mn-door is-sale tap-scale" onClick={onSale}>
                <span><Tag className="w-4 h-4" /> Sale</span><ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <p className="mn-label">Sections</p>
            <div className="mn-grid">
              {CATEGORIES.map((c) => {
                const subs = subsFor(c.id);
                return (
                  <div key={c.id} className="mn-cat">
                    <button type="button" onClick={() => goCatalog(c.id)} className="mn-cat-name tap-scale">{c.label}</button>
                    {subs.length > 0 && (
                      <div className="mn-subs">
                        {subs.map((sb) => (
                          <button key={sb.id} type="button" onClick={() => goCatalog(c.id, sb.id)} className="tap-scale">{sb.label}</button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mn-mine">
              <button type="button" className="tap-scale" onClick={onHome}><HomeIcon className="w-4 h-4" /><span>Home</span></button>
              <button type="button" className="tap-scale" onClick={onFavorites}><Heart className="w-4 h-4" /><span>Saved{likesCount ? ` (${likesCount})` : ""}</span></button>
              {!isNativeApp && (
                <button type="button" className="tap-scale" onClick={() => { setMenuOpen(false); navigate("/account"); }} data-testid="menu-account"><User className="w-4 h-4" /><span>My Kanaan</span></button>
              )}
            </div>
            <div className="mn-look">
              <span>Light or dark</span>
              <SegmentedToggle />
            </div>
          </div>
        )}
      </header>
    </div>
  );
}

/* ============================================================
   HOME
   ============================================================ */
/* A slow band of the things that actually close a sale here — delivery,
   cash on delivery, where the shop is. Sits between the hero and the
   products as a seam, so the two read as one page rather than two
   stacked blocks.

   The list is rendered twice and the track slides by exactly half its
   width; at that moment the second copy sits precisely where the first
   started, so the loop never shows a seam. */
function ValueMarquee() {
  const items = [
    "Delivery across Lebanon",
    "Cash on delivery",
    "3-day exchanges",
    "Saida, Lebanon",
    "Premium. Fresh. Always.",
  ];
  const strip = [...items, ...items];
  const marqueeRef = usePauseOffscreen();
  return (
    /* Was full-bleed while everything else on the page is held to the same
       max width, so it ran out past both edges and broke the page's
       margins. It sits inside the container now, and the text carries
       enough weight to actually be read rather than fading into the
       background. */
    <div className="px-4 sm:px-6">
      <div
        className="marquee-mask overflow-hidden py-3.5 max-w-6xl mx-auto rounded-2xl"
        aria-hidden="true"
        style={{ border: "1px solid var(--border)", background: "var(--glass-bg)" }}
      >
        <div className="marquee-track" ref={marqueeRef}>
          {strip.map((label, i) => (
            <span key={i} className="flex items-center flex-shrink-0">
              <span
                className="font-body font-medium px-6 whitespace-nowrap"
                style={{ fontSize: "0.86rem", color: "var(--fg)", opacity: 0.78, letterSpacing: "0.01em" }}
              >
                {label}
              </span>
              <span style={{ width: 5, height: 5, borderRadius: 9999, background: "var(--coral)" }} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Hairline at the very top that fills as the page does. Scales one element
   horizontally rather than animating a width, so keeping it in sync while
   scrolling costs nothing. */
function ScrollProgress() {
  const [p, setP] = useState(0);
  const { reducedMotion } = useApp();

  useEffect(() => {
    let raf = 0, ticking = false;
    const update = () => {
      const doc = document.documentElement;
      const max = (doc.scrollHeight || 0) - window.innerHeight;
      setP(max > 0 ? Math.min(1, Math.max(0, (window.scrollY || 0) / max)) : 0);
      ticking = false;
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (reducedMotion) return null;
  return <div className="scroll-progress" style={{ transform: `scaleX(${p})` }} aria-hidden="true" />;
}

/* Scroll-linked hero motion.

   The homepage read as separate blocks stacked on top of each other
   rather than one designed page. Tying the hero to the scroll position
   gives the whole thing a spine: the gradient drifts and the headline
   settles back as you move down, so scrolling feels like moving through
   something continuous.

   Cheap by construction — it only ever writes `transform` and `opacity`,
   both of which the GPU handles without a layout pass, and it reads the
   scroll position once per animation frame rather than on every one of
   the dozens of scroll events a fast flick fires. */
function useHeroParallax() {
  const [y, setY] = useState(0);
  const { reducedMotion } = useApp();

  useEffect(() => {
    if (reducedMotion) return;
    let raf = 0;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      raf = requestAnimationFrame(() => {
        // Only the first screenful matters; past that the hero is gone.
        setY(Math.min(window.scrollY || 0, 700));
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [reducedMotion]);

  return y;
}

/* The app's place on the homepage (src/components/AppPromo.jsx): the rail,
   the swing tag and the phone, as on the app's Google Play page. Shared by
   the homepage and the previous HomeView. */
function AppTeaser({ appExclusiveCount = 0 }) {
  return <AppShelf appExclusiveCount={appExclusiveCount} />;
}

function HomeView({ products, loading, goCatalog, goSale, openProduct, likes, toggleLike, appExclusiveCount }) {
  useEffect(() => {
    document.title = `${STORE_NAME} — Menswear from Saida, Lebanon`;
  }, []);

  /* "New in" used to be simply the 12 most recent products, which meant
     adding ten pairs of trousers in one sitting filled the entire homepage
     with trousers. Taking the two newest from each category instead keeps
     the shop looking like a shop — several kinds of thing, all of them
     recent — no matter how the stock happens to arrive.

     Categories are visited in the site's own order, newest first within
     each, and anything left over backfills to 12 so the grid never ends
     ragged. */
  const featured = useMemo(() => {
    const PER_CATEGORY = 2;
    const TOTAL = 12;
    const picked = [];
    const used = new Set();

    for (const c of CATEGORIES) {
      const fromCategory = products.filter((p) => p.category === c.id).slice(0, PER_CATEGORY);
      for (const p of fromCategory) {
        picked.push(p);
        used.add(p.id);
      }
    }

    // Newest first across the whole selection, so the freshest arrivals
    // still lead regardless of which category they came from.
    picked.sort((a, b) => products.indexOf(a) - products.indexOf(b));

    /* Backfill, if the shop doesn't yet stock enough categories to reach
       twelve. Takes a third from every category, then a fourth, and so on
       — rather than emptying one category into the gap, which would put
       us back where we started. */
    let round = PER_CATEGORY;
    while (picked.length < TOTAL && round < 12) {
      let addedThisRound = false;
      for (const c of CATEGORIES) {
        if (picked.length >= TOTAL) break;
        const next = products.filter((p) => p.category === c.id)[round];
        if (next && !used.has(next.id)) {
          picked.push(next);
          used.add(next.id);
          addedThisRound = true;
        }
      }
      if (!addedThisRound) break; // nothing left anywhere
      round++;
    }

    picked.sort((a, b) => products.indexOf(a) - products.indexOf(b));
    return picked.slice(0, TOTAL);
  }, [products]);
  const onSale = useMemo(() => products.filter(isOnSale), [products]);
  const saleCount = onSale.length;
  const maxDiscount = saleCount ? Math.max(...onSale.map((p) => p.discount)) : 0;
  const [spot, setSpot] = useState({ x: 50, y: 50 });
  const scrollY = useHeroParallax();
  const heroRef = usePauseOffscreen();

  // Two photographed pieces for the desktop hero. Skipped entirely if the
  // shop doesn't have two products with real photos yet.
  const heroPicks = useMemo(
    () => products.filter((p) => p.active !== false && getImages(p).length > 0).slice(0, 2),
    [products]
  );

  const onHeroMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
  };

  return (
    <div>
      <ScrollProgress />
      {/* The hero starts ABOVE the header, not below it.

          Before, the page began where the header ended, so the top of the
          screen was a plain grey strip with the header sitting in it and
          the colour only starting underneath — the header read as pasted
          on rather than part of the page. Pulling the section up by the
          header's height puts the glow behind it, and the padding below
          puts it back so nothing is covered. The chip still clears the
          header, which is what the padding was added for originally. */}
      {/* Pausing the whole hero covers everything inside it at once — the
          drifting glow, the breathing delivery chips, the floating product
          pair. Once you've scrolled past, none of it needs a single frame
          of work. */}
      <section
        ref={heroRef}
        onMouseMove={onHeroMove}
        className="relative px-4 sm:px-6 pb-14 sm:pb-20 overflow-hidden"
        style={{ marginTop: "calc(-1 * var(--header-h))", paddingTop: "calc(var(--header-h) + 3.5rem)" }}
      >
        {/* The gradient drifts slower than the page — the depth cue that
            makes the hero feel like a layer rather than a flat block.

            This wrapper MUST be positioned. A transform turns an element
            into the containing block for its absolutely-positioned
            children, and as a plain flow div this one had zero height —
            so the mesh inside it, sized with inset:0, collapsed to nothing
            and got clipped away entirely. That's the moment the glow
            vanished: not a colour problem, a layout one. */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ transform: `translate3d(0, ${scrollY * 0.28}px, 0)`, willChange: "transform" }}
        >
          <MeshBackground variant="hero" />
        </div>
        <div className="pointer-events-none absolute inset-0 transition-opacity duration-300" style={{ background: `radial-gradient(600px circle at ${spot.x}% ${spot.y}%, rgba(255,255,255,0.06), transparent 60%)` }} />
        {/* Content eases back and fades as it leaves, so the handover to the
            next section is a movement rather than a hard cut. */}
        <div
          className="max-w-6xl mx-auto relative"
          style={{
            /* The hero used to fade as you scrolled past it while every
               other section stayed sharp — which read as the top of the
               page being washed out rather than as a deliberate handoff.
               The parallax shift stays (that's the depth cue); the fade
               is gone, so the whole page now holds the same contrast. */
            transform: `translate3d(0, ${scrollY * -0.08}px, 0)`,
            willChange: "transform",
          }}
        >
          <div className="mb-6 hero-fade-1">
            <GlassChip tone="coral">
              <MapPin className="w-3 h-3" /> Saida, Lebanon
            </GlassChip>
          </div>
          {/* Each line rises out of its own clipping window — the hero
              moment the page was missing. */}
          <h1 className="font-display font-bold text-5xl sm:text-7xl leading-[1.05] max-w-3xl">
            <span className="kinetic-line kinetic-1"><span>Kanaan Shop</span></span>
            <span className="kinetic-line kinetic-2 text-coral"><span>Everyday wear, refined</span></span>
          </h1>
          <p className="font-body text-muted text-base sm:text-lg max-w-xl mt-5 hero-fade-3">
            Timeless everyday pieces, thoughtfully selected with quality fabrics and flattering cuts.
          </p>
          {/* The promise line gets its own row: two glass chips that slide in
              one after the other, with a soft breathing glow — the first thing
              a Lebanese shopper wants to know, made unmissable. */}
          <div className="flex items-center gap-2.5 mt-4 flex-wrap">
            <span className="glass promise-chip promise-chip-1 inline-flex items-center gap-2 rounded-full px-4 py-2 font-body text-sm">
              <Truck className="w-4 h-4 text-teal" /> Delivery across Lebanon
            </span>
            <span className="promise-divider" aria-hidden="true" />
            <span className="glass promise-chip promise-chip-2 inline-flex items-center gap-2 rounded-full px-4 py-2 font-body text-sm">
              <ShieldCheck className="w-4 h-4 text-teal" /> Cash on delivery
            </span>
          </div>
          <div className="flex items-center gap-3 mt-8 hero-fade-4">
            <Magnetic>
              <button onClick={() => goCatalog("all")} className="glass glass-btn rounded-full font-body font-medium px-6 py-3 tap-scale" style={{ background: "var(--coral)", color: "#fff", borderColor: "var(--coral)" }}>
                Shop now
              </button>
            </Magnetic>
            <button onClick={() => goCatalog("sets")} className="glass rounded-full font-body px-6 py-3 tap-scale hover:opacity-80 transition-opacity">
              Explore pairings
            </button>
          </div>

          {/* On a laptop the hero text only ever filled the left half and
              the right half sat empty — the headline was sized for a phone
              and simply left a hole on a wide screen. These two products
              fill it with the thing the page is actually selling, and they
              only exist from lg upwards, so nothing changes on mobile. */}
          {heroPicks.length === 2 && (
            <div className="hidden lg:block absolute right-0 top-1/2" style={{ transform: "translateY(-50%)", width: 380 }}>
              <div className="relative" style={{ height: 420 }}>
                {heroPicks.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => openProduct(p)}
                    className="absolute rounded-3xl overflow-hidden hero-float"
                    style={{
                      width: 210,
                      aspectRatio: "4/5",
                      // Overlapped and slightly rotated so they read as a
                      // considered pair, not a second grid.
                      left: i === 0 ? 0 : 140,
                      top: i === 0 ? 0 : 96,
                      transform: `rotate(${i === 0 ? -4 : 5}deg)`,
                      zIndex: i,
                      boxShadow: "0 18px 50px rgba(20,20,26,0.18)",
                      animationDelay: `${i * 1.6}s`,
                    }}
                    aria-label={p.name}
                  >
                    <img
                      src={thumbUrlFor(getImages(p)[0]) || getImages(p)[0]}
                      alt={p.name}
                      className="w-full h-full"
                      style={{ objectFit: "cover" }}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <ValueMarquee />


      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 section-lazy">
        <div className="grid grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-4">
          <Reveal className="col-span-2">
            {/* Only the small "Explore the drop" link used to be tappable —
                the Sale card right below it is a button edge to edge, so
                tapping this one anywhere but that link did nothing. Now the
                whole card is the target, and it lifts on press the same way
                its neighbour does. */}
            <button
              onClick={() => goCatalog("all")}
              className="glass glass-sheen sale-card group rounded-3xl p-6 h-full w-full flex flex-col justify-between relative overflow-hidden text-left tap-scale"
              style={{ minHeight: 150 }}
              aria-label="New season just landed — explore the drop"
            >
              <MeshBackground variant="card" />
              <span className="relative block">
                <Sparkles className="w-5 h-5 text-coral mb-3" />
                <span className="block font-display font-bold text-xl leading-snug">New season<br />just landed</span>
              </span>
              <span className="relative font-body text-sm text-coral mt-4 inline-flex items-center gap-1.5">
                Explore the drop
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </span>
            </button>
          </Reveal>

          {/* Sits directly under "New season", same width. Only appears when
              something is actually discounted — a Sale door opening onto an
              empty room does more harm than good. */}
          {saleCount > 0 && (
            <Reveal className="col-span-2 lg:row-start-2" delay={60}>
              <SaleCard onOpen={goSale} count={saleCount} maxDiscount={maxDiscount} />
            </Reveal>
          )}
          {[
            { icon: Truck, label: "Delivery all over Lebanon" },
            { icon: ShieldCheck, label: "Cash on delivery" },
            { icon: RotateCcw, label: "3-day exchanges" },
            { icon: BadgeCheck, label: "Premium. Fresh. Always." },
          ].map(({ icon: Icon, label }, i) => (
            <Reveal key={label} delay={i * 80}>
              <div className="glass rounded-3xl p-5 h-full flex flex-col justify-between" style={{ minHeight: 150 }}>
                <Icon className="w-5 h-5 text-teal" />
                <span className="font-body text-sm text-muted mt-3">{label}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14 section-lazy">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display font-bold text-2xl">New in</h2>
          <button onClick={() => goCatalog("all")} className="font-body text-sm text-coral hover:underline">See all</button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
          {loading && featured.length === 0
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-2xl glass" style={{ aspectRatio: "4/5", opacity: 0.5 }} />
              ))
            : featured.map((p, i) => (
                <Reveal key={p.id} delay={i * 60}>
                  <ProductCard product={p} onOpen={openProduct} liked={likes.includes(p.id)} onToggleLike={toggleLike} />
                </Reveal>
              ))}
        </div>
        {!loading && featured.length === 0 && (
          <p className="font-body text-muted text-sm text-center py-8">Products are on their way — check back soon.</p>
        )}
      </section>

      {/* Mobile app teaser — bento-style, moved here from the footer */}
      <AppTeaser appExclusiveCount={appExclusiveCount} />
    </div>
  );
}

/* ============================================================
   NATIVE HOME — الصفحة الرئيسية الحصرية للتطبيق (أندرويد/آيفون).
   عمداً مبنية مختلفة تماماً عن هوم الموقع: مش صفحة تسويقية بمقدمة
   وشرح، إنما "dashboard" سريع بأسلوب تطبيقات التسوق الحقيقية —
   ترحيب، وصول سريع لكل قسم ببلاطات، وشريط "جديد" أفقي. أول ثانية
   بتفتح فيها التطبيق لازم تحس فرق واضح عن فتح الموقع بالمتصفح.
   ============================================================ */
/* ============================================================
   SPOTLIGHT CARD — بطاقة تحريرية بمنتج واحد مميز، بصورة حقيقية
   كبيرة، بدل ما كل شي عالهوم يبين متل بعضه بشبكة موحّدة.
   ============================================================ */
function SpotlightCard({ product, onOpen }) {
  const img = getImages(product)[0];
  return (
    <button
      onClick={() => onOpen(product)}
      className="relative w-full rounded-3xl overflow-hidden text-left tap-scale block"
      style={{ aspectRatio: "16/11" }}
    >
      {img ? (
        <img src={bigUrlFor(img)} alt={product.name} className="absolute inset-0 w-full h-full object-cover" onError={photoFallback(img)} />
      ) : (
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, var(--coral), #ff7a52)" }} />
      )}
      <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(10,10,12,0.85), rgba(10,10,12,0.05) 60%)" }} />
      <div className="absolute bottom-0 left-0 right-0 p-4">
        <GlassChip tone="coral">Just landed</GlassChip>
        <p className="font-display font-bold text-xl mt-2 leading-tight" style={{ color: "#fff" }}>{product.name}</p>
        <p className="font-num text-base mt-0.5" style={{ color: "rgba(255,255,255,0.9)" }}>{money(effectivePrice(product))}</p>
      </div>
    </button>
  );
}

/* what the app's home directions (src/home/AppHomes.jsx) borrow from here */
const APP_HOME_KIT = { getImages, thumbUrlFor, bigUrlFor, photoFallback, effectivePrice, money, isOnSale, CATEGORIES, LogoMark, ProductCard };

/* The app's home is src/home/AppHomes.jsx ("Kanaan": the shop front, the bag and the hearts, the newest piece
   on its swing tag, the sections walked as tiles) — chosen by the owner on 27 Nov 2026 over the old
   dashboard-style home (greeting, counters, icon grid). */

/* ============================================================
   PRIVACY POLICY — صفحة حقيقية منشورة، مطلوبة من Google Play
   (ومن Apple لاحقاً) كرابط فعلي بصفحة المتجر. النص بيعكس فعلياً
   شو البيانات يلي بيجمعها الموقع/التطبيق — ما في شي مبالغ فيه أو
   ناقص عن الواقع.
   ============================================================ */
function PrivacyPolicyView() {
  useEffect(() => {
    document.title = `Privacy Policy — ${STORE_NAME}`;
  }, []);

  const Section = ({ title, children }) => (
    <div className="mb-7">
      <h2 className="font-display font-bold text-lg mb-2">{title}</h2>
      <div className="font-body text-sm text-muted leading-7 space-y-2">{children}</div>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display font-bold text-3xl mb-1">Privacy Policy</h1>
      <p className="font-body text-sm text-muted mb-8">Last updated: {new Date().toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })}</p>

      <Section title="Who we are">
        <p>{STORE_NAME} is a menswear brand based in Saida, Lebanon, operating this website and mobile app. This policy explains what information we collect when you use either, and how it's used.</p>
      </Section>

      <Section title="Information we collect">
        <p><strong>When you place an order:</strong> your name, phone number, delivery address, and any notes you add, together with the pieces you ordered. This is sent as a WhatsApp message to our order number and stored in our order system so we can prepare and track your delivery. Your phone number is also used to tell whether a first-order welcome offer applies.</p>
        <p><strong>How the store is used (anonymous):</strong> the website and the app tell us which pages and products you look at, how long you stay on a page, what you add to or remove from your bag and favorites, what you search for, and when you tap WhatsApp. This helps us see what customers want. It is linked to a random number made on your device. This number is not your name or phone number, and we don't use cookies or advertising IDs for it. It stays in our own store system and is never used for advertising.</p>
        <p><strong>Cart, favorites, and recently viewed items:</strong> kept on your device so they're there next time. The items in your bag are also included in the anonymous usage events above, and in your order when you check out.</p>
        <p><strong>Reviews:</strong> after an order we may send you a link to review what you bought. If you write one, we keep your rating, your words, and your first name with the initial of your last name (for example "Rami H."), and we only show it on the store after we've read it.</p>
        <p><strong>My Kanaan account (website only, optional):</strong> if you choose to sign in on the website, you confirm your phone number by sending us one WhatsApp message. We then show you your orders, and keep your favorites, bag and back-in-stock requests with your account so we can follow up on WhatsApp.</p>
        <p><strong>Push notifications (app only):</strong> if you allow notifications, we store a device identifier (not tied to your name) so we can send you updates about sales and new arrivals. You can turn this off anytime in your phone's settings.</p>
        <p><strong>Basic technical data:</strong> standard web request information (like IP address and browser type), handled by our hosting provider for security and performance. It is not used for advertising.</p>
      </Section>

      <Section title="What we don't collect">
        <p>We don't require an account, a password, or an email address to shop. Orders are paid cash on delivery, or in the Whish Money app when Whish is offered at checkout. A Whish payment happens on Whish's own page: we only learn that it went through (and the Whish number it came from), never a password, a code or any card. We don't access your contacts, photos, location, camera or microphone.</p>
      </Section>

      <Section title="Who we share information with">
        <p>Your order details are shared with our delivery process only. We use the following services to run the store, each governed by their own privacy policy: Cloudflare (hosting and data storage), Google Firebase (push notification delivery), WhatsApp (order communication), and Whish Money (online payment, when you choose it). We do not sell personal information to anyone, and we don't use advertising networks or third-party tracking.</p>
      </Section>

      <Section title="How long we keep it">
        <p>Order information is kept for as long as needed for business and inventory records. Anonymous usage events are kept to see how the store is doing over time. Push notification identifiers are removed automatically if the app is uninstalled or notifications are disabled.</p>
      </Section>

      <div id="delete" />
      <Section title="Deleting your information">
        <p>To have your information deleted from {STORE_NAME} (the website and the Android and iPhone apps):</p>
        <p>1. Message us on WhatsApp from the phone number you ordered with. The number is on our homepage and checkout page.</p>
        <p>2. Write "Delete my data". We'll confirm on WhatsApp once it's done.</p>
        <p><strong>What we delete:</strong> your name, phone number, delivery addresses and notes, your reviews, your My Kanaan account with its saved pieces and back-in-stock requests, and the app's notification identifier.</p>
        <p><strong>What we keep:</strong> the amounts and pieces of past orders, without your name, phone or address, because we need them for our accounts and stock.</p>
        <p>The anonymous usage number and your bag, favorites and recently viewed pieces live on your device: clear the app's storage, reinstall the app or clear your browser's data to remove them.</p>
      </Section>

      <Section title="Children">
        <p>{STORE_NAME} is not directed at children, and we don't knowingly collect information from anyone under 13.</p>
      </Section>

      <Section title="Your choices">
        <p>You can ask us to delete your order history or stop contacting you at any time by reaching out on WhatsApp. You can also clear your cart, favorites, browsing history and the random usage number at any time by clearing your browser or app storage (or reinstalling the app).</p>
      </Section>

      <Section title="Contact us">
        <p>Questions about this policy or your information? Message us on WhatsApp. The number is on our homepage and checkout page.</p>
      </Section>
    </div>
  );
}

/* ============================================================
   APP EXCLUSIVES — صفحة "See all" للمنتجات الحصرية. بما إنو الـ
   API أصلاً بتصفّي هالمنتجات عن غير التطبيق (هيدر X-Kanaan-Client)،
   هاي الصفحة عملياً ما رح توصلها فاضية أو خطأ لو حد فتحها بالموقع —
   بس منحطلها بوابة صريحة كمان كطبقة حماية إضافية وتوضيح للمستخدم.
   ============================================================ */
function ExclusivesView({ products, loading, likes, openProduct, toggleLike }) {
  useEffect(() => {
    document.title = `App Exclusives — ${STORE_NAME}`;
  }, []);

  if (!isNativeApp) return <ExclusivesLockedView />;

  const exclusives = products.filter((p) => p.appExclusive);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      <div className="rounded-3xl p-5 mb-6" style={{ background: "#141416" }}>
        <h1 className="font-display font-bold text-2xl" style={{ color: "#fff" }}>🔥 App Exclusives</h1>
        <p className="font-body text-sm mt-1" style={{ color: "rgba(255,255,255,0.6)" }}>
          Prices only visible here — not on the website, not searchable, app-only.
        </p>
      </div>

      {loading && exclusives.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl glass" style={{ aspectRatio: "4/5", opacity: 0.5 }} />
          ))}
        </div>
      ) : exclusives.length === 0 ? (
        <p className="font-body text-sm text-muted text-center py-16">Nothing exclusive up right now — check back soon.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {exclusives.map((p) => (
            <ProductCard key={p.id} product={p} onOpen={openProduct} liked={likes.includes(p.id)} onToggleLike={toggleLike} />
          ))}
        </div>
      )}
    </div>
  );
}

/* لو حدا وصل لهالمسار من الموقع (رابط مباشر مثلاً) — رسالة واضحة
   واحترافية، مش صفحة فاضية أو خطأ غامض. */
function ExclusivesLockedView() {
  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-24 text-center">
      <div className="glass w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
        <span style={{ fontSize: 26 }}>🔒</span>
      </div>
      <h1 className="font-display font-bold text-2xl mb-2">App-only pricing</h1>
      <p className="font-body text-muted mb-8 max-w-sm mx-auto">
        These prices are only in the Kanaan Shop app. It's on Google Play now; the iPhone app is on its way.
      </p>
      <div className="flex items-center justify-center gap-2">
        <GlassChip>Android</GlassChip>
        <GlassChip>iPhone</GlassChip>
      </div>
    </div>
  );
}

/* ============================================================
   FAVORITES / WISHLIST — الصفحة اللي بتظهر عليها كل المنتجات
   اللي المستخدم عمل عليها heart. موجودة أساساً للتطبيق (تبويب
   بالشريط السفلي)، بس بتشتغل بنفس المنطق لو حد وصلها من الموقع.
   ============================================================ */
function FavoritesView({ products, loading, likes, openProduct, toggleLike, goCatalog }) {
  useEffect(() => {
    document.title = `Favorites — ${STORE_NAME}`;
  }, []);

  const favProducts = products.filter((p) => likes.includes(p.id));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display font-bold text-3xl mb-1">Favorites</h1>
      <p className="font-body text-sm text-muted mb-8">Pieces you've saved to come back to.</p>

      {loading && products.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl glass" style={{ aspectRatio: "4/5", opacity: 0.5 }} />
          ))}
        </div>
      ) : favProducts.length === 0 ? (
        <div className="text-center py-16">
          <Heart className="w-10 h-10 text-muted mx-auto mb-3" style={{ opacity: 0.3 }} />
          <p className="font-body text-sm text-muted mb-4">Nothing saved yet — tap the heart on any piece to add it here.</p>
          <button onClick={() => goCatalog("all")} className="text-coral font-body text-sm hover:underline">Browse the shop</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {favProducts.map((p, i) => (
            <Reveal key={p.id} delay={(i % 8) * 50}>
              <ProductCard product={p} onOpen={openProduct} liked={true} onToggleLike={toggleLike} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   CATALOG
   ============================================================ */
const PAGE_SIZE = 12;

/* The catalog's size and order live in the address (?size=L&sort=low): a shared link keeps them, and the way
   back from a product finds them again. */
const SORTS = [
  { id: "", label: "Featured", short: "Featured" },
  { id: "new", label: "Newest", short: "Newest" },
  { id: "low", label: "Price: low to high", short: "Price ↑" },
  { id: "high", label: "Price: high to low", short: "Price ↓" },
];
/* The order of the catalog: the theme toggle's sliding pill (DESIGN_SYSTEM.md §4), with four stops. */
function SortToggle({ value, onChange }) {
  const i = Math.max(0, SORTS.findIndex((s) => s.id === value));
  return (
    <div className="sort-toggle glass" role="radiogroup" aria-label="Sort" style={{ "--n": SORTS.length, "--i": i }} data-testid="catalog-sort">
      <span className="sort-knob" aria-hidden="true" />
      {SORTS.map((s) => (
        <button
          key={s.id || "featured"}
          type="button"
          role="radio"
          aria-checked={s.id === value}
          aria-label={s.label}
          title={s.label}
          className={`tap-scale ${s.id === value ? "is-on" : ""}`}
          onClick={() => { if (s.id !== value) { onChange(s.id); hapticLight(); } }}
          data-testid={`sort-${s.id || "featured"}`}
        >
          {s.short}
        </button>
      ))}
    </div>
  );
}
function readCatalogQuery() {
  try {
    const q = new URLSearchParams(window.location.search);
    const sort = q.get("sort") || "";
    const color = q.get("color") || "";
    const price = q.get("price") || "";
    return {
      size: (q.get("size") || "").slice(0, 12),
      sort: SORTS.some((s) => s.id === sort) ? sort : "",
      color: /^[a-z0-9-]{1,24}$/.test(color) ? color : "",
      price: /^\d{1,5}-\d{0,5}$/.test(price) ? price : "",
    };
  } catch { return { size: "", sort: "", color: "", price: "" }; }
}
/* "25-40" → pieces from $25 up to $39; "40-" → $40 and up */
function priceRange(v) {
  const m = /^(\d+)-(\d*)$/.exec(v || "");
  return m ? [Number(m[1]), m[2] ? Number(m[2]) : Infinity] : null;
}
/* The price chips of a listing: three bands cut where its own prices fall (a third of the pieces in each, at round
   numbers), so "Under $30" means something in Jeans and something else in Shoes. Fewer than four different prices:
   no price chips. */
function priceBands(products) {
  const prices = products.map((p) => effectivePrice(p)).filter((n) => n > 0).sort((a, b) => a - b);
  if (new Set(prices).size < 4) return [];
  const r5 = (n) => Math.max(5, Math.round(n / 5) * 5);
  let a = r5(prices[Math.floor(prices.length / 3)]);
  let b = r5(prices[Math.floor((prices.length * 2) / 3)]);
  const lo = prices[0];
  if (a <= lo) a = r5(lo + 5);
  if (b <= a) b = a + 5;
  const bands = [
    { id: `0-${a}`, label: `Under $${a}` },
    { id: `${a}-${b}`, label: `$${a}–${b - 1}` },
    { id: `${b}-`, label: `$${b} and up` },
  ];
  return bands.filter((x) => { const [f, t] = priceRange(x.id); return prices.some((n) => n >= f && n < t); });
}
function writeCatalogQuery(patch) {
  try {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) { if (v) q.set(k, v); else q.delete(k); }
    const s = q.toString();
    window.history.replaceState(window.history.state, "", window.location.pathname + (s ? `?${s}` : "") + window.location.hash);
  } catch { /* the filter still works, it just isn't in the address */ }
}
// a piece can be bought in this size, in at least one colour
const leftInSize = (p, size) => !p.soldOut && p.colors.some((c) => stockFor(p, c, size) > 0);

function CatalogView({ activeCategory, activeSub, loading, error, onRetry, goCatalog, products, openProduct, likes, toggleLike }) {
  const label = activeCategory === "all" ? "Shop" : CATEGORIES.find((c) => c.id === activeCategory)?.label || "Shop";
  // coming back from a product: as many pieces as were showing (the page scrolls back to where you were)
  const [shown, setShown] = useState(() => {
    const n = Number(window.history.state && window.history.state.shown);
    return n > PAGE_SIZE && n < 500 ? n : PAGE_SIZE;
  });
  const [{ size: sizeF, sort, color: colorF, price: priceF }, setQuery] = useState(readCatalogQuery);
  const sizesMine = useMySizes();
  const subs = subsFor(activeCategory);

  useEffect(() => {
    const suffix = activeSub ? ` — ${subLabel(activeCategory, activeSub)}` : "";
    document.title = `${label}${suffix} — ${STORE_NAME}`;
  }, [label, activeCategory, activeSub]);

  // Start from the top of the list again when the category or fit changes (not on the way back in).
  const place = useRef(`${activeCategory}/${activeSub}`);
  useEffect(() => {
    const now = `${activeCategory}/${activeSub}`;
    if (place.current === now) return;
    place.current = now;
    setShown(PAGE_SIZE);
  }, [activeCategory, activeSub]);
  // how far down the list was, kept with this page in the browser's history
  useEffect(() => {
    try { window.history.replaceState({ ...(window.history.state || {}), shown }, ""); } catch { /* fine */ }
  }, [shown]);

  const setFilter = (patch) => {
    insight("filter", { x: Object.entries(patch).map(([k, v]) => `${k}:${v || "any"}`).join(" ") });
    setQuery((q) => ({ ...q, ...patch }));
    writeCatalogQuery(patch);
    setShown(PAGE_SIZE);
  };

  // the sizes still left here, in reading order (only inside a category: "All" mixes waists, feet and tops)
  const sizeOptions = useMemo(() => {
    if (activeCategory === "all") return [];
    const seen = new Map();
    for (const p of products) {
      for (const s of p.sizes || []) {
        const n = sizeNorm(s);
        if (!n || /^ONESIZE$|^OS$/.test(n) || seen.has(n)) continue;
        if (leftInSize(p, s)) seen.set(n, s);
      }
    }
    return [...seen.values()].sort(sizeOrder);
  }, [products, activeCategory]);
  // a size chip is "yours" when it's the size you bought before, in the same way of sizing (L for tops, 32 for waists)
  const isMineChip = (s) => { const k = sizeKind({ category: activeCategory }, s); return !!(k && sizesMine[k] && sizeNorm(sizesMine[k]) === sizeNorm(s)); };

  // colour and price (the owner's choice, 9 Nov 2026): each chip says how many pieces it would show, given the
  // other filters already on
  const inSize = (p) => !sizeF || (p.sizes || []).some((s) => sizeNorm(s) === sizeNorm(sizeF) && leftInSize(p, s));
  const inColor = (p) => !colorF || (!p.soldOut && p.colors.includes(colorF) && colorHasStock(p, colorF));
  const band = priceRange(priceF);
  const inPrice = (p) => !band || (effectivePrice(p) >= band[0] && effectivePrice(p) < band[1]);
  const bands = useMemo(() => priceBands(products), [products]);
  const colorOptions = useMemo(() => {
    const n = new Map();
    for (const p of products) {
      if (p.soldOut || !inSize(p) || !inPrice(p)) continue;
      for (const c of p.colors) if (COLORS[c] && colorHasStock(p, c)) n.set(c, (n.get(c) || 0) + 1);
    }
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([key, count]) => ({ key, count }));
  }, [products, sizeF, priceF]); // eslint-disable-line react-hooks/exhaustive-deps
  const bandCount = (id) => { const r = priceRange(id); return products.filter((p) => inSize(p) && inColor(p) && effectivePrice(p) >= r[0] && effectivePrice(p) < r[1]).length; };
  const filtered = !!(sizeF || colorF || priceF);

  const list = useMemo(() => {
    let l = products;
    if (sizeF) l = l.filter((p) => (p.sizes || []).some((s) => sizeNorm(s) === sizeNorm(sizeF) && leftInSize(p, s)));
    if (colorF) l = l.filter(inColor);
    if (band) l = l.filter(inPrice);
    if (sort) {
      const out = (p) => (p.soldOut || !productHasStock(p) ? 1 : 0);
      const key = sort === "new" ? (p) => -(p.createdAt || 0) : sort === "low" ? (p) => effectivePrice(p) : (p) => -effectivePrice(p);
      l = [...l].sort((a, b) => out(a) - out(b) || key(a) - key(b));
    }
    return l;
  }, [products, sizeF, sort, colorF, priceF]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = list.slice(0, shown);
  const remaining = list.length - visible.length;

  // a phone: the sections in a short tidy block and one Filter button (colour, price, size and order open in a sheet
  // from the bottom); a computer has the room to keep them on the page
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia("(max-width: 767px)"); const on = () => setPhone(mq.matches);
    mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on);
    return () => { mq.removeEventListener ? mq.removeEventListener("change", on) : mq.removeListener(on); };
  }, []);
  const [sheet, setSheet] = useState(false);
  const [allCats, setAllCats] = useState(false);
  useEffect(() => {
    if (!(phone && sheet)) return undefined;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") setSheet(false); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [phone, sheet]);
  const FIRST = 5;
  const catsShown = !phone || allCats ? CATEGORIES : CATEGORIES.filter((c, i) => i < FIRST || c.id === activeCategory);
  const catsHidden = CATEGORIES.length - catsShown.length;
  const nOn = (sizeF ? 1 : 0) + (colorF ? 1 : 0) + (priceF ? 1 : 0) + (sort ? 1 : 0);
  const chipStyle = (on) => (on ? { background: "var(--fg)", color: "var(--bg)" } : { background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--fg-muted)" });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-10 md:pt-10">
      <h1 className="font-display font-bold text-3xl mb-1">
        {activeCategory === "all" ? "Shop" : label}
      </h1>
      {activeSub && (
        <p className="font-body text-sm text-coral mb-5">{subLabel(activeCategory, activeSub)}</p>
      )}
      {!activeSub && <div className="mb-5" />}

      <div className="cat-sections mb-4" data-testid="catalog-sections">
        <button onClick={() => goCatalog("all")} className="cat-sec tap-scale" style={chipStyle(activeCategory === "all")}>All</button>
        {catsShown.map((c) => (
          <button key={c.id} onClick={() => goCatalog(c.id)} className="cat-sec tap-scale" style={chipStyle(activeCategory === c.id)}>{c.label}</button>
        ))}
        {phone && (catsHidden > 0 || allCats) && (
          <button type="button" className="cat-sec is-more tap-scale" onClick={() => setAllCats((v) => !v)} aria-expanded={allCats} data-testid="catalog-more-sections">
            {allCats ? "Fewer" : `+${catsHidden} more`}
          </button>
        )}
      </div>

      {/* Fits — only for the categories that have them (Jeans, T-Shirts).
          Secondary styling on purpose: it's a refinement, not a new aisle. */}
      {subs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="font-body text-xs text-muted mr-1">Fit</span>
          <button
            onClick={() => goCatalog(activeCategory)}
            className="font-body text-xs px-3 py-1.5 rounded-full tap-scale transition-all"
            style={!activeSub
              ? { background: "var(--coral)", color: "#fff" }
              : { background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--fg-muted)" }}
          >
            All fits
          </button>
          {subs.map((sb) => (
            <button
              key={sb.id}
              onClick={() => goCatalog(activeCategory, sb.id)}
              className="font-body text-xs px-3 py-1.5 rounded-full tap-scale transition-all"
              style={activeSub === sb.id
                ? { background: "var(--coral)", color: "#fff" }
                : { background: "var(--glass-bg)", border: "1px solid var(--glass-border)", color: "var(--fg-muted)" }}
            >
              {sb.label}
            </button>
          ))}
        </div>
      )}
      {subs.length === 0 && <div className="mb-1" />}

      {/* Your size, then how many pieces and in what order. The size you bought before carries a coral dot. */}
      {products.length > 0 && (() => {
        const tools = (
          <>
          {sizeOptions.length > 1 && (
            <div className="cat-sizes mb-3" role="group" aria-label="Show pieces left in a size">
              <span className="font-body text-xs text-muted mr-1 flex-shrink-0">Size</span>
              {sizeOptions.map((s) => {
                const on = sizeNorm(s) === sizeNorm(sizeF);
                const mine = isMineChip(s);
                return (
                  <button
                    key={s}
                    type="button"
                    className={`cat-size tap-scale ${on ? "is-on" : ""}`}
                    aria-pressed={on}
                    aria-label={`${s}${mine ? ", your size" : ""}`}
                    onClick={() => { setFilter({ size: on ? "" : s }); hapticLight(); }}
                  >
                    {mine && <span className="my-size-dot is-corner" aria-hidden="true" />}
                    {s}
                  </button>
                );
              })}
            </div>
          )}
          {(colorOptions.length > 1 || bands.length > 1 || colorF || priceF) && (
            <div className="cat-more mb-3" data-testid="catalog-more-filters">
              {(colorOptions.length > 1 || colorF) && (
                <div className="cat-sizes cat-group" role="group" aria-label="Show pieces in a colour">
                  <span className="font-body text-xs text-muted mr-1 flex-shrink-0">Colour</span>
                  {(colorF && !colorOptions.some((o) => o.key === colorF) ? [{ key: colorF, count: 0 }, ...colorOptions] : colorOptions).map(({ key, count }) => {
                    const on = key === colorF;
                    const name = COLORS[key]?.label || key;
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`cat-chip cat-color tap-scale ${on ? "is-on" : ""}`}
                        aria-pressed={on}
                        aria-label={`${name}, ${count} ${count === 1 ? "piece" : "pieces"}`}
                        onClick={() => { setFilter({ color: on ? "" : key }); hapticLight(); }}
                        data-color={key}
                      >
                        <span className="cat-swatch" style={{ background: swatchBackground(key) }} aria-hidden="true" />
                        <span className="font-body">{name}</span>
                        <span className="cat-n">{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {(bands.length > 1 || priceF) && (
                <div className="cat-sizes cat-group" role="group" aria-label="Show pieces in a price range">
                  <span className="font-body text-xs text-muted mr-1 flex-shrink-0">Price</span>
                  {bands.map((b) => {
                    const on = b.id === priceF;
                    const count = bandCount(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`cat-chip cat-price tap-scale ${on ? "is-on" : ""}`}
                        aria-pressed={on}
                        aria-label={`${b.label}, ${count} ${count === 1 ? "piece" : "pieces"}`}
                        onClick={() => { setFilter({ price: on ? "" : b.id }); hapticLight(); }}
                        data-price={b.id}
                      >
                        <span>{b.label}</span>
                        <span className="cat-n">{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          </>
        );
        const countLine = (
            <p className="font-body text-sm text-muted" aria-live="polite" data-testid="catalog-count">
              {list.length} {list.length === 1 ? "piece" : "pieces"}{sizeF ? <> in <span className="font-num text-fg">{sizeF}</span></> : null}
              {colorF ? <> · <span className="text-fg">{COLORS[colorF]?.label || colorF}</span></> : null}
              {band ? <> · <span className="text-fg">{(bands.find((b) => b.id === priceF) || {}).label || "price"}</span></> : null}
              {filtered && (
                <button type="button" className="cat-clear tap-scale" onClick={() => { setFilter({ size: "", color: "", price: "" }); hapticLight(); }} data-testid="catalog-clear">Clear</button>
              )}
            </p>
        );
        return phone ? (
          <div className="mb-5" data-testid="catalog-tools">
            <div className="cat-bar">
              <button type="button" className="cat-filter tap-scale" onClick={() => { setSheet(true); hapticLight(); }} aria-haspopup="dialog" data-testid="catalog-filter">
                <SlidersHorizontal className="w-4 h-4" /> Filter &amp; sort
                {nOn > 0 && <span className="cat-filter-n font-num">{nOn}</span>}
              </button>
              {countLine}
            </div>
            {sheet && (
              <div className="fixed inset-0 z-[70] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Filter and sort">
                <div className="pick-backdrop absolute inset-0" onClick={() => setSheet(false)} />
                <div className="pick-sheet cat-sheet relative w-full rounded-t-[28px]" data-testid="catalog-sheet">
                  <div className="cat-sheet-head">
                    <p className="font-display font-bold text-xl">Filter &amp; sort</p>
                    <button onClick={() => setSheet(false)} className="glass rounded-full p-2 tap-scale flex-shrink-0" aria-label="Close"><X className="w-4 h-4" /></button>
                  </div>
                  <div className="cat-sheet-body">
                    <p className="cat-sheet-label">Order</p>
                    <SortToggle value={sort} onChange={(v) => setFilter({ sort: v })} />
                    <div className="cat-wrap">{tools}</div>
                  </div>
                  <div className="cat-sheet-foot">
                    {(filtered || sort) && <button type="button" className="cat-sheet-clear tap-scale" onClick={() => { setFilter({ size: "", color: "", price: "", sort: "" }); hapticLight(); }}>Clear all</button>}
                    <button type="button" className="cat-sheet-go tap-scale" onClick={() => setSheet(false)} data-testid="catalog-sheet-go">Show {list.length} {list.length === 1 ? "piece" : "pieces"}</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mb-6" data-testid="catalog-tools">
            {tools}
            <div className="cat-order">
              {countLine}
              <SortToggle value={sort} onChange={(v) => setFilter({ sort: v })} />
            </div>
          </div>
        );
      })()}

      {loading && products.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl glass" style={{ aspectRatio: "4/5", opacity: 0.5 }} />
          ))}
        </div>
      ) : error && products.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-body text-muted text-sm mb-3">Couldn't load products — check your connection.</p>
          <button onClick={onRetry} className="glass rounded-full font-body text-sm px-5 py-2 tap-scale">Try again</button>
        </div>
      ) : products.length === 0 ? (
        <p className="font-body text-muted py-16 text-center">
          {activeSub ? `No ${subLabel(activeCategory, activeSub).toLowerCase()} pieces here yet.` : "No products in this category yet."}
        </p>
      ) : list.length === 0 ? (
        <div className="py-16 text-center">
          {sizeF && !colorF && !priceF ? (
            <>
              <p className="font-body text-muted text-sm mb-3">Nothing left in {sizeF} here right now.</p>
              <button onClick={() => setFilter({ size: "" })} className="glass rounded-full font-body text-sm px-5 py-2 tap-scale">Show every size</button>
            </>
          ) : (
            <>
              <p className="font-body text-muted text-sm mb-3">Nothing here with these filters right now.</p>
              <button onClick={() => setFilter({ size: "", color: "", price: "" })} className="glass rounded-full font-body text-sm px-5 py-2 tap-scale">Clear filters</button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {visible.map((p, i) => (
              <Reveal key={p.id} delay={(i % 8) * 50}>
                <ProductCard product={p} onOpen={openProduct} liked={likes.includes(p.id)} onToggleLike={toggleLike} />
              </Reveal>
            ))}
          </div>

          {remaining > 0 && (
            <div className="flex flex-col items-center gap-3 mt-10">
              <p className="font-body text-xs text-muted">
                Showing {visible.length} of {list.length}
              </p>
              <button
                onClick={() => setShown((n) => n + PAGE_SIZE)}
                className="glass glass-btn rounded-full font-body font-medium px-8 py-3 tap-scale flex items-center gap-2"
              >
                Load {Math.min(remaining, PAGE_SIZE)} more
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ============================================================
   PRODUCT DETAIL
   ============================================================ */
/* ============================================================
   SIZE GUIDE — general clothing/shoe size chart.
   ⚠️ These are common industry-standard approximations, not measured
   from Kanaan Shop's actual garments — update the numbers if the
   real fit differs.
   ============================================================ */
const CLOTHING_SIZE_CHART = [
  { size: "S", chest: "88–92", waist: "74–78" },
  { size: "M", chest: "96–100", waist: "82–86" },
  { size: "L", chest: "104–108", waist: "90–94" },
  { size: "XL", chest: "112–116", waist: "98–102" },
  { size: "XXL", chest: "120–124", waist: "106–110" },
];
const SHOE_SIZE_CHART = [
  { eu: "40", cm: "25.0" },
  { eu: "41", cm: "25.7" },
  { eu: "42", cm: "26.3" },
  { eu: "43", cm: "27.0" },
  { eu: "44", cm: "27.7" },
  { eu: "45", cm: "28.3" },
];

function SizeGuideModal({ category, onClose }) {
  const isShoe = /shoe|slipper|sandal|sneaker|boot/i.test(String(category || ""));
  // Esc closes the guide only (not the size sheet under it): heard first, and kept from the sheet
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center sm:justify-center" onClick={onClose} role="dialog" aria-modal="true" aria-label="Size guide">
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.5)" }} />
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass relative w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-6"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-lg">Size guide</h2>
          <button onClick={onClose} className="p-1 tap-scale" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        <table className="w-full font-body text-sm">
          <thead>
            <tr className="text-left text-muted" style={{ borderBottom: "1px solid var(--border)" }}>
              <th className="pb-2 font-medium">{isShoe ? "EU" : "Size"}</th>
              <th className="pb-2 font-medium">{isShoe ? "Foot length (cm)" : "Chest (cm)"}</th>
              {!isShoe && <th className="pb-2 font-medium">Waist (cm)</th>}
            </tr>
          </thead>
          <tbody>
            {(isShoe ? SHOE_SIZE_CHART : CLOTHING_SIZE_CHART).map((row) => (
              <tr key={row.size || row.eu} style={{ borderBottom: "1px solid var(--border)" }}>
                <td className="py-2 font-num">{row.size || row.eu}</td>
                <td className="py-2 font-num text-muted">{row.chest || row.cm}</td>
                {!isShoe && <td className="py-2 font-num text-muted">{row.waist}</td>}
              </tr>
            ))}
          </tbody>
        </table>

        <p className="font-body text-xs text-muted mt-4">
          General guide — fit can vary slightly between styles. Unsure? Message us on WhatsApp before you order.
        </p>
      </div>
    </div>
  );
}

/* The size sheet. On a phone, "Add" on a product page no longer drops the
   piece straight into the bag with whatever size happened to be selected:
   it opens this sheet — the photo, the colours, big size buttons with what
   is left in each, and an "Add to cart" that only lights up once a size is
   chosen. Tapping it without a size shakes the sizes. Swipe it down, tap
   outside or press Esc to close. */
/* Complete the look (since 18 Dec 2026): the outfit as one board that fits the screen — this piece, and one piece
   for each part that completes it (a top, shoes, a layer), picked by lib/look.js. Each can be swapped for the next
   best match with one tap, opened, or put in the bag from here (the size sheet). The sum follows the board. */
function lookPhoto(p) {
  const c = (p.colors || []).find((k) => colorHasStock(p, k)) || (p.colors || [])[0];
  return (c && getImagesForColor(p, c)[0]?.url) || getImageList(p)[0]?.url || null;
}
function CompleteTheLook({ product, color, slots, openProduct }) {
  const sizes = useMySizes();
  const quickAdd = useContext(QuickAddCtx);
  const [turn, setTurn] = useState({});
  useEffect(() => { setTurn({}); }, [product.id]);
  const chosen = slots.map((sl) => sl.picks[(turn[sl.family] || 0) % sl.picks.length]);
  const total = effectivePrice(product) + chosen.reduce((a, p) => a + effectivePrice(p), 0);
  const first = getImagesForColor(product, color)[0]?.url;
  const swap = (sl) => { hapticLight(); setTurn((t) => ({ ...t, [sl.family]: ((t[sl.family] || 0) + 1) % sl.picks.length })); };
  return (
    <section className="lk" aria-labelledby="look-h" data-testid="complete-the-look">
      <div className="lk-head">
        <div className="min-w-0">
          <h2 id="look-h" className="font-display font-bold text-xl">Complete the look</h2>
          <p className="lk-sub">Picked to go with it. Not your taste? Swap a piece.</p>
        </div>
        <p className="lk-sum" aria-live="polite"><span>{chosen.length + 1} pieces</span><b className="font-num" data-testid="look-total">{money(total)}</b></p>
      </div>
      <ol className={`lk-board n${chosen.length}`} data-no-swipe>
        <li className="lk-tile is-this">
          <div className="lk-art">
            {first ? <img src={thumbUrlFor(first) || first} alt="" loading="lazy" decoding="async" onError={photoFallback(first)} /> : <Shirt className="w-6 h-6 text-muted" />}
            <span className="lk-role is-this">This piece</span>
          </div>
          <p className="lk-name">{product.name}</p>
          <p className="lk-price font-num"><span className={product.discount > 0 ? "text-coral" : ""}>{money(effectivePrice(product))}</span></p>
        </li>
        {slots.map((sl, n) => {
          const pc = chosen[n];
          const img = lookPhoto(pc);
          const mine = mySizeFor(pc, sizes);
          const fits = mine && pc.colors.some((c) => stockFor(pc, c, mine) > 0);
          return (
            <li key={sl.family} className="lk-tile" data-testid={`look-${sl.family}`}>
              <div className="lk-art">
                <button type="button" key={pc.id} onClick={() => openProduct(pc)} className="lk-open" aria-label={`${sl.role}: ${pc.name}, ${money(effectivePrice(pc))}${fits ? `, in your size ${mine}` : ""}`}>
                  {img ? <img src={thumbUrlFor(img) || img} alt="" loading="lazy" decoding="async" onError={photoFallback(img)} /> : <Shirt className="w-6 h-6 text-muted" />}
                </button>
                <span className="lk-role">{sl.role}</span>
                {sl.picks.length > 1 && (
                  <button type="button" className="lk-swap glass tap-scale" onClick={() => swap(sl)} aria-label={`Another ${sl.role.toLowerCase()} (${sl.picks.length} to try)`} data-testid={`look-swap-${sl.family}`}>
                    <RefreshCw className="w-4 h-4" />
                  </button>
                )}
                {quickAdd && <QuickAddButton product={pc} onOpen={quickAdd} />}
              </div>
              <p className="lk-name">{pc.name}</p>
              <p className="lk-price font-num">
                <span className={pc.discount > 0 ? "text-coral" : ""}>{money(effectivePrice(pc))}</span>
                {fits && <span className="look-fit"><span className="my-size-dot" aria-hidden="true" />{mine}</span>}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* More of the same kind: a shelf that slides sideways on a phone (two and a bit across, so it says "there is more"),
   two full rows on a computer. Each piece opens, or goes in the bag from here. */
function AlsoRail({ title, pieces, openProduct, seeAll, seeAllLabel }) {
  const quickAdd = useContext(QuickAddCtx);
  return (
    <section className="also" aria-labelledby="also-h" data-testid="also-like">
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <h2 id="also-h" className="font-display font-bold text-xl">{title}</h2>
        {seeAll && <button type="button" onClick={seeAll} className="also-all tap-scale">{seeAllLabel} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" /></button>}
      </div>
      <ul className="also-rail" data-no-swipe>
        {pieces.map((pc) => {
          const img = lookPhoto(pc);
          const out = pc.soldOut || !productHasStock(pc);
          return (
            <li key={pc.id} className="also-card">
              <div className="lk-art">
                <button type="button" onClick={() => openProduct(pc)} className="lk-open" aria-label={`${pc.name}, ${money(effectivePrice(pc))}${out ? ", sold out" : ""}`}>
                  {img ? <img src={thumbUrlFor(img) || img} alt="" loading="lazy" decoding="async" onError={photoFallback(img)} style={out ? { opacity: 0.55 } : undefined} /> : <Shirt className="w-6 h-6 text-muted" />}
                </button>
                {pc.discount > 0 && !out && <span className="lk-role is-sale">−{pc.discount}%</span>}
                {out && <span className="lk-role">Sold out</span>}
                {quickAdd && !out && <QuickAddButton product={pc} onOpen={quickAdd} />}
              </div>
              <p className="lk-name is-two">{pc.name}</p>
              <p className="lk-price font-num">
                <span className={pc.discount > 0 ? "text-coral" : ""}>{money(effectivePrice(pc))}</span>
                {pc.discount > 0 && <span className="text-muted line-through text-xs">{money(pc.price)}</span>}
                {pc.colors.length > 1 && <span className="also-colours">{pc.colors.length} colours</span>}
              </p>
            </li>
          );
        })}
        {seeAll && (
          <li className="also-card is-all">
            <button type="button" onClick={seeAll} className="also-more tap-scale">
              <span className="also-more-ring"><ArrowRight className="w-5 h-5" aria-hidden="true" /></span>
              <span>{seeAllLabel}</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

/* "You usually take L": the size the shopper bought before, offered as one tap — never picked for them.
   When it's gone in this colour but left in another, it says which; when it's gone everywhere, it says so. */
function MySizeHint({ product, color, size, mine, onSize, onColor, className = "" }) {
  if (!mine || size === mine) return null;
  const here = stockFor(product, color, mine) > 0;
  if (here) {
    return (
      <button type="button" onClick={() => { onSize(mine); hapticLight(); }} className={`my-size-hint tap-scale ${className}`} data-testid="my-size-hint">
        <span className="my-size-dot" aria-hidden="true" />
        <span>You usually take <b className="font-num">{mine}</b></span>
      </button>
    );
  }
  const other = product.colors.find((c) => c !== color && stockFor(product, c, mine) > 0);
  if (other) {
    return (
      <button type="button" onClick={() => { onColor(other); hapticLight(); }} className={`my-size-hint tap-scale ${className}`} data-testid="my-size-hint">
        <span className="my-size-dot" aria-hidden="true" />
        <span>Your size <b className="font-num">{mine}</b> is left in {COLORS[other]?.label || other}</span>
      </button>
    );
  }
  return <p className={`my-size-hint is-out ${className}`} data-testid="my-size-hint">Your size <b className="font-num">{mine}</b> is sold out in this piece</p>;
}

function SizeSheet({ product, color, onColor, size, onSize, qty, setQty, onAdd, onClose, onSizeGuide }) {
  const mine = mySizeFor(product, useMySizes());
  const [nudge, setNudge] = useState(0);
  const [dragY, setDragY] = useState(0);
  const drag = useRef(null);
  const firstSize = useRef(null);
  const available = size ? stockFor(product, color, size) : 0;
  const canAdd = !!size && available > 0;
  const photo = getImagesForColor(product, color)[0]?.url;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    // keyboards land on the sizes, the choice that matters here
    const t = setTimeout(() => firstSize.current && firstSize.current.focus({ preventScroll: true }), 80);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); clearTimeout(t); };
  }, []); // eslint-disable-line

  const tryAdd = () => {
    if (!canAdd) { setNudge((n) => n + 1); hapticLight(); return; }
    onAdd();
  };

  // swipe down on the top of the sheet to close it
  const onDown = (e) => { drag.current = { y: e.clientY, id: e.pointerId }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const onMove = (e) => { if (drag.current) setDragY(Math.max(0, e.clientY - drag.current.y)); };
  const onUp = () => { if (!drag.current) return; drag.current = null; if (dragY > 90) onClose(); else setDragY(0); };

  let firstAssigned = false;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`Choose your size — ${product.name}`}>
      <div className="pick-backdrop absolute inset-0" onClick={onClose} />
      <div
        className="pick-sheet relative w-full sm:max-w-md rounded-t-[28px] px-5 pt-2"
        style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom, 0px))", transform: dragY ? `translateY(${dragY}px)` : undefined, transition: drag.current ? "none" : "transform 0.25s ease" }}
      >
        <div className="flex justify-center pt-1 pb-3 cursor-grab touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span style={{ width: 40, height: 5, borderRadius: 5, background: "var(--border)" }} />
        </div>

        <div className="flex items-center gap-3 mb-5">
          {photo ? (
            <img src={thumbUrlFor(photo) || photo} alt="" className="rounded-2xl flex-shrink-0" style={{ width: 64, height: 80, objectFit: "cover", background: "var(--field-bg)" }} onError={photoFallback(photo)} />
          ) : (
            <div className="rounded-2xl flex-shrink-0 flex items-center justify-center" style={{ width: 64, height: 80, background: "var(--field-bg)" }}><Shirt className="w-5 h-5 text-muted" /></div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-display font-semibold text-base leading-tight truncate">{product.name}</p>
            <p className="mt-1">
              <span className={`font-num text-lg ${product.discount > 0 ? "text-coral" : ""}`}>{money(effectivePrice(product))}</span>
              {product.discount > 0 && <span className="font-num text-sm text-muted line-through ml-2">{money(product.price)}</span>}
            </p>
          </div>
          <button onClick={onClose} className="glass rounded-full p-2 tap-scale flex-shrink-0" aria-label="Close"><X className="w-4 h-4" /></button>
        </div>

        {product.colors.length > 1 && (
          <div className="mb-5">
            <p className="font-body text-sm mb-2">
              <span className="text-muted">Colour</span> <span className="font-medium">{COLORS[color]?.label || color}</span>
            </p>
            <div className="flex gap-2.5 flex-wrap">
              {product.colors.map((key) => {
                const inStock = colorHasStock(product, key);
                return (
                  <button
                    key={key}
                    onClick={() => inStock && onColor(key)}
                    disabled={!inStock}
                    className="relative w-10 h-10 rounded-full border-2 tap-scale"
                    style={{ borderColor: color === key ? "var(--coral)" : "transparent", boxShadow: "0 0 0 1px var(--border)", opacity: inStock ? 1 : 0.35 }}
                    aria-label={`${COLORS[key]?.label || key}${inStock ? "" : " (out of stock)"}`}
                    aria-pressed={color === key}
                  >
                    <span className="block w-full h-full rounded-full" style={{ background: swatchBackground(key) }} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-baseline justify-between mb-2.5">
          <p className="font-display font-bold text-xl">{size ? <>Size <span className="text-coral">{size}</span></> : "Pick your size"}</p>
          <button onClick={onSizeGuide} className="font-body text-sm tap-scale" style={{ color: "var(--coral-text)" }}>Size guide</button>
        </div>
        <MySizeHint product={product} color={color} size={size} mine={mine} onSize={(s) => { onSize(s); setQty(1); }} onColor={onColor} className="mb-3" />
        <div key={nudge} className={`grid grid-cols-4 gap-2 p-0.5 ${nudge ? "size-nudge" : ""}`} role="radiogroup" aria-label="Size">
          {product.sizes.map((sz, i) => {
            const left = stockFor(product, color, sz);
            const inStock = left > 0;
            const on = size === sz && inStock;
            const low = product.tracked && inStock && left <= 3;
            const ref = inStock && !firstAssigned ? (firstAssigned = true, firstSize) : undefined;
            const isMine = sz === mine;
            return (
              <button
                key={sz}
                ref={ref}
                role="radio"
                aria-checked={on}
                onClick={() => { if (inStock) { onSize(sz); setQty(1); hapticLight(); } }}
                disabled={!inStock}
                className={`pick-size tap-scale rounded-2xl flex flex-col items-center justify-center relative ${on ? "is-on" : ""}`}
                style={{
                  animationDelay: on ? "0s" : `${0.05 + i * 0.035}s`,
                  height: 58,
                  background: on ? "var(--fg)" : "var(--field-bg)",
                  color: on ? "var(--bg)" : "var(--fg)",
                  border: on ? "1px solid var(--fg)" : "1px solid var(--border)",
                  opacity: inStock ? 1 : 0.38,
                  cursor: inStock ? "pointer" : "not-allowed",
                }}
                aria-label={`${sz}${isMine ? ", your size" : ""}${inStock ? (low ? `, ${left} left` : "") : ", out of stock"}`}
              >
                {isMine && <span className="my-size-dot is-corner" aria-hidden="true" />}
                <span className="font-num text-lg leading-none" style={{ textDecoration: inStock ? "none" : "line-through" }}>{sz}</span>
                {low && <span className="font-body leading-none mt-1" style={{ fontSize: 11, color: on ? "var(--bg)" : "var(--coral)", opacity: on ? 0.8 : 1 }}>{left} left</span>}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 mt-5">
          {canAdd && available > 1 && (
            <div className="glass flex items-center rounded-full flex-shrink-0">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3 tap-scale" aria-label="Decrease quantity"><Minus className="w-4 h-4" /></button>
              <span className="font-num w-6 text-center">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(available, q + 1))} disabled={qty >= available} className="p-3 tap-scale" aria-label="Increase quantity"><Plus className="w-4 h-4" /></button>
            </div>
          )}
          <button
            onClick={tryAdd}
            className="pick-cta glass-btn flex-1 rounded-full font-body font-medium py-4 tap-scale flex items-center justify-center gap-2"
            style={canAdd ? { background: "var(--coral)", color: "#fff" } : { background: "var(--field-bg)", color: "var(--fg-muted)", border: "1px solid var(--border)" }}
          >
            {canAdd ? (<><ShoppingCart className="w-5 h-5" /> Add to cart · <span className="font-num">{money(effectivePrice(product) * qty)}</span></>) : "Pick a size to add"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductView({ product, products, addToCart, openProduct, liked, toggleLike, goCatalog = null }) {
  const site = useSiteSettings();
  const mine = mySizeFor(product, useMySizes());
  // no size is chosen for the shopper (unless there's only one): picking it
  // is a deliberate tap, so nobody ends up with the wrong size by accident
  const [size, setSize] = useState(null);
  const [color, setColor] = useState(product.colors[0]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notifyState, setNotifyState] = useState("idle"); // idle | loading | done | unavailable
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sizeNudge, setSizeNudge] = useState(0);
  const sizeRowRef = useRef(null);
  // the box's own button: while it is on the screen, the floating bar at the bottom steps aside
  const ctaRef = useRef(null);
  const [ctaSeen, setCtaSeen] = useState(true);
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setCtaSeen(false); return undefined; }
    const io = new IntersectionObserver(([e]) => setCtaSeen(e.isIntersecting || e.boundingClientRect.top > 0), { rootMargin: "-72px 0px -8px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [product.id]);
  // a sold-out size tapped (the website): "Tell me when it's back" under the sizes
  const [want, setWant] = useState(null);
  useEffect(() => { setWant(null); }, [product.id, color]);
  const askBack = () => {
    if (product.sizes.length === 1) { setWant(product.sizes[0]); return; }
    setSizeNudge((n) => n + 1);
    if (sizeRowRef.current) sizeRowRef.current.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  useEffect(() => {
    // Start on a colour that's actually in stock where possible; the size
    // is the shopper's to pick (pre-chosen only when there is just one).
    const firstColor = product.colors.find((c) => colorHasStock(product, c)) || product.colors[0];
    setColor(firstColor);
    const inStockSizes = product.sizes.filter((s) => stockFor(product, firstColor, s) > 0);
    setSize(product.sizes.length === 1 && inStockSizes.length === 1 ? inStockSizes[0] : null);
    setQty(1);
    setAdded(false);
    setSheetOpen(false);
    addRecentlyViewed(product.id);
  }, [product.id]); // eslint-disable-line

  useEffect(() => {
    document.title = `${product.name} — ${STORE_NAME}`;
  }, [product.name]);

  // for "Ask about this piece" (the WhatsApp button): which colour and size
  useEffect(() => {
    productPick.id = product.id;
    productPick.color = COLORS[color]?.label || color || "";
    productPick.size = size || "";
  }, [product.id, color, size]);

  // what to wear it with (other families: jeans and shoes for a tee…), then more of the same kind
  const mySizes = useMySizes();
  const canBuy = (p) => !p.soldOut && productHasStock(p);
  const slots = useMemo(
    () => lookSlots(product, products, (id) => CATEGORIES.find((c) => c.id === id)?.label || "", canBuy, (p) => { const m = mySizeFor(p, mySizes); return !!m && p.colors.some((c) => stockFor(p, c, m) > 0); }),
    [product, products, mySizes] // eslint-disable-line
  );
  const related = useMemo(() => moreLikeThis(product, products, canBuy), [product, products]); // eslint-disable-line
  const catLabel = CATEGORIES.find((c) => c.id === product.category)?.label || "";
  const productUrl = `${SITE_URL}/product/${product.slug}`;

  /* The next and previous piece of the same category, in the shop's order (since 9 Nov 2026, the owner's choice):
     a swipe sideways on the page, or the arrows by the category's name. Not from the photos (they swipe their own
     photos), anything that scrolls sideways, or the screen's edges (the phone's own "back" gesture). */
  const siblings = useMemo(() => products.filter((p) => p.category === product.category), [products, product.category]);
  const at = siblings.findIndex((p) => p.id === product.id);
  const prevPiece = siblings.length > 1 && at >= 0 ? siblings[(at - 1 + siblings.length) % siblings.length] : null;
  const nextPiece = siblings.length > 1 && at >= 0 ? siblings[(at + 1) % siblings.length] : null;
  const swipe = useRef(null);
  const onSwipeStart = (e) => {
    swipe.current = null;
    if (!nextPiece || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX < 24 || t.clientX > window.innerWidth - 24) return;
    const target = e.target;
    if (target && target.closest && target.closest("[data-gallery-photo],[data-card-photo],[data-no-swipe],input,textarea,select,[role='dialog']")) return;
    for (let el = target; el && el !== e.currentTarget; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2) {
        const ox = window.getComputedStyle(el).overflowX;
        if (ox === "auto" || ox === "scroll") return;
      }
    }
    swipe.current = { x: t.clientX, y: t.clientY, at: Date.now() };
  };
  const onSwipeEnd = (e) => {
    const s0 = swipe.current;
    swipe.current = null;
    if (!s0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - s0.at < 800) {
      hapticLight();
      openProduct(dx < 0 ? nextPiece : prevPiece);
    }
  };

  const available = size ? stockFor(product, color, size) : 0;
  const outOfStock = product.soldOut || !productHasStock(product);
  const canAdd = !outOfStock && !!size && available > 0;

  // Switching colour: if the chosen size isn't available in it, the size
  // is cleared rather than silently swapped for another one.
  const pickColor = (key) => {
    if (key !== color) insight("color", { id: product.id, c: key });
    setColor(key);
    if (size && stockFor(product, key, size) <= 0) setSize(null);
    setQty(1);
  };

  // a size picked (with how many are left of it in that colour)
  const pickSize = (sz) => {
    setSize(sz); setQty(1);
    if (sz && sz !== size) insight("size", { id: product.id, c: color, s: sz, v: stockFor(product, color, sz) });
  };
  const openSheet = () => { setSheetOpen(true); insight("size_open", { id: product.id, c: color }); };
  const openGuide = () => { setShowSizeGuide(true); insight("guide", { id: product.id }); };

  const handleAdd = () => {
    if (!canAdd) return;
    addToCart(product, size, color, COLORS[color]?.label || color, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  // "Add" without a size, on a bigger screen: bring the sizes into view and
  // give them a small shake
  const nudgeSizes = () => {
    setSizeNudge((n) => n + 1);
    hapticLight();
    sizeRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // the sheet's "Add to cart": close it, then add (the cart slides open)
  const addFromSheet = () => {
    setSheetOpen(false);
    setTimeout(handleAdd, 180);
  };

  const handleNotifyRestock = async () => {
    if (!isNativeApp) return;
    setNotifyState("loading");
    const ok = await subscribeToRestock(apiBase, product.id);
    setNotifyState(ok ? "done" : "unavailable");
  };

  const shareWhatsApp = () => {
    insight("share", { id: product.id, x: "whatsapp" });
    const text = `${product.name} — ${money(effectivePrice(product))}\n${productUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(productUrl);
      insight("share", { id: product.id, x: "copy" });
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (e) {
      /* clipboard not available */
    }
  };

  // Renamed from "nativeShare" — that name was shadowing the real
  // nativeShare() imported from native.js, so the proper Capacitor share
  // sheet was never actually being called inside the app; this was
  // silently falling back to the plain web Share API the whole time.
  const handleWebShare = () => {
    if (navigator.share) {
      navigator.share({ title: product.name, text: product.desc, url: productUrl }).catch(() => {});
    }
  };

  const handleShare = async () => {
    insight("share", { id: product.id, x: "share" });
    if (isNativeApp) {
      const ok = await nativeShare({ title: product.name, text: product.desc, url: productUrl });
      if (!ok) handleWebShare(); // Capacitor unavailable/cancelled — fall back to the web sheet
    } else {
      handleWebShare();
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 md:pt-10 pb-32" onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd} onTouchCancel={() => { swipe.current = null; }}>
      <div className="grid md:grid-cols-2 gap-5 md:gap-10">
        <div className="md:sticky md:top-24 self-start min-w-0">
          <ProductGallery product={product} liked={liked} onToggleLike={toggleLike} activeColor={color} onColor={pickColor} />
        </div>

        <div>
          {/* one block: the section on the left with the way to the next piece on the right, then the name with
              its price beside it — nothing stacked for the sake of stacking */}
          <div className="pd-top">
            <div className="pd-crumb">
              <button type="button" className="pd-cat tap-scale" onClick={() => goCatalog && goCatalog(product.category)} data-testid="piece-section">
                {CATEGORIES.find((c) => c.id === product.category)?.label}
                <ChevronDown className="w-3.5 h-3.5" style={{ transform: "rotate(-90deg)" }} />
              </button>
              {prevPiece && nextPiece && (
                <div className="piece-steps" data-testid="piece-steps">
                  <button type="button" className="piece-step tap-scale" onClick={() => openProduct(prevPiece)} aria-label={`Previous piece: ${prevPiece.name}`} data-testid="piece-prev">
                    <ChevronDown className="w-4 h-4" style={{ transform: "rotate(90deg)" }} />
                  </button>
                  <span className="font-num" aria-hidden="true">{at + 1} / {siblings.length}</span>
                  <button type="button" className="piece-step tap-scale" onClick={() => openProduct(nextPiece)} aria-label={`Next piece: ${nextPiece.name}`} data-testid="piece-next">
                    <ChevronDown className="w-4 h-4" style={{ transform: "rotate(-90deg)" }} />
                  </button>
                </div>
              )}
            </div>
            <div className="pd-head">
              <h1 className="font-display font-bold pd-name">{product.name}</h1>
              <div className="pd-price" data-testid="piece-price">
                {product.discount > 0 ? (
                  <>
                    <span className="font-num pd-now text-coral">{money(effectivePrice(product))}</span>
                    <span className="pd-was"><span className="font-num line-through">{money(product.price)}</span> <span className="pd-off">−{product.discount}%</span></span>
                  </>
                ) : (
                  <span className="font-num pd-now">{money(product.price)}</span>
                )}
              </div>
            </div>
          </div>
          <RatingLine reviews={product.reviews} />

          {/* Everything it takes to buy, in one place and in the order it is decided: the colour, the size, the
              button — then what the shop promises. The words about the piece come after. */}
          <section className="buy mb-6" aria-label="Choose and add to your bag" data-testid="buy-box">
            <div className="buy-row">
              <ColorPicker product={product} color={color} onPick={pickColor} />
            </div>

            <div className="buy-row" ref={sizeRowRef}>
              <div className="buy-head">
                <p className="buy-label">
                  {size ? <>Size <b className="font-num">{size}</b></> : outOfStock && !isNativeApp ? <b className="is-ask">Tap your size — we'll tell you when it's back</b> : <b className="is-ask">Pick your size</b>}
                </p>
                <button type="button" onClick={openGuide} className="buy-guide tap-scale"><Ruler className="w-3.5 h-3.5" aria-hidden="true" /> Size guide</button>
              </div>
              <MySizeHint product={product} color={color} size={size} mine={mine} onSize={pickSize} onColor={pickColor} className="mb-2.5" />
              <div key={sizeNudge} className={`buy-sizes ${sizeNudge ? "size-nudge" : ""}`} role="radiogroup" aria-label="Size" data-no-swipe>
                {product.sizes.map((sz) => {
                  const left = stockFor(product, color, sz);
                  const inStock = left > 0;
                  const isMine = sz === mine;
                  const on = size === sz && inStock;
                  const low = product.tracked && inStock && left <= 2;
                  const canAsk = !inStock && !isNativeApp;
                  return (
                    <button
                      key={sz}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={`Size ${sz}${isMine ? ", your size" : ""}${inStock ? (low ? (left === 1 ? ", last one" : `, ${left} left`) : "") : isNativeApp ? ", sold out" : ", sold out — tap to hear when it's back"}`}
                      onClick={() => { if (inStock) { setWant(null); pickSize(sz); hapticLight(); } else if (canAsk) setWant(sz); }}
                      disabled={!inStock && isNativeApp}
                      data-testid={`size-${sz}`}
                      className={`buy-size tap-scale ${on ? "is-on" : ""} ${inStock ? "" : "is-out"} ${!inStock && want === sz ? "is-want" : ""}`}
                      title={inStock ? (isMine ? "Your size" : undefined) : "Sold out"}
                    >
                      {isMine && <span className="my-size-dot is-corner" aria-hidden="true" />}
                      <span className="n font-num">{sz}</span>
                      {low && <span className="left">{left === 1 ? "Last one" : `${left} left`}</span>}
                      {canAsk && <Bell className="bell" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              {!isNativeApp && !want && !outOfStock && product.sizes.some((sz) => stockFor(product, color, sz) <= 0) && (
                <p className="buy-note"><Bell className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" /> Your size is gone? Tap it and we'll tell you when it's back.</p>
              )}
              {!isNativeApp && want && stockFor(product, color, want) <= 0 && (
                <BackInStock product={product} colorKey={color} size={want} photo={getImagesForColor(product, color)[0]?.url} onClose={() => setWant(null)} />
              )}
            </div>

            <div className="buy-row buy-cta" ref={ctaRef}>
              {outOfStock ? (
                isNativeApp ? (
                  <button
                    onClick={handleNotifyRestock}
                    disabled={notifyState === "loading" || notifyState === "done"}
                    className="w-full rounded-full font-body font-medium py-3.5 flex items-center justify-center gap-2 tap-scale"
                    style={{ background: notifyState === "done" ? "var(--teal)" : "var(--fg)", color: "var(--bg)", opacity: notifyState === "loading" ? 0.6 : 1 }}
                  >
                    {notifyState === "done" ? (
                      <><Check className="w-5 h-5" /> We'll let you know</>
                    ) : notifyState === "unavailable" ? (
                      <>Turn on notifications to get notified</>
                    ) : (
                      <><Bell className="w-5 h-5" /> {notifyState === "loading" ? "One sec..." : "Notify me when back"}</>
                    )}
                  </button>
                ) : (
                  <button onClick={askBack} className="w-full rounded-full font-body font-medium py-3.5 flex items-center justify-center gap-2 tap-scale" style={{ background: "var(--field-bg)", border: "1px solid var(--border)" }} data-testid="sold-out-ask">
                    <Bell className="w-5 h-5" /> Sold out — tell me when it's back
                  </button>
                )
              ) : !size ? (
                <button onClick={nudgeSizes} className="buy-add is-wait w-full rounded-full font-body font-medium py-3.5 flex items-center justify-center gap-2 tap-scale" data-testid="buy-add">
                  Pick a size to add · <span className="font-num">{money(effectivePrice(product))}</span>
                </button>
              ) : !canAdd ? (
                <button disabled className="buy-add is-wait w-full rounded-full font-body font-medium py-3.5 flex items-center justify-center gap-2 cursor-not-allowed">
                  This size is sold out
                </button>
              ) : (
                <>
                  {available > 1 && (
                    <div className="buy-qty flex items-center rounded-full flex-shrink-0">
                      <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3 tap-scale" aria-label="Decrease quantity">
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-num w-6 text-center" aria-live="polite">{qty}</span>
                      <button onClick={() => setQty((q) => Math.min(available, q + 1))} disabled={qty >= available} className="p-3 tap-scale" aria-label="Increase quantity">
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <Magnetic strength={10} className="flex-1 min-w-0">
                    <button onClick={handleAdd} className="buy-add glass-btn w-full rounded-full font-body font-medium py-3.5 tap-scale flex items-center justify-center gap-2" style={{ background: "var(--coral)", color: "#fff" }} data-testid="buy-add">
                      {added ? (<><Check className="w-5 h-5" /> Added</>) : (<><ShoppingCart className="w-5 h-5" /> Add to bag · <span className="font-num">{money(effectivePrice(product) * qty)}</span></>)}
                    </button>
                  </Magnetic>
                </>
              )}
            </div>

            <ul className="buy-trust">
              {[
                { icon: Truck, label: site.freeOver ? `Free delivery from ${money(site.freeOver)}` : saidaNote(site, money) ? `${money(site.deliveryFee)} delivery · ${saidaNote(site, money)}` : `${money(site.deliveryFee)} delivery, all Lebanon` },
                { icon: ShieldCheck, label: "Pay cash at your door" },
                site.exchangeDays > 0 ? { icon: RotateCcw, label: `Exchange within ${site.exchangeDays} days` } : { icon: MapPin, label: "Try it on in Saida" },
              ].map(({ icon: Icon, label }) => (
                <li key={label}>
                  <Icon className="w-4 h-4 text-teal flex-shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
            {!isNativeApp && (
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                onClick={(e) => {
                  const pick = [COLORS[color]?.label || color, size && `size ${size}`].filter(Boolean).join(", ");
                  e.currentTarget.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi ${STORE_NAME}! I'm asking about ${product.name} — ${money(effectivePrice(product))}${pick ? ` (${pick})` : ""}\n${productUrl}`)}`;
                }}
                target="_blank"
                rel="noopener noreferrer"
                className="buy-ask tap-scale"
                data-testid="buy-ask"
              >
                <MessageCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                <span>Not sure about the size or the colour? <b>Ask us on WhatsApp</b></span>
                <ChevronDown className="w-4 h-4 flex-shrink-0" style={{ transform: "rotate(-90deg)" }} aria-hidden="true" />
              </a>
            )}
          </section>

          {!outOfStock && welcomeFits(welcomeNow(site), isOnSale(product)) && <WelcomeNote className="mb-6" />}

          <PieceWords text={product.desc} className="mb-6" />

          {/* Share row */}
          <div className="flex items-center gap-2">
            <span className="font-body text-xs text-muted mr-1">Share:</span>
            <button onClick={shareWhatsApp} className="glass rounded-full p-2.5 tap-scale hover:opacity-80 transition-opacity" aria-label="Share on WhatsApp">
              <MessageCircle className="w-4 h-4" />
            </button>
            <button onClick={copyLink} className="glass rounded-full p-2.5 tap-scale hover:opacity-80 transition-opacity flex items-center gap-1.5" aria-label="Copy link">
              <Link2 className="w-4 h-4" />
              {copied && <span className="font-body text-xs text-teal pr-1">Copied!</span>}
            </button>
            {(isNativeApp || (typeof navigator !== "undefined" && navigator.share)) && (
              <button onClick={handleShare} className="glass rounded-full p-2.5 tap-scale hover:opacity-80 transition-opacity" aria-label="Share">
                <Share2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <ProductReviews product={product} apiBase={apiBase} />

      {slots.length > 0 && <Reveal><CompleteTheLook product={product} color={color} slots={slots} openProduct={openProduct} /></Reveal>}

      {related.length > 0 && (
        <Reveal><AlsoRail title="You might also like" pieces={related} openProduct={openProduct} seeAll={goCatalog && catLabel ? () => goCatalog(product.category) : null} seeAllLabel={`All ${catLabel.toLowerCase()}`} /></Reveal>
      )}

      {/* Centering (translateX) is a static inline style, independent of the
          entrance animation on the inner wrapper. Previously the -50% shift
          only existed inside the dockIn keyframes' fill-mode — so on any
          device/browser that disables animations (reduced-motion settings,
          some Android battery-saver modes, etc.) the whole bar lost its
          transform and got pushed half off-screen, hiding Add to cart
          entirely. This is what happened on the Samsung Internet browser. */}
      <div
        className={`buy-dock fixed left-1/2 z-30 sm:hidden ${ctaSeen ? "is-away" : ""}`}
        aria-hidden={ctaSeen}
        style={{
          transform: "translateX(-50%)",
          width: "calc(100% - 24px)",
          maxWidth: 420,
          bottom: isNativeApp ? "calc(80px + env(safe-area-inset-bottom) + 0.75rem)" : "1rem",
        }}
      >
        <div className="glass rounded-2xl px-4 py-3 flex items-center gap-3 dock-in">
          <div className="flex-1 min-w-0">
            <p className="font-body text-xs text-muted truncate">{product.name}{size && !outOfStock ? ` · ${size}` : ""}</p>
            <p className="font-num text-base">{outOfStock ? "Sold out" : money(effectivePrice(product))}</p>
          </div>
          {outOfStock && isNativeApp ? (
            <button
              onClick={handleNotifyRestock}
              disabled={notifyState === "loading" || notifyState === "done"}
              className="rounded-full font-body font-medium px-5 py-2.5 flex items-center gap-2 flex-shrink-0 tap-scale"
              style={{ background: notifyState === "done" ? "var(--teal)" : "var(--fg)", color: "var(--bg)", opacity: notifyState === "loading" ? 0.6 : 1 }}
            >
              {notifyState === "done" ? <Check className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
              {notifyState === "done" ? "Notified" : notifyState === "loading" ? "..." : "Notify me"}
            </button>
          ) : outOfStock ? (
            <button onClick={askBack} className="rounded-full font-body font-medium px-5 py-2.5 flex items-center gap-2 flex-shrink-0 tap-scale" style={{ border: "1px solid var(--glass-border)" }}>
              <Bell className="w-4 h-4" /> Tell me
            </button>
          ) : (
            <button onClick={canAdd ? handleAdd : openSheet} tabIndex={ctaSeen ? -1 : 0} className="pick-open glass-btn rounded-full font-body font-medium px-5 py-2.5 tap-scale flex items-center gap-2 flex-shrink-0" style={{ background: "var(--coral)", color: "#fff" }} data-testid="dock-add">
              {added ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
              {added ? "Added" : canAdd ? "Add to bag" : "Choose size"}
            </button>
          )}
        </div>
      </div>

      {sheetOpen && (
        <SizeSheet
          product={product}
          color={color}
          onColor={pickColor}
          size={size}
          onSize={(s) => { if (s !== size && s) insight("size", { id: product.id, c: color, s, v: stockFor(product, color, s) }); setSize(s); }}
          qty={qty}
          setQty={setQty}
          onAdd={addFromSheet}
          onClose={() => setSheetOpen(false)}
          onSizeGuide={openGuide}
        />
      )}
      {showSizeGuide && <SizeGuideModal category={product.category} onClose={() => setShowSizeGuide(false)} />}
    </div>
  );
}

/* ============================================================
   CART DRAWER
   ============================================================ */
function CartItemThumb({ item }) {
  const products = useProducts();
  const product = products.find((p) => p.id === item.productId);
  const src = product ? getImages(product)[0] : null;
  const [ok, setOk] = useState(true);

  if (src && ok) {
    return (
      <div className="w-16 h-16 rounded-xl flex-shrink-0 overflow-hidden" style={{ border: "1px solid var(--glass-border)" }}>
        <img src={thumbUrlFor(src) || src} alt={item.name} className="w-full h-full" style={{ objectFit: "cover" }} onError={(e) => { if (e.currentTarget.src !== new URL(src, location.href).href) e.currentTarget.src = src; else setOk(false); }} />
      </div>
    );
  }

  // No photo → a small mesh tile in the product's colors (matches the site art).
  const c1 = product ? COLORS[product.colors[0]]?.hex || "#141414" : "#1A1A1E";
  const c2 = product ? COLORS[product.colors[1]]?.hex || c1 : "#1A1A1E";
  return (
    <div
      className="w-16 h-16 rounded-xl flex-shrink-0"
      style={{
        border: "1px solid var(--glass-border)",
        background: `radial-gradient(120% 120% at 20% 20%, ${c1} 0%, transparent 60%), radial-gradient(120% 120% at 80% 80%, ${c2} 0%, transparent 60%), #1A1A1E`,
      }}
    />
  );
}

/** The cart's lines for the welcome offer: their price, how many, and whether the piece has its own offer. */
function welcomeLines(cart, products) {
  return cart.map((i) => { const p = products.find((x) => x.id === i.productId); return { price: i.price, qty: i.qty, onSale: !!(p && isOnSale(p)) }; });
}

function CartDrawer({ open, onClose, cart, products = [], updateQty, removeFromCart, total, onCheckout }) {
  const site = useSiteSettings();
  const delivery = deliveryFor(site, total);
  const welcome = welcomeOn(welcomeNow(site), welcomeLines(cart, products));
  // a piece that sold out or left the shop since it went in the bag says so here, not at the last step
  const gone = (item) => {
    if (!products.length) return false;
    const p = products.find((x) => x.id === item.productId);
    return !p || p.soldOut || stockFor(p, item.colorKey, item.size) <= 0;
  };
  const blocked = cart.some(gone);
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open]); // eslint-disable-line
  return (
    <>
      <div onClick={onClose} className={`fixed inset-0 z-40 transition-opacity ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`} style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(2px)" }} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        aria-hidden={!open}
        inert={!open}
        className="glass fixed right-3 w-[calc(100%-24px)] sm:w-96 z-50 rounded-3xl transition-transform duration-300 flex flex-col"
        style={{
          transform: open ? "translateX(0)" : "translateX(calc(100% + 24px))",
          visibility: open ? "visible" : "hidden",
          transitionProperty: "transform, visibility",
          top: isNativeApp ? "calc(0.75rem + env(safe-area-inset-top, 0px))" : "0.75rem",
          bottom: isNativeApp ? "calc(0.75rem + env(safe-area-inset-bottom, 0px))" : "0.75rem",
        }}
      >
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: "var(--border)" }}>
          <h2 className="font-display font-bold text-lg">Your cart</h2>
          <button onClick={onClose} className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center tap-scale" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {cart.length === 0 ? (
            <div className="text-center py-16">
              <ShoppingBag className="w-10 h-10 text-muted mx-auto mb-3" style={{ opacity: 0.3 }} />
              <p className="font-body text-sm text-muted">Your cart is empty</p>
            </div>
          ) : (
            cart.map((item) => {
              const out = gone(item);
              return (
                <div key={item.key} className="flex gap-3" style={out ? { opacity: 0.75 } : undefined}>
                  <CartItemThumb item={item} />
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-sm font-medium truncate">{item.name}</p>
                    <p className="font-body text-xs text-muted">{item.color} · {item.size}</p>
                    {out ? (
                      <p className="font-body text-xs font-medium mt-2" style={{ color: "var(--coral)" }}>Sold out — remove it to check out</p>
                    ) : (
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center rounded-full" style={{ background: "var(--field-bg)", border: "1px solid var(--border)" }}>
                          <button onClick={() => (item.qty > 1 ? updateQty(item.key, -1) : removeFromCart(item.key))} className="w-9 h-9 flex items-center justify-center tap-scale" aria-label={item.qty > 1 ? "One less" : "Remove"}>
                            {item.qty > 1 ? <Minus className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                          </button>
                          <span className="font-num text-sm w-6 text-center" aria-live="polite">{item.qty}</span>
                          <button onClick={() => updateQty(item.key, 1)} className="w-9 h-9 flex items-center justify-center tap-scale" aria-label="One more">
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-num text-sm">{money(item.price * item.qty)}</span>
                      </div>
                    )}
                  </div>
                  <button onClick={() => removeFromCart(item.key)} className="w-9 h-9 -mt-1.5 -mr-2 rounded-full flex items-center justify-center text-muted hover:text-coral transition-colors self-start" aria-label={`Remove ${item.name}`}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 border-t space-y-1" style={{ borderColor: "var(--border)" }}>
            <FreeDeliveryMeter subtotal={total} money={money} />
            {welcome && (welcome.discount > 0 || welcome.short > 0) && <WelcomeNote amount={welcome.discount} short={welcome.short} money={money} className="mb-3" />}
            <div className="flex items-center justify-between font-body text-sm">
              <span className="text-muted">Subtotal</span>
              <span className="font-num text-lg">{money(total)}</span>
            </div>
            <p className="font-body text-xs text-muted mb-3">{delivery ? `+ ${money(delivery)} delivery${saidaNote(site, money) ? ` (${saidaNote(site, money)})` : ""}, paid at your door` : "Free delivery · pay at your door"}</p>
            <button onClick={onCheckout} disabled={blocked} className="glass-btn w-full font-body font-semibold py-3.5 rounded-full tap-scale" style={{ background: "var(--coral)", color: "#fff", opacity: blocked ? 0.5 : 1 }}>
              {blocked ? "Remove the sold-out piece first" : "Checkout"}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

/* ============================================================
   CHECKOUT
   ============================================================ */
function CheckoutView({ cart, products = [], total, onSubmitted, onPaying, goCatalog }) {
  // the delivery details of the last order (kept on this device when the
  // shopper said so), so the next checkout is two taps
  const [saved] = useState(() => loadCheckoutInfo());
  const [form, setForm] = useState(() => ({
    name: "", phone: "", area: "", address: "", notes: "",
    ...(saved || {}),
  }));
  const [remember, setRemember] = useState(true);
  // signed in to My Kanaan: the name and the proven number are already there
  const member = useMe(!isNativeApp);
  useEffect(() => {
    if (!member || !member.signedIn) return;
    setForm((f) => ({ ...f, name: f.name || member.name || "", phone: f.phone || member.pretty || "" }));
  }, [member && member.signedIn]); // eslint-disable-line react-hooks/exhaustive-deps
  const [error, setError] = useState("");
  const [bad, setBad] = useState(""); // the field to fix
  const [sending, setSending] = useState(false);
  const [offline, setOffline] = useState(false); // the shop's server couldn't be reached: WhatsApp instead
  const site = useSiteSettings();
  // how it is paid: cash at the door, or Whish Money now (only when the shop switched it on)
  const [payPick, setPayPick] = useState("cod");
  const [whishDown, setWhishDown] = useState(false); // Whish didn't answer: cash is offered in one tap
  const payBy = site.whish && payPick === "whish" ? "whish" : "cod";
  const refs = { name: useRef(null), phone: useRef(null), area: useRef(null), address: useRef(null) };

  useEffect(() => {
    document.title = `Checkout — ${STORE_NAME}`;
  }, []);

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); if (bad === k) { setBad(""); setError(""); } };
  // Saida (the shop's own town) has its own fee: it's its own choice in the list (16 Nov 2026, the owner)
  const delivery = deliveryFor(site, total, form.area);
  const saida = saidaNote(site, money);
  const freeHere = site.freeOver > 0 && total >= site.freeOver;
  // "Saida" written in the address with South Lebanon chosen: say Saida has its own (lower) fee, one tap away
  const saidaHere = !!saida && form.area === "South Lebanon" && /\b(saida|sayda|saïda|sidon)\b|صيدا/i.test(form.address || "");
  const phoneOk = parsePhone(form.phone);
  // the welcome offer: once the number is in, the shop says whether it is a first order (then it comes off here)
  const wOffer = welcomeNow(site, { any: true });
  const wSum = welcomeOn(wOffer, welcomeLines(cart, products));
  const [firstOrder, setFirstOrder] = useState(null); // { phone, first } once asked
  const askPhone = phoneOk ? phoneOk.e164 : "";
  useEffect(() => {
    if (!wOffer || !askPhone) return undefined;
    if (firstOrder && firstOrder.phone === askPhone) return undefined;
    let gone = false;
    const t = setTimeout(async () => {
      try {
        const r = await fetchWithTimeout(`${apiBase}/api/welcome`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: `+${askPhone}` }) }, 8000);
        const d = await r.json().catch(() => ({}));
        if (!gone && r.ok && d.on) { setFirstOrder({ phone: askPhone, first: !!d.first }); insight("promo", { x: d.first ? "first" : "not-first", v: wSum ? wSum.discount : 0 }); }
      } catch { /* worked out when the order goes in */ }
    }, 500);
    return () => { gone = true; clearTimeout(t); };
  }, [askPhone, !!wOffer]); // eslint-disable-line
  const isFirst = !!(firstOrder && firstOrder.phone === askPhone && firstOrder.first);
  const notFirst = !!(firstOrder && firstOrder.phone === askPhone && !firstOrder.first);
  const discount = wSum && isFirst ? wSum.discount : 0;
  const grandTotal = total - discount + delivery;

  /* The WhatsApp message: the server's own lines and totals when the order
     was saved (what the shop's program shows), the cart's otherwise. */
  const buildMessage = (o) => {
    const lines = [
      o.orderNumber ? `New order from ${STORE_NAME} — Order #${o.orderNumber}` : `New order from ${STORE_NAME}`,
      "",
      ...o.items.map((i) => `• ${i.name} — ${i.color} / ${i.size} × ${i.qty} = ${money(i.price * i.qty)}`),
      "",
      `Subtotal: ${money(o.subtotal)}`,
      o.discount ? `Welcome offer (first order${o.welcomePct ? `, ${o.welcomePct}%` : ""}): −${money(o.discount)}` : null,
      `Delivery: ${o.delivery ? money(o.delivery) : "free"}`,
      `Total: ${money(o.total)}`,
      "",
      `Name: ${o.name}`,
      `Phone: ${o.phone}`,
      o.area ? `Governorate: ${o.area}` : null,
      `Address: ${o.address}`,
      o.notes ? `Notes: ${o.notes}` : null,
      "",
      "Payment: cash on delivery",
    ].filter((x) => x !== null);
    return lines.join("\n");
  };
  const waLink = (o) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildMessage(o))}`;

  const check = () => {
    if (!form.name.trim()) return ["name", "Write your name, so the driver knows who to ask for."];
    if (!form.phone.trim()) return ["phone", "Add a phone number — the driver calls it before coming."];
    if (!phoneOk) return ["phone", "Check the phone number — for example 03 123 456 or 70 123 456 (with + for a number outside Lebanon)."];
    if (!form.area) return ["area", "Choose your governorate."];
    if (form.address.trim().length < 6) return ["address", "Write the address: town, street, building — and a landmark helps."];
    return null;
  };

  const handleSubmit = async (e, by = payBy) => {
    if (e) e.preventDefault();
    const problem = check();
    if (problem) {
      setBad(problem[0]); setError(problem[1]);
      const el = refs[problem[0]] && refs[problem[0]].current;
      if (el) { el.focus(); el.scrollIntoView({ block: "center", behavior: "smooth" }); }
      return;
    }
    setError(""); setBad(""); setOffline(false); setWhishDown(false);
    setSending(true);
    const phone = phoneOk.pretty;
    let res = null; let data = {};
    try {
      // the order is registered first (the shop holds the pieces and sees it in Kanaan POS at once)
      res = await fetchWithTimeout(`${apiBase}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(), phone, area: form.area,
          address: form.address.trim(), notes: form.notes.trim(),
          pricing: 2, pay: by,
          items: cart.map((i) => ({
            productId: i.productId, colorKey: i.colorKey, color: i.color,
            size: i.size, qty: i.qty,
          })),
        }),
      }, 15000);
      data = await res.json().catch(() => ({}));
    } catch {
      // no answer from the shop's server: nothing was saved. The cart stays; the order can go on WhatsApp.
      setSending(false);
      setOffline(true);
      return;
    }
    if (!res.ok) {
      setSending(false);
      setError(data.error || "Something went wrong. Please try again.");
      if (data.field && refs[data.field]) setBad(data.field);
      if (data.whishOff) setPayPick("cod"); // switched off a moment ago: cash it is (the shopper sees why)
      if (data.whishDown) setWhishDown(true);
      return;
    }
    const order = {
      ...form, phone: data.phone || phone, orderNumber: data.orderNumber, track: data.track || "",
      items: data.items || cart, subtotal: data.subtotal ?? total, delivery: data.delivery ?? delivery, total: data.total ?? grandTotal,
      discount: Number(data.discount) || 0, welcomePct: data.welcome ? data.welcome.pct : 0,
      count: cart.reduce((sum, i) => sum + i.qty, 0),
    };
    markOrdered(); // this device has ordered: the pages stop offering a first-order discount
    if (remember) saveCheckoutInfo({ name: form.name.trim(), phone: order.phone, area: form.area, address: form.address.trim() }); else forgetCheckoutInfo();
    // Whish: the order's page takes over (it sends them to Whish, then shows the payment come in)
    if (data.pay === "whish" && data.payUrl && onPaying) {
      setSending(false);
      onPaying({ ...order, pay: "whish", payUrl: data.payUrl });
      return;
    }
    order.waUrl = waLink(order);
    // the sound and the buzz before WhatsApp takes over the screen (in the app it would be cut short)
    hapticSuccess();
    playSuccessChime();
    setSending(false);
    if (isNativeApp) {
      setTimeout(() => { window.open(order.waUrl, "_blank"); }, 380);
      order.waOpened = true;
    } else {
      // a browser may not let a page open WhatsApp after waiting for the server: the thank-you page has the button
      let w = null;
      try { w = window.open(order.waUrl, "_blank"); } catch { w = null; }
      order.waOpened = !!w;
    }
    onSubmitted(order);
  };

  // the server didn't answer: the same order, by WhatsApp (nothing is lost, and nothing pretends it was saved)
  const sendByWhatsApp = () => {
    const o = { ...form, phone: phoneOk ? phoneOk.pretty : form.phone, orderNumber: null, items: cart, subtotal: total, delivery, total: grandTotal, count: cart.reduce((sum, i) => sum + i.qty, 0) };
    if (remember) saveCheckoutInfo({ name: form.name.trim(), phone: o.phone, area: form.area, address: form.address.trim() });
    o.waUrl = waLink(o);
    o.viaWhatsApp = true;
    o.waOpened = true;
    setTimeout(() => onSubmitted(o), 300);
    return o.waUrl;
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 text-center">
        <ShoppingBag className="w-10 h-10 text-muted mx-auto mb-4" style={{ opacity: 0.3 }} />
        <p className="font-body text-muted mb-2">Your cart is empty</p>
        <p className="font-body text-muted text-sm mb-6">Add a few things before checking out.</p>
        {goCatalog && <button onClick={() => goCatalog("all")} className="glass-btn rounded-full font-body font-medium px-6 py-3 tap-scale" style={{ background: "var(--coral)", color: "#fff" }}>Shop the collection</button>}
      </div>
    );
  }

  const fieldCls = (k) => `field${bad === k ? " field-bad" : ""}`;
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-5 gap-10">
      <form onSubmit={handleSubmit} noValidate className="md:col-span-3 space-y-5">
        <h1 className="font-display font-bold text-2xl mb-2">Delivery details</h1>
        {saved && (
          <p className="font-body text-xs -mt-2 mb-1" style={{ color: "var(--teal-text)" }}>
            Filled in from your last order — check it's still right.
          </p>
        )}

        <Field label="Full name" required id="co-name">
          <input id="co-name" ref={refs.name} value={form.name} onChange={set("name")} className={fieldCls("name")} placeholder="Your name" autoComplete="name" enterKeyHint="next" aria-invalid={bad === "name"} />
        </Field>
        <Field label="Phone number" required id="co-phone" hint={form.phone && phoneOk ? `We'll call ${phoneOk.pretty}` : "The driver calls before coming"}>
          <input id="co-phone" ref={refs.phone} value={form.phone} onChange={set("phone")} onBlur={() => { if (phoneOk) setForm((f) => ({ ...f, phone: phoneOk.lebanon ? phoneOk.national : phoneOk.pretty })); }} className={fieldCls("phone")} placeholder="03 123 456" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="next" aria-invalid={bad === "phone"} />
        </Field>
        <Field label="Area" required id="co-area" hint={saida && !freeHere ? `Delivery ${money(site.saidaFee)} in Saida, ${money(site.deliveryFee)} everywhere else in Lebanon` : undefined}>
          <select id="co-area" ref={refs.area} value={form.area} onChange={set("area")} className={fieldCls("area")} autoComplete="address-level1" aria-invalid={bad === "area"} data-testid="co-area">
            <option value="" disabled>Choose…</option>
            {saida && <option value={LOCAL_AREA}>Saida</option>}
            {LEBANON_GOVERNORATES.map((a) => (
              <option key={a} value={a}>{saida && a === "South Lebanon" ? "South Lebanon (outside Saida)" : a}</option>
            ))}
          </select>
        </Field>
        <div>
          <Field label="Address" required id="co-address">
            <input id="co-address" ref={refs.address} value={form.address} onChange={set("address")} className={fieldCls("address")} placeholder="Town, street, building, a landmark" autoComplete="street-address" enterKeyHint="done" aria-invalid={bad === "address"} />
          </Field>
          {saidaHere && !freeHere && (
            <button type="button" onClick={() => setForm((f) => ({ ...f, area: LOCAL_AREA }))} className="font-body text-xs mt-1.5 tap-scale text-left" style={{ color: "var(--teal-text)" }} data-testid="co-saida">
              In Saida? Delivery there is {money(site.saidaFee)} — choose Saida
            </button>
          )}
        </div>
        <Field label="Notes (optional)" id="co-notes">
          <textarea id="co-notes" value={form.notes} onChange={set("notes")} rows={3} className="field resize-none" placeholder="A time that suits you, a size question…" />
        </Field>
        {site.whish && (
          <fieldset className="pay-pick" data-testid="pay-pick">
            <legend className="font-body text-sm mb-1.5">Payment</legend>
            <div className="pay-opts" role="radiogroup" aria-label="Payment">
              {[
                ["cod", Banknote, "Cash on delivery", "Pay the driver at your door"],
                ["whish", Smartphone, "Whish Money", "Pay now in the Whish app"],
              ].map(([k, Icon, title, line]) => (
                <button key={k} type="button" role="radio" aria-checked={payBy === k} onClick={() => { setPayPick(k); setWhishDown(false); if (error && !bad) setError(""); }}
                  className={`pay-opt tap-scale ${payBy === k ? "is-on" : ""}`} data-testid={`pay-${k}`}>
                  <span className="pay-ic" aria-hidden="true"><Icon className="w-[18px] h-[18px]" /></span>
                  <span className="pay-txt"><b>{title}</b><small>{line}</small></span>
                  <span className="pay-dot" aria-hidden="true" />
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <label className="flex items-center gap-2.5 font-body text-sm text-muted cursor-pointer select-none">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="w-4 h-4 accent-[var(--coral)]" />
          Remember my details on this device
        </label>

        {/* the total right above the button, on a phone too: no surprise at the door */}
        <div className="md:hidden glass rounded-2xl px-4 py-3 flex items-center justify-between font-body text-sm">
          <span className="text-muted">{(() => { const n = cart.reduce((a, i) => a + i.qty, 0); return `${n} ${n === 1 ? "piece" : "pieces"}`; })()}{discount ? <> · <span className="welcome-line">−{money(discount)} welcome</span></> : null} · {delivery ? `${money(delivery)} delivery` : "free delivery"}</span>
          <span className="font-num text-lg">{money(grandTotal)}</span>
        </div>

        {error && <p role="alert" className="font-body text-sm" style={{ color: "var(--coral-text)" }} data-testid="checkout-error">{error}</p>}
        {whishDown && !sending && (
          <button type="button" onClick={() => { setPayPick("cod"); handleSubmit(null, "cod"); }} className="w-full glass rounded-full font-body text-sm font-semibold py-3 tap-scale flex items-center justify-center gap-2" data-testid="pay-cash-instead">
            <Banknote className="w-4 h-4" /> Place it with cash on delivery instead
          </button>
        )}

        {offline ? (
          <div role="alert" className="glass rounded-2xl p-4 space-y-3">
            <p className="font-body text-sm"><b>We couldn't reach the shop just now.</b> Your order isn't lost — send it to us on WhatsApp and we'll confirm it there.</p>
            <a href={waLink({ ...form, phone: phoneOk ? phoneOk.pretty : form.phone, orderNumber: null, items: cart, subtotal: total, delivery, total: grandTotal })} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.currentTarget.href = sendByWhatsApp(); }} className="glass-btn w-full font-body font-semibold py-3.5 rounded-full tap-scale flex items-center justify-center gap-2" style={{ background: "var(--teal)", color: "#062420" }}>
              <MessageCircle className="w-5 h-5" /> Send the order on WhatsApp
            </a>
            <button type="submit" className="w-full font-body text-sm text-muted underline">Try again</button>
          </div>
        ) : (
          <>
            <Magnetic strength={8} className="block w-full">
              <button type="submit" disabled={sending} className="glass-btn w-full font-body font-semibold py-3.5 rounded-full tap-scale flex items-center justify-center gap-2" style={{ background: "var(--coral)", color: "#fff", opacity: sending ? 0.7 : 1 }} data-testid="place-order">
                {payBy === "whish"
                  ? (sending ? "Opening Whish…" : <><Smartphone className="w-[18px] h-[18px]" aria-hidden="true" /> Pay {money(grandTotal)} with Whish</>)
                  : (sending ? "Placing your order…" : <>Place order · {money(grandTotal)}</>)}
              </button>
            </Magnetic>
            <p className="font-body text-xs text-muted text-center" data-testid="pay-note">{payBy === "whish"
              ? "Whish opens: your Whish number, then the code Whish sends you. Your pieces are held for you while you pay."
              : "Pay cash at your door. WhatsApp opens with your order so you can message us about it."}</p>
          </>
        )}

        <style>{`
          .field { width: 100%; border: 1px solid var(--border); background: var(--field-bg); color: var(--fg); border-radius: 14px; padding: 0.7rem 1rem; font-family: 'Inter', sans-serif; font-size: 16px; }
          .field:focus { outline: none; border-color: var(--coral); box-shadow: 0 0 0 3px rgba(255,69,34,0.15); }
          .field-bad { border-color: var(--coral); box-shadow: 0 0 0 3px rgba(255,69,34,0.12); }
          .welcome-line { color: var(--teal-text); font-weight: 600; }
          .pay-pick { border: 0; margin: 0; padding: 0; min-width: 0; }
          .pay-opts { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
          @media (min-width: 768px) { .pay-opts { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
          .pay-opt { position: relative; display: flex; align-items: center; gap: 10px; min-height: 64px; padding: 12px 34px 12px 12px; border-radius: 20px; border: 1px solid var(--border); background: var(--field-bg); color: var(--fg); text-align: left; transition: border-color .2s, box-shadow .2s, background-color .2s; }
          .pay-opt:focus-visible { outline: 2px solid var(--coral); outline-offset: 2px; }
          .pay-opt.is-on { border-color: var(--coral); box-shadow: 0 0 0 3px rgba(255,69,34,0.14); background: color-mix(in srgb, var(--coral) 6%, var(--field-bg)); }
          .pay-ic { width: 36px; height: 36px; border-radius: 999px; display: grid; place-items: center; flex-shrink: 0; color: var(--fg-muted); background: color-mix(in srgb, var(--fg) 6%, transparent); }
          .pay-opt.is-on .pay-ic { color: #fff; background: var(--coral); }
          .pay-txt { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
          .pay-txt b { font-family: 'Space Grotesk', sans-serif; font-size: 14.5px; font-weight: 600; }
          .pay-txt small { font-family: 'Inter', sans-serif; font-size: 12.5px; color: var(--fg-muted); }
          .pay-dot { position: absolute; top: 50%; right: 12px; width: 16px; height: 16px; margin-top: -8px; border-radius: 999px; border: 2px solid var(--border); }
          .pay-opt.is-on .pay-dot { border-color: var(--coral); background: radial-gradient(circle, var(--coral) 0 4px, transparent 4.5px); }
          @media (prefers-reduced-motion: reduce) { .pay-opt { transition: none; } }
        `}</style>
      </form>

      <div className="md:col-span-2">
        <div className="glass rounded-3xl p-5 sticky top-24">
          <h2 className="font-display font-bold text-lg mb-4">Order summary</h2>
          <div className="space-y-3 mb-4">
            {cart.map((i) => (
              <div key={i.key} className="flex justify-between gap-3 font-body text-sm">
                <span className="text-muted">{i.name} <span className="whitespace-nowrap">· {i.size} × {i.qty}</span></span>
                <span className="font-num">{money(i.price * i.qty)}</span>
              </div>
            ))}
          </div>
          <FreeDeliveryMeter subtotal={total} money={money} />
          <div className="border-t pt-3 space-y-1.5" style={{ borderColor: "var(--border)" }}>
            <div className="flex justify-between font-body text-sm text-muted">
              <span>Subtotal</span>
              <span className="font-num">{money(total)}</span>
            </div>
            {wOffer && wSum && (discount > 0 ? (
              <div className="flex justify-between font-body text-sm welcome-line" data-testid="checkout-welcome">
                <span className="flex items-center gap-1.5"><Gift className="w-3.5 h-3.5" aria-hidden="true" /> Welcome · first order <span className="font-num">{wSum.pct}%</span></span>
                <span className="font-num">−{money(discount)}</span>
              </div>
            ) : notFirst ? (
              <p className="font-body text-xs text-muted" data-testid="checkout-welcome-used">This number has ordered before — the welcome offer is for a first order.</p>
            ) : wSum.short > 0 ? (
              <p className="font-body text-xs text-muted" data-testid="checkout-welcome-short">Add {money(wSum.short)} more for {wSum.pct}% off a first order.</p>
            ) : wSum.discount > 0 ? (
              <p className="font-body text-xs welcome-line" data-testid="checkout-welcome-hint">First order? {wSum.pct}% off (−{money(wSum.discount)}) {phoneOk ? "comes off when your order goes in." : "comes off once your number is in."}</p>
            ) : null)}
            <div className="flex justify-between font-body text-sm text-muted">
              <span>Delivery</span>
              <span className="font-num">{delivery ? money(delivery) : "Free"}</span>
            </div>
            <div className="flex justify-between items-center pt-1.5">
              <span className="font-body text-sm font-medium">Total · {payBy === "whish" ? "Whish Money" : "cash on delivery"}</span>
              <span className="font-num text-xl">{money(grandTotal)}</span>
            </div>
          </div>
          {site.exchangeDays > 0 && <p className="font-body text-xs text-muted mt-3 flex items-center gap-1.5"><RotateCcw className="w-3.5 h-3.5" /> Exchange within {site.exchangeDays} days</p>}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, required, id, hint }) {
  return (
    <div>
      <label htmlFor={id} className="font-body text-sm block mb-1.5">
        {label} {required && <span className="text-required" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && <p className="font-body text-xs text-muted mt-1.5">{hint}</p>}
    </div>
  );
}

/* ============================================================
   CONFIRMATION
   ============================================================ */
function ConfirmationView({ order, goHome }) {
  useEffect(() => { document.title = `Thank you — ${STORE_NAME}`; }, []);
  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 text-center">
      <div className="glass w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
        <Check className="w-8 h-8 text-teal" />
      </div>
      <h1 className="font-display font-bold text-2xl mb-2">{order && order.viaWhatsApp ? "Over to WhatsApp" : "Thank you — your order is in"}</h1>
      {order && (
        <>
          <p className="font-body text-muted mb-5">
            {order.viaWhatsApp
              ? "Send the message in WhatsApp and we'll confirm your order there."
              : <>We'll call {order.phone} to confirm, then deliver to {order.area || "you"}. Pay <b className="font-num" style={{ color: "var(--fg)" }}>{money(order.total)}</b> in cash at your door.</>}
          </p>
          {order.discount > 0 && !order.viaWhatsApp && (
            <p className="welcome-note justify-center mx-auto mb-5" style={{ maxWidth: 340 }} data-testid="thanks-welcome">
              <Gift className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
              <span>Welcome to Kanaan — your first order saved you <b className="font-num">{money(order.discount)}</b></span>
            </p>
          )}
          {order.orderNumber && (
            <div className="glass inline-flex flex-col items-center rounded-2xl px-6 py-4 mb-5">
              <span className="font-body text-xs text-muted">Your order number</span>
              <span className="font-num text-2xl mt-1" style={{ color: "var(--coral-text)" }}>#{order.orderNumber}</span>
            </div>
          )}
          {order.orderNumber && order.track && !isNativeApp && (
            <div className="mb-6 flex flex-col items-center gap-2">
              <a href={`/order/${order.orderNumber}?t=${encodeURIComponent(order.track)}`} className="glass inline-flex items-center gap-2 rounded-full font-body text-sm font-semibold px-5 py-3 tap-scale" data-testid="thanks-track">
                <Truck className="w-4 h-4" style={{ color: "var(--coral-text)" }} /> Follow your order
              </a>
              <span className="font-body text-xs text-muted">Every step comes on WhatsApp too</span>
            </div>
          )}
          {order.waUrl && (
            <div className="mb-8">
              <a href={order.waUrl} target="_blank" rel="noopener noreferrer" className={`${order.waOpened ? "glass" : "glass-btn"} inline-flex items-center justify-center gap-2 rounded-full font-body font-semibold px-6 py-3 tap-scale`} style={order.waOpened ? undefined : { background: "var(--teal)", color: "#062420" }}>
                <MessageCircle className="w-5 h-5" /> {order.waOpened ? "WhatsApp didn't open? Send it here" : "Send it to us on WhatsApp"}
              </a>
            </div>
          )}
        </>
      )}
      <button onClick={goHome} className="glass-btn font-body font-medium px-6 py-3 rounded-full tap-scale" style={{ background: "var(--fg)", color: "var(--bg)" }}>
        Keep shopping
      </button>
    </div>
  );
}

/* ============================================================
   IN-APP NOTIFICATION BANNER — لما إشعار يوصل والتطبيق مفتوح
   قدام المستخدم. أندرويد ما بيعرض بانر النظام تلقائياً بهالحالة،
   فهاد البديل الداخلي — بينزلق من فوق، وبيختفي لحاله بعد كم ثانية.
   ============================================================ */
function InAppNotificationBanner({ notification, onTap, onDismiss }) {
  if (!notification) return null;
  return (
    <div
      className="fixed left-3 right-3 z-[60] search-fade"
      style={{ top: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}
    >
      <button
        onClick={() => { onTap(); onDismiss(); }}
        className="glass w-full rounded-2xl p-3.5 flex items-start gap-3 text-left tap-scale"
      >
        <div className="glass rounded-xl p-2 flex-shrink-0" style={{ background: "rgba(255,69,34,0.12)" }}>
          <Bell className="w-4 h-4 text-coral" />
        </div>
        <div className="min-w-0 flex-1">
          {notification.title && <p className="font-body text-sm font-medium truncate">{notification.title}</p>}
          {notification.body && <p className="font-body text-xs text-muted mt-0.5 line-clamp-2">{notification.body}</p>}
        </div>
        <button onClick={(e) => { e.stopPropagation(); onDismiss(); }} className="p-1 flex-shrink-0 tap-scale" aria-label="Dismiss">
          <X className="w-4 h-4 text-muted" />
        </button>
      </button>
    </div>
  );
}

/* ============================================================
   WELCOME SHEET — شاشة ترحيب سريعة، مرة وحدة بس (أول تشغيل).
   بتشرح الميزات الحصرية بالتطبيق قبل ما نسأل عن إذن الإشعارات،
   حتى المستخدم يفهم القيمة قبل ما يوافق أو يرفض.
   ============================================================ */
function WelcomeSheet({ onDismiss }) {
  const perks = [
    { Icon: Bell, title: "Be the first to know", desc: "Sales, drops, and restocks — sent straight to you." },
    { Icon: Flame, title: "App Exclusives", desc: "Prices you won't find on the website — app only." },
    { Icon: Heart, title: "Keep track of favorites", desc: "Save pieces and pick up right where you left off." },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.5)" }} />
      <div
        className="glass relative w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-6"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="flex flex-col items-center text-center mb-6">
          <LogoMark variant="compact" className="h-8 w-auto mb-4" />
          <h2 className="font-display font-bold text-xl">Welcome to the app</h2>
          <p className="font-body text-sm text-muted mt-1">A few things that only work here</p>
        </div>

        <div className="space-y-4 mb-6">
          {perks.map(({ Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3">
              <div className="glass rounded-xl p-2 flex-shrink-0" style={{ background: "rgba(255,69,34,0.12)" }}>
                <Icon className="w-4 h-4 text-coral" />
              </div>
              <div>
                <p className="font-body text-sm font-medium">{title}</p>
                <p className="font-body text-xs text-muted mt-0.5 leading-5">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onDismiss}
          className="glass-btn w-full rounded-full font-body font-medium py-3 tap-scale"
          style={{ background: "var(--coral)", color: "#fff" }}
        >
          Let's go
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   APP TOP BAR — بديل خفيف للهيدر الكامل، حصري للتطبيق. يظهر بس
   بالصفحات غير الرئيسية (الهوم إلها ترحيبها الخاص، ما بتحتاج
   شريط فوقها). زر رجوع + عنوان الصفحة + سلة صغيرة، وخلص —
   ولا شعار كبير ولا قائمة ولا تبديل ثيم (هدول انتقلوا لمكان تاني).
   ============================================================ */
function routeTitle(route, currentProduct) {
  if (route.type === "catalog") {
    if (route.category === "all") return "Shop";
    return CATEGORIES.find((c) => c.id === route.category)?.label || "Shop";
  }
  if (route.type === "favorites") return "Favorites";
  if (route.type === "exclusives") return "App Exclusives";
  if (route.type === "privacy") return "Privacy Policy";
  if (route.type === "sale") return "On Sale";
  if (route.type === "product") return currentProduct?.name || "";
  if (route.type === "checkout") return "Checkout";
  if (route.type === "review") return "Your review";
  return "";
}

function AppTopBar({ title, canGoBack, onBack, cartCount, onCart }) {
  return (
    <div className="sticky top-0 z-30 px-3" style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}>
      <div className="glass rounded-2xl flex items-center justify-between px-2 py-2">
        <button
          onClick={onBack}
          className="p-2 tap-scale flex-shrink-0"
          aria-label="Back"
          style={{ visibility: canGoBack ? "visible" : "hidden" }}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display font-bold text-[15px] truncate px-2 flex-1 text-center">{title}</h1>
        <button onClick={onCart} className="relative p-2 tap-scale flex-shrink-0" aria-label="Cart">
          <ShoppingBag className="w-5 h-5" />
          {cartCount > 0 && (
            <span
              className="native-badge absolute top-0.5 right-0.5 bg-coral text-white text-[9px] font-num rounded-full flex items-center justify-center"
            >
              {cartCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   APP FOOTNOTE — بديل مصغّر للفوتر الكامل، حصري للتطبيق. الفوتر
   الأصلي (شعار + وصف + قائمة فئات نصية) مكرر مع الشريط السفلي
   وبلاطات الفئات يلي أصلاً موجودين — هون بس تذكير بسيط للمساعدة.
   ============================================================ */
function AppFootnote() {
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi ${STORE_NAME}! I have a question`)}`;
  return (
    <div className="px-4 sm:px-6 pb-6 pt-2 text-center">
      <a href={href} target="_blank" rel="noopener noreferrer" className="font-body text-xs text-muted hover:text-coral transition-colors">
        Need help? Chat with us on WhatsApp
      </a>
    </div>
  );
}

/* ============================================================
   PAGE TRANSITION — حصري للتطبيق. كل صفحة بتنزلق للداخل باتجاه
   منطقي (يمين لقدام، يسار لرجوع) بدل التبديل الفوري، زي أي
   تطبيق نيتف حقيقي. عالموقع ما في تغيير — بيضل التبديل فوري
   زي ما كان (احتراماً للـ SEO وسرعة التصفح بالمتصفح).
   ============================================================ */
function PageTransition({ path, direction, children }) {
  const { reducedMotion } = useApp();
  const [animating, setAnimating] = useState(true);

  /* Two fixes here.

     One: the animation used to play only once per session. `animating`
     flipped to false when the first transition ended and nothing ever set
     it back, so every navigation after the first was an instant swap.
     Resetting it on each path change is what makes it actually work.

     Two: it was gated to the app only. The website navigated with a hard
     cut — the old page gone, the new one abruptly there. */
  useEffect(() => { setAnimating(!morphNav); morphNav = false; }, [path]);

  if (reducedMotion) return <>{children}</>;

  // The app slides horizontally, the way a native screen stack does. The
  // website rises and fades, which suits a page load rather than a push.
  const animClass = isNativeApp
    ? (direction === "back" ? "page-slide-back" : "page-slide-forward")
    : "page-in";
  // مهم: بعد ما تخلص الحركة منشيل الـ class نهائياً (مش نخليها "both" وبس).
  // أي transform باقي مطبّق — حتى لو translateX(0) بلا تأثير بصري — بيكسر
  // أي عنصر position:fixed جوا الصفحة (زي شريط "Add to cart" العائم)،
  // لأنو بيصير "ثابت نسبة لهاد العنصر" مش نسبة للشاشة كلها.
  return (
    <div key={path} className={animating ? animClass : ""} onAnimationEnd={() => setAnimating(false)}>
      {children}
    </div>
  );
}

/* ============================================================
   BOTTOM TAB BAR — حصري لتطبيق أندرويد/آيفون (Capacitor).
   ما بيظهر على الموقع نهائياً — بديل التنقّل الشائع بتطبيقات
   التسوق، الأصابع بمتناول أسفل الشاشة بدل ما تمد إيدك للهيدر فوق.
   ============================================================ */
function BottomTabBar({ activeType, goHome, goCatalog, onSearch, goFavorites, onCart, cartCount, likesCount }) {
  const tabs = [
    { key: "home", label: "Home", Icon: HomeIcon, onPress: goHome, active: activeType === "home" },
    { key: "shop", label: "Shop", Icon: ShoppingBag, onPress: () => goCatalog("all"), active: activeType === "catalog" },
    { key: "search", label: "Search", Icon: Search, onPress: onSearch, active: false },
    { key: "favorites", label: "Favorites", Icon: Heart, onPress: goFavorites, active: activeType === "favorites", badge: likesCount },
    { key: "cart", label: "Cart", Icon: ShoppingCart, onPress: onCart, active: false, badge: cartCount },
  ];
  const activeIndex = tabs.findIndex((t) => t.active);

  const press = (fn) => () => {
    hapticLight();
    fn();
  };

  return (
    <nav
      className="native-tab-bar glass fixed left-3 right-3 z-40 flex items-stretch rounded-full"
      style={{ bottom: "calc(10px + env(safe-area-inset-bottom, 0px))" }}
    >
      {/* البلاطة المنزلقة — بديل "liquid glass" الحقيقي بدل خط تحتي رفيع.
          الحركة عندها overshoot خفيف (cubic-bezier مرن) — إحساس "مطاطي"
          ناعم بدل ما تقفز بشكل ميكانيكي من تبويب لتاني. */}
      {activeIndex >= 0 && (
        <span
          aria-hidden="true"
          className="absolute rounded-full"
          style={{
            top: 6, bottom: 6,
            width: `calc(${100 / tabs.length}% - 10px)`,
            left: `calc(${(activeIndex * 100) / tabs.length}% + 5px)`,
            background: "var(--coral)",
            boxShadow: "0 4px 14px rgba(255,69,34,0.35)",
            transition: "left 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
        />
      )}
      {tabs.map(({ key, label, Icon, onPress, active, badge }) => (
        <button
          key={key}
          onClick={press(onPress)}
          className="relative flex-1 flex flex-col items-center justify-center gap-0.5 tap-scale"
          style={{ paddingTop: 9, paddingBottom: 9, zIndex: 1 }}
          aria-label={label}
        >
          <span className="relative transition-colors duration-300" style={{ color: active ? "#fff" : "var(--fg-muted)" }}>
            <Icon className="w-5 h-5" fill={key === "favorites" && active ? "#fff" : "none"} />
            {!!badge && (
              <span
                className="native-badge absolute -top-1.5 -right-2 text-white text-[9px] font-num rounded-full flex items-center justify-center"
                style={{ background: active ? "rgba(255,255,255,0.35)" : "var(--coral)" }}
              >
                {badge}
              </span>
            )}
          </span>
          <span
            className="font-body transition-colors duration-300"
            style={{ fontSize: 10, color: active ? "#fff" : "var(--fg-muted)" }}
          >
            {label}
          </span>
        </button>
      ))}
    </nav>
  );
}

/* ============================================================
   FLOATING WHATSAPP HELP BUTTON
   ============================================================ */
/* What the shopper has picked on the product page (set by ProductView), so "Ask about this piece" on WhatsApp
   says which piece, colour and size — the shop answers without asking back. */
const productPick = { id: null, color: "", size: "" };

function WhatsAppFab({ raised, product = null }) {
  const { reducedMotion } = useApp();
  // بالتطبيق ما بنعرض هالزر العائم أبداً — كان يتصادم بصرياً مع شريط
  // التنقّل السفلي والبطاقات، وأصلاً في رابط "Need help?" بآخر كل
  // صفحة (AppFootnote) بيغطي نفس الحاجة بدون تراكم.
  if (isNativeApp) return null;

  const message = () => {
    if (!product) return `Hi ${STORE_NAME}! I have a question`;
    const pick = productPick.id === product.id ? [productPick.color, productPick.size && `size ${productPick.size}`].filter(Boolean).join(", ") : "";
    return `Hi ${STORE_NAME}! I'm asking about ${product.name} — ${money(effectivePrice(product))}${pick ? ` (${pick})` : ""}\n${SITE_URL}/product/${product.slug}`;
  };
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message())}`;
  const bottom = raised ? "6rem" : "1.25rem";
  return (
    <a
      href={href}
      onClick={(e) => { e.currentTarget.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message())}`; }}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={product ? `Ask about ${product.name} on WhatsApp` : "Chat with us on WhatsApp"}
      className="fab-wrap fixed right-4 z-30 flex items-center"
      style={{ bottom }}
      data-testid="whatsapp-fab"
    >
      <span className="fab-label glass rounded-full font-body text-sm px-3 py-2 mr-1" style={{ boxShadow: "var(--glass-shadow)" }}>
        {product ? "Ask about this piece" : "Need help? Chat with us"}
      </span>
      <span
        className={`glass glass-sheen rounded-full flex items-center justify-center tap-scale ${reducedMotion ? "" : "fab-pulse"}`}
        style={{ width: 46, height: 46, background: "var(--coral)", borderColor: "rgba(255,255,255,0.35)" }}
      >
        <MessageCircle className="w-5 h-5" style={{ color: "#fff" }} />
      </span>
    </a>
  );
}

/* ============================================================
   FOOTER
   ============================================================ */
/* The footer listed eleven categories in one tall column, which left most
   of its width empty and pushed contact details far down the page. It now
   works as three real blocks: who the shop is, everything it sells in two
   readable columns, and the ways to actually reach it — including where
   it physically is, which for a shop with a storefront in Saida is worth
   as much as the phone number. */
const MAPS_URL = "https://maps.app.goo.gl/APgMmZV7bCxhFXSz7";
const MAPS_EMBED =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d6649.532326482181!2d35.37186094409013!3d33.559451343385746!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x151ef1c9383886bb%3A0xefd93ea18e16a716!2sKanaan%20shop!5e0!3m2!1sen!2slb!4v1785150833911!5m2!1sen!2slb";

function Footer({ goCatalog, goSale }) {

  return (
    <footer className="mt-10 px-4 sm:px-6 pb-6 section-lazy">
      <div className="glass max-w-6xl mx-auto rounded-3xl px-5 sm:px-8 py-7 sm:py-12">
        <div className="grid gap-7 sm:gap-10 lg:grid-cols-12">

          {/* Identity */}
          <div className="lg:col-span-4 ft-id">
            <LogoMark variant="full" className="h-12 sm:h-16 w-auto mb-3" />
            <p className="font-body text-sm text-muted leading-6" style={{ maxWidth: 300 }}>
              Menswear in heavy fabrics with a youthful edge, from Saida to all of Lebanon.
            </p>
            <button
              onClick={goSale}
              className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 font-body text-sm font-medium tap-scale"
              style={{ background: "rgba(255,69,34,0.12)", border: "1px solid rgba(255,69,34,0.3)", color: "var(--coral-text)" }}
            >
              <Tag className="w-3.5 h-3.5" /> Shop the sale
            </button>
          </div>

          {/* Everything the shop sells, two columns so it reads at a glance */}
          <div className="lg:col-span-4">
            <p className="font-body text-sm font-medium mb-3">Shop</p>
            {/* a phone: three short columns; wider screens: two */}
            <div className="ft-shop">
              {CATEGORIES.map((c) => (
                <button key={c.id} onClick={() => goCatalog(c.id)} className="font-body text-sm text-muted hover:text-coral text-left transition-colors">{c.label}</button>
              ))}
            </div>
          </div>

          {/* Reaching the shop */}
          <div className="lg:col-span-4">
            <p className="font-body text-sm font-medium mb-3">Get in touch</p>

            <div className="ft-touch mb-3">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="glass rounded-2xl px-3 sm:px-4 py-3 flex items-center gap-2.5 sm:gap-3 tap-scale group min-w-0"
              >
                <span className="rounded-full p-2 flex-shrink-0" style={{ background: "rgba(18,179,160,0.14)" }}>
                  <MessageCircle className="w-4 h-4" style={{ color: "var(--teal)" }} />
                </span>
                <span className="min-w-0">
                  <span className="block font-body text-sm font-medium">WhatsApp</span>
                  <span className="block font-num text-xs text-muted whitespace-nowrap" dir="ltr">+961 81 445 681</span>
                </span>
                <ArrowRight className="ft-arrow w-4 h-4 text-muted ml-auto flex-shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>

              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="glass rounded-2xl px-3 sm:px-4 py-3 flex items-center gap-2.5 sm:gap-3 tap-scale group min-w-0"
              >
                <span className="rounded-full p-2 flex-shrink-0" style={{ background: "rgba(255,69,34,0.12)" }}>
                  <AtSign className="w-4 h-4" style={{ color: "var(--coral)" }} />
                </span>
                <span className="min-w-0">
                  <span className="block font-body text-sm font-medium">Instagram</span>
                  <span className="block font-body text-xs text-muted truncate">{INSTAGRAM_HANDLE}</span>
                </span>
                <ArrowRight className="ft-arrow w-4 h-4 text-muted ml-auto flex-shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
              </a>
            </div>

            {/* The real storefront, on a real map. Loading is deferred so it
                never competes with the shop itself for bandwidth. */}
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-2xl overflow-hidden tap-scale"
              style={{ border: "1px solid var(--glass-border)" }}
            >
              <div className="relative" style={{ height: 128 }}>
                <iframe
                  src={MAPS_EMBED}
                  title="Kanaan Shop on Google Maps"
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  style={{ border: 0, width: "100%", height: "100%", filter: "grayscale(0.25)" }}
                />
                {/* Keeps the whole tile behaving as one link instead of the
                    map swallowing the tap and panning. */}
                <span className="absolute inset-0" aria-hidden="true" />
              </div>
              <div className="px-4 py-3 flex items-center gap-3" style={{ background: "var(--glass-bg)" }}>
                <MapPin className="w-4 h-4 flex-shrink-0" style={{ color: "var(--coral)" }} />
                <span className="min-w-0">
                  <span className="block font-body text-sm font-medium">Kanaan Shop</span>
                  <span className="block font-body text-xs text-muted">H93H+RPQ, Sidon · Get directions</span>
                </span>
              </div>
            </a>
          </div>
        </div>

        <div className="border-t mt-7 sm:mt-10 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2" style={{ borderColor: "var(--border)" }}>
          <p className="font-body text-xs text-muted">Designed with care for {STORE_NAME}, 2026.</p>
          <a href="/privacy" className="font-body text-xs text-muted hover:text-coral transition-colors underline">Privacy Policy</a>
        </div>
      </div>
    </footer>
  );
}

/* Shared with the homepage (src/home/HomeLab.jsx), so it reuses the shop's
   own product card and data helpers instead of copies. */
export {
  useApp,
  ProductCard,
  getImageList,
  apiBase,
  ScrollProgress,
  AppTeaser,
  CATEGORIES,
  getImages,
  thumbUrlFor,
  isOnSale,
  money,
  effectivePrice,
  STORE_NAME,
  WHATSAPP_NUMBER,
  MAPS_URL,
};

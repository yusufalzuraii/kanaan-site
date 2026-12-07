/* ============================================================
   THE APP'S OWN PARTS (version 1.3, 7 Dec 2026)
   ------------------------------------------------------------
   Written after a first-time-eyes review of the Android app. What lives here is only in the app (never on the
   website), and is drawn in the app home's language — the shop's paper: a chapter title on a rule, ledger lines
   with a dotted leader, the swing tag. No icon in a coloured square, no slogans, no emoji.

     Sheet        a bottom sheet (drag down, tap outside, Esc or the phone's back button closes it)
     WelcomeSheet the first opening: the shop's terms as a ledger, and our own question about notifications
                  before the phone asks its own
     MoreView     /more — your orders, the shop, this app (appearance, notifications, privacy)
     AreaField    the checkout's "Area" as a sheet with each area's delivery fee, instead of the system list
   ============================================================ */
import React, { useEffect, useRef, useState } from "react";
import { X, ChevronRight, Check, Sun, Moon } from "lucide-react";
import { OpenNow } from "../components/SiteBits.jsx";
import { useSiteSettings, saidaNote } from "../lib/siteSettings.js";
import {
  pushBackClose, hapticLight, getMyOrders, pushPermission, openAppSettings, nativeShare, appVersionName,
} from "../native.js";

/** While mounted (and `on`), the phone's back button calls `close` instead of leaving the page. */
export function useBackClose(close, on = true) {
  const fn = useRef(close);
  fn.current = close;
  useEffect(() => {
    if (!on) return undefined;
    return pushBackClose(() => fn.current && fn.current());
  }, [on]);
}

/** The page behind a sheet doesn't scroll. */
function useLockScroll() {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
}

export function Sheet({ title, label, onClose, children, footer, testid }) {
  const [dragY, setDragY] = useState(0);
  const drag = useRef(null);
  useBackClose(onClose);
  useLockScroll();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []); // eslint-disable-line
  const onDown = (e) => { drag.current = { y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const onMove = (e) => { if (drag.current) setDragY(Math.max(0, e.clientY - drag.current.y)); };
  const onUp = () => { if (!drag.current) return; drag.current = null; if (dragY > 90) onClose(); else setDragY(0); };
  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={label || title} data-testid={testid}>
      <div className="pick-backdrop absolute inset-0" onClick={onClose} />
      <div
        className="pick-sheet ak-sheet relative w-full sm:max-w-md rounded-t-[28px]"
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined, transition: drag.current ? "none" : "transform 0.25s ease" }}
      >
        <div className="ak-sheet-grip touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span />
        </div>
        {title && (
          <div className="ak-sheet-head">
            <h2>{title}</h2>
            <button onClick={onClose} className="ak-round tap-scale" aria-label="Close"><X className="w-4 h-4" /></button>
          </div>
        )}
        <div className="ak-sheet-body">{children}</div>
        {footer && <div className="ak-sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* a ledger line: name · dotted leader · value, and an arrow only when it opens something */
export function Line({ name, value, onClick, href, strong, testid, children }) {
  const inner = (
    <>
      <span className={`ak-line-name ${strong ? "is-strong" : ""}`}>{name}</span>
      <span className="ak-dots" aria-hidden="true" />
      {value != null && <span className="ak-line-val">{value}</span>}
      {children}
      {(onClick || href) && <ChevronRight size={16} className="ak-line-go" aria-hidden="true" />}
    </>
  );
  if (href) return <a className="ak-line is-tap" href={href} target="_blank" rel="noopener noreferrer" data-testid={testid}>{inner}</a>;
  if (onClick) return <button type="button" className="ak-line is-tap" onClick={onClick} data-testid={testid}>{inner}</button>;
  return <div className="ak-line" data-testid={testid}>{inner}</div>;
}

export function Chapter({ title, note }) {
  return <div className="ak-chapter"><h2>{title}</h2>{note && <span>{note}</span>}</div>;
}

/* ------------------------------------------------------------
   The first opening
   ------------------------------------------------------------ */
export function WelcomeSheet({ onDone, money, LogoMark, onPrivacy }) {
  const s = useSiteSettings();
  const saida = saidaNote(s, money);
  const [perm, setPerm] = useState("checking");
  useEffect(() => { let on = true; pushPermission().then((p) => { if (on) setPerm(p); }); return () => { on = false; }; }, []);
  useLockScroll();
  useBackClose(() => onDone(false));
  const ask = perm === "prompt";
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Welcome to Kanaan Shop" data-testid="welcome">
      <div className="pick-backdrop absolute inset-0" />
      <div className="ak-welcome relative w-full sm:max-w-md">
        <i className="ak-eye" aria-hidden="true" />
        <LogoMark variant="compact" className="ak-welcome-logo" />
        <p className="ak-welcome-sub">Men's wear from our shop in Saida, now on your phone.</p>

        <div className="ak-welcome-ledger">
          <div className="ak-line"><span className="ak-line-name">Delivery</span><span className="ak-dots" /><span className="ak-line-val">{s.freeOver ? `free from ${money(s.freeOver)}` : `${money(s.deliveryFee)}${saida ? ` · ${saida}` : ""}`}</span></div>
          <div className="ak-line"><span className="ak-line-name">You pay</span><span className="ak-dots" /><span className="ak-line-val">cash at your door</span></div>
          {s.exchangeDays > 0 && <div className="ak-line"><span className="ak-line-name">Wrong size</span><span className="ak-dots" /><span className="ak-line-val">exchange within {s.exchangeDays} days</span></div>}
          <div className="ak-line"><span className="ak-line-name">Questions</span><span className="ak-dots" /><span className="ak-line-val">WhatsApp, any time</span></div>
        </div>

        {ask ? (
          <>
            <p className="ak-welcome-ask">Want a word when new pieces land, or when a size you wanted is back?</p>
            <button className="ak-btn is-coral tap-scale" onClick={() => { hapticLight(); onDone(true); }} data-testid="welcome-yes">Yes, tell me</button>
            <button className="ak-btn is-plain tap-scale" onClick={() => onDone(false)} data-testid="welcome-later">Not now</button>
          </>
        ) : (
          <button className="ak-btn is-coral tap-scale" style={{ marginTop: 22 }} onClick={() => onDone(perm === "granted")} data-testid="welcome-start">Start shopping</button>
        )}
        <p className="ak-welcome-foot">
          {ask ? "You can change this later in More. " : ""}
          <button type="button" onClick={onPrivacy}>Privacy policy</button>
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------
   /more
   ------------------------------------------------------------ */
const dayOf = (at) => { try { return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); } catch { return ""; } };

export function MoreView({ navigate, money, theme, setTheme, whatsapp, instagram, mapsUrl, storeName, playUrl, onEnablePush, likesCount, goFavorites }) {
  const s = useSiteSettings();
  const saida = saidaNote(s, money);
  const [orders] = useState(() => getMyOrders());
  const [perm, setPerm] = useState("checking");
  const [version, setVersion] = useState("");
  useEffect(() => {
    let on = true;
    pushPermission().then((p) => { if (on) setPerm(p); });
    appVersionName().then((v) => { if (on) setVersion(v); });
    return () => { on = false; };
  }, []);
  useEffect(() => { document.title = `More — ${storeName}`; }, [storeName]);

  const turnOn = async () => {
    hapticLight();
    if (perm === "denied") { await openAppSettings(); return; }
    const ok = await onEnablePush();
    setPerm(ok ? "granted" : await pushPermission());
  };
  const share = async () => {
    const ok = await nativeShare({ title: storeName, text: `${storeName} — men's wear from Saida, delivered all over Lebanon`, url: playUrl });
    if (!ok && navigator.share) navigator.share({ title: storeName, url: playUrl }).catch(() => {});
  };
  const insta = (() => { try { return "@" + new URL(instagram).pathname.replace(/\//g, ""); } catch { return "Instagram"; } })();

  return (
    <div className="ak-page" data-testid="more">
      <section>
        <Chapter title="Your orders" note={orders.length ? `${orders.length}` : null} />
        {orders.length === 0 ? (
          <p className="ak-note">Orders you place from this phone are kept here, each with its own page to follow it to your door.</p>
        ) : (
          <div className="ak-ledger">
            {orders.map((o) => (
              <Line
                key={o.n}
                strong
                name={<span className="font-num">#{o.n}</span>}
                value={<>{money(o.total)}<small> · {dayOf(o.at)}</small></>}
                onClick={() => navigate(`/order/${o.n}${o.t ? `?t=${encodeURIComponent(o.t)}` : ""}`)}
                testid="more-order"
              />
            ))}
          </div>
        )}
        {likesCount > 0 && <div className="ak-ledger"><Line name="Saved pieces" value={likesCount} onClick={goFavorites} /></div>}
      </section>

      <section>
        <Chapter title="The shop" />
        <p className="ak-open"><OpenNow /></p>
        <div className="ak-ledger">
          <Line name="WhatsApp" value="Ask us anything" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi ${storeName}! I have a question`)}`} testid="more-wa" />
          <Line name="Instagram" value={insta} href={instagram} />
          <Line name="Find us" value="Saida, on the map" href={mapsUrl} />
          <Line name="Delivery" value={s.freeOver ? `free from ${money(s.freeOver)}` : `${money(s.deliveryFee)}${saida ? ` · ${saida}` : ""}`} />
          <Line name="You pay" value="cash at your door" />
          {s.exchangeDays > 0 && <Line name="Exchanges" value={`within ${s.exchangeDays} days`} />}
        </div>
      </section>

      <section>
        <Chapter title="This app" />
        <div className="ak-ledger">
          <div className="ak-line">
            <span className="ak-line-name">Appearance</span>
            <span className="ak-dots" aria-hidden="true" />
            <span className="ak-seg" role="radiogroup" aria-label="Appearance" data-testid="more-theme">
              <span className="ak-seg-knob" style={{ transform: theme === "dark" ? "translateX(100%)" : "none" }} aria-hidden="true" />
              <button type="button" role="radio" aria-checked={theme === "light"} className={theme === "light" ? "is-on" : ""} onClick={() => { if (theme !== "light") { hapticLight(); setTheme("light"); } }}><Sun size={14} /> Light</button>
              <button type="button" role="radio" aria-checked={theme === "dark"} className={theme === "dark" ? "is-on" : ""} onClick={() => { if (theme !== "dark") { hapticLight(); setTheme("dark"); } }}><Moon size={14} /> Dark</button>
            </span>
          </div>
          {perm === "granted" && <Line name="Notifications" value={<><Check size={14} className="ak-ok" /> On</>} />}
          {perm === "prompt" && <Line name="Notifications" value="Turn on" onClick={turnOn} testid="more-push" />}
          {perm === "denied" && <Line name="Notifications" value="Off · open phone settings" onClick={turnOn} testid="more-push" />}
          <Line name="Privacy policy" onClick={() => navigate("/privacy")} testid="more-privacy" />
          <Line name="Share the app" onClick={share} />
        </div>
        {(perm === "prompt" || perm === "denied") && <p className="ak-note">New pieces, and the size you asked for when it's back. Nothing else.</p>}
      </section>

      <p className="ak-version">{storeName}{version ? ` · version ${version}` : ""}</p>
    </div>
  );
}

/* ------------------------------------------------------------
   The checkout's "Area"
   ------------------------------------------------------------ */
export function AreaField({ id, value, onChange, areas, invalid, inputRef, className = "" }) {
  const [open, setOpen] = useState(false);
  const now = areas.find((a) => a.value === value);
  return (
    <>
      <button
        type="button"
        id={id}
        ref={inputRef}
        className={`${className} ak-area`}
        aria-haspopup="dialog"
        aria-invalid={invalid}
        onClick={() => setOpen(true)}
        data-testid="co-area"
        data-value={value || ""}
      >
        <span className={now ? "" : "is-empty"}>{now ? now.label : "Choose your area"}</span>
        {now && now.fee && <small>{now.fee}</small>}
        <ChevronRight size={16} style={{ transform: "rotate(90deg)", opacity: 0.55, flexShrink: 0 }} aria-hidden="true" />
      </button>
      {open && (
        <Sheet title="Where do we deliver?" onClose={() => setOpen(false)} testid="area-sheet">
          <div className="ak-ledger" role="radiogroup" aria-label="Area">
            {areas.map((a) => (
              <button
                key={a.value}
                type="button"
                role="radio"
                aria-checked={a.value === value}
                className={`ak-line is-tap ak-pick ${a.value === value ? "is-on" : ""}`}
                onClick={() => { hapticLight(); onChange(a.value); setOpen(false); }}
                data-area={a.value}
              >
                <span className="ak-radio" aria-hidden="true" />
                <span className="ak-line-name">{a.label}</span>
                <span className="ak-dots" aria-hidden="true" />
                {a.fee && <span className="ak-line-val">{a.fee}</span>}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

export const APP_KIT_CSS = `
.ak-sheet { display: flex; flex-direction: column; max-height: min(88vh, 760px); padding: 0 0 calc(16px + var(--sab)); }
.ak-sheet-grip { display: flex; justify-content: center; padding: 10px 0 8px; cursor: grab; flex-shrink: 0; }
.ak-sheet-grip span { width: 40px; height: 5px; border-radius: 5px; background: var(--border); }
.ak-sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 2px 20px 12px; flex-shrink: 0; }
.ak-sheet-head h2 { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 20px; letter-spacing: -0.01em; }
.ak-sheet-body { overflow-y: auto; overscroll-behavior: contain; padding: 0 20px 6px; min-height: 0; }
.ak-sheet-foot { display: flex; align-items: center; gap: 10px; padding: 12px 20px 0; border-top: 1px solid var(--border); flex-shrink: 0; }
.ak-round { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--field-bg); border: 1px solid var(--border); flex-shrink: 0; }

.ak-page { max-width: 560px; margin: 0 auto; padding: 18px 0 28px; }
.ak-page section { margin-bottom: 30px; }
.ak-chapter { display: flex; align-items: baseline; justify-content: space-between; margin: 0 16px 2px; padding-bottom: 8px; border-bottom: 1.5px solid var(--fg); }
.ak-chapter h2 { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 22px; letter-spacing: -0.01em; }
.ak-chapter span { font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 14px; color: var(--fg-muted); }
.ak-ledger { display: flex; flex-direction: column; padding: 0 16px; }
.ak-sheet .ak-ledger { padding: 0; }
.ak-line { display: flex; align-items: center; gap: 10px; min-height: 54px; width: 100%; border-bottom: 1px solid var(--border); text-align: left; color: var(--fg); }
.ak-line.is-tap:active { background: var(--border); }
.ak-line-name { font-family: 'Inter', sans-serif; font-weight: 500; font-size: 15.5px; white-space: nowrap; }
.ak-line-name.is-strong { font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 16.5px; }
.ak-dots { flex: 1; min-width: 14px; height: 1px; border-bottom: 1.5px dotted var(--fg-muted); opacity: .55; transform: translateY(4px); }
.ak-line-val { display: inline-flex; align-items: center; gap: 5px; font-family: 'Inter', sans-serif; font-size: 14px; color: var(--fg-muted); text-align: right; min-width: 0; }
.ak-line-val small { font-size: 13px; }
.ak-line-go { color: var(--fg-muted); flex-shrink: 0; margin-left: -4px; }
.ak-ok { color: var(--teal-text); }
.ak-note { font-family: 'Inter', sans-serif; font-size: 13.5px; line-height: 1.55; color: var(--fg-muted); padding: 12px 16px 0; }
.ak-open { padding: 14px 16px 4px; }
.ak-version { font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 11px; letter-spacing: .22em; text-transform: uppercase; color: var(--fg-muted); text-align: center; padding-top: 4px; }

.ak-seg { position: relative; display: inline-grid; grid-template-columns: 1fr 1fr; padding: 3px; border-radius: 999px; background: var(--field-bg); border: 1px solid var(--border); flex-shrink: 0; }
.ak-seg button { position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 34px; padding: 0 13px; font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 500; color: var(--fg-muted); transition: color .25s ease; }
.ak-seg button.is-on { color: var(--bg); }
.ak-seg-knob { position: absolute; top: 3px; bottom: 3px; left: 3px; width: calc(50% - 3px); border-radius: 999px; background: var(--fg); transition: transform .38s cubic-bezier(.34,1.4,.64,1); }

.ak-btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 52px; border-radius: 999px; font-family: 'Inter', sans-serif; font-weight: 600; font-size: 15.5px; }
.ak-btn.is-coral { background: var(--coral); color: #fff; }
.ak-btn.is-ink { background: var(--fg); color: var(--bg); }
.ak-btn.is-plain { color: var(--fg-muted); min-height: 46px; font-weight: 500; }
.ak-btn.is-line { border: 1px solid var(--border); color: var(--fg); background: var(--field-bg); }

/* the first opening: the shop's swing tag, big */
.ak-welcome { --paper: #F7F4EE; background: var(--paper); color: #14141A; padding: 34px 22px calc(18px + var(--sab)); clip-path: polygon(22px 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 0 100%, 0 22px); animation: sheetIn .5s cubic-bezier(.16,1,.3,1) both; }
.ak-welcome .ak-eye { position: absolute; top: 12px; left: 50%; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: rgba(10,10,14,.5); box-shadow: inset 0 0 0 2px #9a958c; }
.ak-welcome-logo { display: block; height: 26px; width: auto; margin: 6px auto 0; filter: none !important; }
.ak-welcome-sub { font-family: 'Inter', sans-serif; font-size: 14px; line-height: 1.5; text-align: center; color: rgba(20,20,26,.66); margin: 10px auto 16px; max-width: 280px; }
.ak-welcome-ledger { border-top: 1.5px solid #14141A; }
.ak-welcome .ak-line { min-height: 46px; border-bottom-color: rgba(20,20,26,.12); color: #14141A; }
.ak-welcome .ak-line-name { font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 15px; }
.ak-welcome .ak-line-val { color: rgba(20,20,26,.7); font-size: 14px; }
.ak-welcome .ak-dots { border-bottom-color: rgba(20,20,26,.45); }
.ak-welcome-ask { font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 17px; line-height: 1.35; margin: 20px 0 14px; }
.ak-welcome .ak-btn.is-plain { color: rgba(20,20,26,.62); margin-top: 4px; }
.ak-welcome-foot { font-family: 'Inter', sans-serif; font-size: 12px; color: rgba(20,20,26,.6); text-align: center; margin-top: 10px; }
.ak-welcome-foot button { text-decoration: underline; text-underline-offset: 2px; color: inherit; min-height: 32px; }

/* the area, at checkout */
.ak-area { display: flex; align-items: center; gap: 10px; text-align: left; }
.ak-area span { flex: 1; min-width: 0; }
.ak-area span.is-empty { color: var(--fg-muted); }
.ak-area small { font-family: 'Space Grotesk', sans-serif; font-weight: 600; font-size: 13px; color: var(--teal-text); flex-shrink: 0; }
.ak-pick { min-height: 56px; }
.ak-radio { width: 20px; height: 20px; border-radius: 50%; border: 1.5px solid var(--fg-muted); flex-shrink: 0; display: grid; place-items: center; }
.ak-pick.is-on .ak-radio { border-color: var(--coral); }
.ak-pick.is-on .ak-radio::after { content: ''; width: 10px; height: 10px; border-radius: 50%; background: var(--coral); }
.ak-pick.is-on .ak-line-name { font-weight: 600; }

@media (prefers-reduced-motion: reduce) { .ak-welcome { animation: none; } .ak-seg-knob { transition: none; } }
`;

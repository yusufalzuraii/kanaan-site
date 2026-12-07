/* ============================================================
   NATIVE.JS — كل شي خاص بنسخة التطبيق (Capacitor) بمكان واحد.

   الفكرة: الموقع وتطبيق أندرويد/آيفون بيشغّلوا نفس الكود بالضبط.
   هاد الملف هو "الفرع" الوحيد يلي بيفرّق سلوك التطبيق عن سلوك
   الموقع — أي ميزة حصرية للتطبيق (اهتزاز، زر الرجوع، شريط الحالة،
   حفظ بيانات التوصيل...) بتمر من هون، بمكان واحد، بدل ما تكون
   متفرقة بكل الملف. لو يوماً حبينا نلغي ميزة حصرية أو نضيفها
   للموقع كمان، هاد أول وآخر مكان لازم نلمسه.
   ============================================================ */
import { Capacitor } from "@capacitor/core";

// true بس جوا تطبيق أندرويد/آيفون المبني، false على أي متصفح
// (بما فيه لما تفتح نفس الموقع من متصفح الموبايل نفسه)
// (one exception, for the shop's own use: a browser tab where sessionStorage "kanaan-app-preview" is "1" shows the
// app's screens too — that is how the Google Play / App Store pictures are taken from the live catalogue)
const appPreview = (() => { try { return sessionStorage.getItem("kanaan-app-preview") === "1"; } catch { return false; } })();
export const isNativeApp = Capacitor.isNativePlatform() || appPreview;
const PUSH_TOKEN_KEY = "kanaan-push-token";

/* ----------------------------------------------------------
   اهتزاز خفيف (Haptics) — بلحظات محددة بس، مش بكل ضغطة، حتى يضل
   له معنى ("إشارة نجاح") بدل ما يصير إزعاج.
   ---------------------------------------------------------- */
let hapticsModule = null;
async function getHaptics() {
  if (!isNativeApp) return null;
  if (!hapticsModule) {
    hapticsModule = await import("@capacitor/haptics");
  }
  return hapticsModule;
}

// اهتزاز خفيف لطيف — لإضافة للسلة، اختيار مقاس/لون، toggle المفضلة
export async function hapticLight() {
  const mod = await getHaptics();
  if (!mod) return;
  try {
    await mod.Haptics.impact({ style: mod.ImpactStyle.Light });
  } catch { /* الجهاز ما بيدعم اهتزاز، تجاهل بهدوء */ }
}

// اهتزاز "نجاح" أوضح شوي — لتأكيد إرسال الطلب
export async function hapticSuccess() {
  const mod = await getHaptics();
  if (!mod) return;
  try {
    await mod.Haptics.notification({ type: mod.NotificationType.Success });
  } catch { /* تجاهل */ }
}

/* ----------------------------------------------------------
   صوت نجاح خفيف — بدون أي ملف صوتي خارجي، مولّد مباشرة بالكود عبر
   Web Audio API (نغمتين قصيرتين صاعدتين، أقل من نص ثانية). هيك
   ما بنحتاج نحمّل أو نرفع ملف mp3، وما في وزن إضافي على حجم التطبيق.
   لو المستخدم حاطط جهازو صامت (silent/vibrate mode)، أندرويد
   بيتكفّل يمنع الصوت تلقائياً — إحنا بس بنطلبه، مش بنفرضه.
   ---------------------------------------------------------- */
export function playSuccessChime() {
  if (!isNativeApp) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;

    const playTone = (freq, start, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + start);
      gain.gain.linearRampToValueAtTime(0.18, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur);
    };

    playTone(660, 0, 0.14);   // نغمة أولى
    playTone(880, 0.1, 0.22); // نغمة تانية أعلى، إحساس "تمام/نجاح"

    setTimeout(() => ctx.close(), 500);
  } catch { /* أي مشكلة هون ما لازم توقف تأكيد الطلب */ }
}

/* ----------------------------------------------------------
   زر الرجوع الفيزيائي بأندرويد — لازم يرجع بالراوتر الداخلي
   (متل ضغطة "رجوع" بالمتصفح) قبل ما يفكر يقفل التطبيق. بيتوصل
   بالـ App.jsx عبر registerBackButtonHandler(canGoBack, onBack).
   ---------------------------------------------------------- */
/* Anything that opens over the page (a size sheet, the filter sheet, the photo viewer, a picker) puts its "close me"
   on this stack while it is open: the phone's back button closes the top one before it goes anywhere else. */
const backStack = [];
export function pushBackClose(close) {
  const entry = { close };
  backStack.push(entry);
  return () => { const i = backStack.indexOf(entry); if (i >= 0) backStack.splice(i, 1); };
}
export function closeTopSheet() {
  const top = backStack[backStack.length - 1];
  if (!top) return false;
  try { top.close(); } catch { /* ignore */ }
  return true;
}

export async function registerBackButtonHandler({ canGoBack, onBackWithinApp, onExitApp }) {
  if (!isNativeApp) return () => {};
  const { App } = await import("@capacitor/app");

  const sub = await App.addListener("backButton", () => {
    if (closeTopSheet()) return;
    if (canGoBack()) {
      onBackWithinApp();
    } else {
      onExitApp();
    }
  });

  return () => sub.remove();
}

/* ----------------------------------------------------------
   شريط الحالة (Status bar) — لونو يتبع الثيم الحالي بدل ما يضل
   افتراضي رمادي/أسود ثابت مهما تغيّر الثيم.
   ---------------------------------------------------------- */
export async function syncStatusBar(theme) {
  if (!isNativeApp) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    // edge to edge (Android 15 and up) the page itself is behind the status bar: only the icons' colour is ours.
    // The background call is kept for older phones and is allowed to fail on its own.
    await StatusBar.setStyle({ style: theme === "dark" ? Style.Dark : Style.Light });
    try { await StatusBar.setBackgroundColor({ color: theme === "dark" ? "#0B0B0E" : "#F2F2F4" }); } catch { /* edge to edge */ }
  } catch { /* بعض أجهزة الأندرويد ما بتدعم لون status bar، تجاهل */ }
}

/* ----------------------------------------------------------
   إخفاء شاشة الـ splash بعد ما التطبيق يصير جاهز فعلياً (مش بعد
   وقت ثابت) — هيك ما في "ومضة" شاشة بيضا بين الـ splash والمحتوى.
   ---------------------------------------------------------- */
export async function hideSplashScreen() {
  if (!isNativeApp) return;
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide();
  } catch { /* تجاهل */ }
}

/* ----------------------------------------------------------
   مشاركة نيتف حقيقية (بدل نافذة واتساب/نسخ الرابط المستخدمة
   بالموقع) — بتفتح قائمة المشاركة الأصلية لأندرويد.
   ---------------------------------------------------------- */
export async function nativeShare({ title, text, url }) {
  if (!isNativeApp) return false;
  try {
    const { Share } = await import("@capacitor/share");
    await Share.share({ title, text, url, dialogTitle: title });
    return true;
  } catch {
    return false; // المستخدم لغى المشاركة أو صار خطأ — نرجع false ليستخدموا fallback الموقع
  }
}

/* ----------------------------------------------------------
   حفظ بيانات التوصيل تلقائياً — ميزة حصرية للتطبيق (زي ما اتفقنا):
   بالموقع بيضل المستخدم يكتب اسمو وهاتفو وعنوانو من جديد كل مرة،
   بالتطبيق بتنحفظ محلياً وتنعبّى تلقائياً بالمرة الجاية.
   ---------------------------------------------------------- */
const CHECKOUT_INFO_KEY = "kanaan-checkout-info";

/* The delivery details of the last order, kept on this device (the app, and
   the website too since 30 Oct 2026, with a "remember me" the shopper can
   untick) so the next checkout is two taps. */
export function saveCheckoutInfo(form) {
  try {
    // ما بنخزن الملاحظات (notes) — غالباً خاصة بطلب معيّن، مش بيانات ثابتة عن الزبون
    const { notes, ...persistent } = form;
    localStorage.setItem(CHECKOUT_INFO_KEY, JSON.stringify(persistent));
  } catch { /* تجاهل */ }
}

export function forgetCheckoutInfo() {
  try { localStorage.removeItem(CHECKOUT_INFO_KEY); } catch { /* تجاهل */ }
}

export function loadCheckoutInfo() {
  try {
    const saved = localStorage.getItem(CHECKOUT_INFO_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

/* ----------------------------------------------------------
   "شفتها مؤخراً" — تخصيص حقيقي حصري للتطبيق. كل ما المستخدم يفتح
   صفحة منتج، بنسجّل الـ id، وبنعرض آخر 10 بالهوم. أحدث منتج
   بيصير الأول (بنشيلو إذا كان موجود قبل، وبنحطو بأول القائمة).
   ---------------------------------------------------------- */
const RECENTLY_VIEWED_KEY = "kanaan-recently-viewed";
const RECENTLY_VIEWED_MAX = 10;

export function addRecentlyViewed(productId) {
  if (!isNativeApp || !productId) return;
  try {
    const list = getRecentlyViewed().filter((id) => id !== productId);
    list.unshift(productId);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(list.slice(0, RECENTLY_VIEWED_MAX)));
  } catch { /* تجاهل */ }
}

export function getRecentlyViewed() {
  if (!isNativeApp) return [];
  try {
    const saved = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const list = saved ? JSON.parse(saved) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/* ----------------------------------------------------------
   سحب من حافة الشاشة للرجوع (edge-swipe back) — زي آيفون وأغلب
   تطبيقات أندرويد الاحترافية. بنتتبع بس اللمسات يلي بتبلش قريبة
   جداً من الحافة اليسرى (أول ~24px)، وإذا انسحبت لليمين مسافة
   كافية بسرعة معقولة، منعتبرها "رجوع" ومنستدعي onTrigger().
   ---------------------------------------------------------- */
export function registerEdgeSwipeBack(onTrigger) {
  if (!isNativeApp) return () => {};

  const EDGE_ZONE = 24; // px من الحافة اليسرى يلي فيها اللمسة لازم تبلش
  const THRESHOLD = 80; // px أقل مسافة سحب حتى تعتبر "رجوع"
  let startX = null;
  let startY = null;
  let tracking = false;

  const onStart = (e) => {
    const t = e.touches[0];
    if (t.clientX <= EDGE_ZONE) {
      startX = t.clientX;
      startY = t.clientY;
      tracking = true;
    } else {
      tracking = false;
    }
  };

  const onMove = (e) => {
    if (!tracking || startX == null) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = Math.abs(t.clientY - startY);
    // سحب أفقي واضح بمسافة كافية، وحركة رأسية محدودة (مش سكرول عمودي)
    if (dx > THRESHOLD && dy < 60) {
      tracking = false;
      startX = null;
      onTrigger();
    }
  };

  const onEnd = () => {
    tracking = false;
    startX = null;
  };

  window.addEventListener("touchstart", onStart, { passive: true });
  window.addEventListener("touchmove", onMove, { passive: true });
  window.addEventListener("touchend", onEnd, { passive: true });

  return () => {
    window.removeEventListener("touchstart", onStart);
    window.removeEventListener("touchmove", onMove);
    window.removeEventListener("touchend", onEnd);
  };
}

/* ----------------------------------------------------------
   إشعارات Push — طلب الإذن، تسجيل توكن الجهاز عند سيرفرنا، والتعامل
   مع ضغطة المستخدم على إشعار (بيفتح رابط معيّن إذا كان مرفق فيه).
   بيستدعى مرة وحدة لما التطبيق يفتح — إذا المستخدم رفض الإذن أو
   الجهاز ما بيدعم، بنسكت ونكمل عادي، الإشعارات مش وظيفة أساسية.
   ---------------------------------------------------------- */
/* "granted" | "prompt" | "denied" | "none" (a browser, or a phone without it) */
export async function pushPermission() {
  if (!Capacitor.isNativePlatform()) return "none";
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const perm = await PushNotifications.checkPermissions();
    if (perm.receive === "granted") return "granted";
    if (perm.receive === "denied") return "denied";
    return "prompt";
  } catch { return "none"; }
}

/* The phone's own settings page for this app (to switch notifications back on after a "no"). */
export async function openAppSettings() {
  try {
    const { App } = await import("@capacitor/app");
    if (App.openSettings) { await App.openSettings(); return true; }
  } catch { /* ignore */ }
  return false;
}

let pushListening = false;
/* ask: true = show the phone's permission question if it hasn't been answered (only after the shopper said yes to
   ours); false = only carry on when it was already allowed. Returns whether notifications are on. */
export async function registerPushNotifications(apiBaseUrl, onNotificationTap, onForegroundNotification, ask = true) {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");

    let perm = await PushNotifications.checkPermissions();
    if (ask && (perm.receive === "prompt" || perm.receive === "prompt-with-rationale")) {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== "granted") return false; // المستخدم رفض — بنحترم قراره

    if (pushListening) { await PushNotifications.register(); return true; }
    pushListening = true;
    await PushNotifications.register();

    PushNotifications.addListener("registration", async (token) => {
      try { localStorage.setItem(PUSH_TOKEN_KEY, token.value); } catch { /* تجاهل */ }
      try {
        await fetch(`${apiBaseUrl}/api/push/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: token.value, platform: "android" }),
        });
      } catch { /* هيك بس — منجرب تسجيل تاني بالمرة الجاية يفتح فيها التطبيق */ }
    });

    // لما المستخدم يدوس عالإشعار (والتطبيق كان مسكّر أو بالخلفية) —
    // بنفتح الصفحة *جوا التطبيق* عبر الراوتر الداخلي، مش عبر نقلة
    // صفحة كاملة (يلي كانت بتفتح متصفح خارجي لأنو دومين الموقع
    // مختلف عن دومين نسخة التطبيق المحلية).
    PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
      const url = action?.notification?.data?.url;
      if (url && onNotificationTap) onNotificationTap(url);
    });

    // لما إشعار يوصل *والتطبيق مفتوح قدام المستخدم فعلياً* — أندرويد
    // ما بيعرض تلقائياً بانر النظام بهالحالة (هيك سلوكو الطبيعي بكل
    // تطبيق)، فلازم نمسكه إحنا ونعرض بانر داخلي بديل، وإلا كان
    // الإشعار "بيختفي" بصمت من غير ما المستخدم يحس فيه إطلاقاً.
    PushNotifications.addListener("pushNotificationReceived", (notification) => {
      if (onForegroundNotification) {
        onForegroundNotification({
          title: notification?.title || "",
          body: notification?.body || "",
          url: notification?.data?.url || null,
        });
      }
    });
    return true;
  } catch { /* أي مشكلة هون ما لازم توقف باقي التطبيق */ return false; }
}

/* ----------------------------------------------------------
   شاشة الترحيب الأولى — تظهر مرة وحدة بس، أول ما حد يفتح التطبيق
   لأول مرة، وبتشرح الإشعارات والميزات الحصرية قبل ما نطلب إذن
   الإشعارات فعلياً (أفضل نشرح القيمة الأول، بعدين نسأل الإذن —
   معدل موافقة أعلى بكتير من سؤال فجأة بلا سياق).
   ---------------------------------------------------------- */
const WELCOME_SEEN_KEY = "kanaan-welcome-seen";

export function hasSeenWelcome() {
  if (!isNativeApp) return true;
  try {
    return localStorage.getItem(WELCOME_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

export function markWelcomeSeen() {
  if (!isNativeApp) return;
  try {
    localStorage.setItem(WELCOME_SEEN_KEY, "1");
  } catch { /* تجاهل */ }
}

/* ----------------------------------------------------------
   بادج عدد قطع السلة على أيقونة التطبيق نفسها (خارج التطبيق،
   عالشاشة الرئيسية لأندرويد) — مو كل مشغّلات أندرويد (launchers)
   بتدعمها، فبنحاول بهدوء وبنتجاهل لو مش مدعومة، بدون ما نكسر شي.
   ---------------------------------------------------------- */
let badgePermissionAsked = false;

export async function updateAppBadge(count) {
  if (!isNativeApp) return;
  try {
    const { Badge } = await import("@capawesome/capacitor-badge");

    // لازم نطلب إذن البادج قبل أول استخدام — بدونها Badge.set() بيفشل
    // بصمت على أغلب الأجهزة، وهاد كان سبب عدم ظهور الرقم فعلياً.
    if (!badgePermissionAsked) {
      badgePermissionAsked = true;
      const perm = await Badge.checkPermissions();
      if (perm.display !== "granted") {
        await Badge.requestPermissions();
      }
    }

    if (count > 0) {
      await Badge.set({ count });
    } else {
      await Badge.clear();
    }
  } catch { /* الجهاز/المشغّل ما بيدعم البادج — تجاهل بهدوء */ }
}

/* ----------------------------------------------------------
   نغمة خفيفة جداً — لضغطات بسيطة متكررة (مفضلة، إضافة للسلة).
   أخف وأقصر بكتير من نغمة النجاح الكاملة، حتى ما تصير مزعجة لو
   المستخدم عم يضيف كذا قطعة ورا بعض بسرعة.
   ---------------------------------------------------------- */
export function playTapChime() {
  if (!isNativeApp) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 740;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
    setTimeout(() => ctx.close(), 250);
  } catch { /* تجاهل */ }
}

/* ----------------------------------------------------------
   حالة الاتصال بالإنترنت — بنستخدمها لعرض بانر بسيط بدل ما نخلي
   الصفحات تظهر فاضية بصمت أو نعتمد على شاشة خطأ المتصفح المزعجة.
   بما إنو الواجهة هلق محزّمة محلياً جوا التطبيق (مش محمّلة لايف)،
   هي بتفتح طبيعي حتى بلا إنترنت — بس البيانات الحية (منتجات جديدة،
   إرسال طلب...) ما بتشتغل، فبنعلم المستخدم بهدوء بدل ما نسكت.
   ---------------------------------------------------------- */
export async function registerNetworkListener(onChange) {
  if (!isNativeApp) return () => {};
  try {
    const { Network } = await import("@capacitor/network");
    const status = await Network.getStatus();
    onChange(status.connected);
    const sub = await Network.addListener("networkStatusChange", (s) => onChange(s.connected));
    return () => sub.remove();
  } catch {
    // الإضافة مش متوفرة لأي سبب — منعتمد على navigator.onLine كبديل بسيط
    const handler = () => onChange(navigator.onLine);
    window.addEventListener("online", handler);
    window.addEventListener("offline", handler);
    handler();
    return () => {
      window.removeEventListener("online", handler);
      window.removeEventListener("offline", handler);
    };
  }
}

/* ----------------------------------------------------------
   تذكير السلة المتروكة — تلقائي بالكامل، بلا سيرفر ولا تتبّع.
   لما التطبيق يروح عالخلفية وفي قطع بالسلة، منجدول إشعار محلي
   بعد 3 ساعات ("لسا قطعك موجودة"). لو المستخدم رجع فتح التطبيق
   قبلها، أو فضّى السلة، منلغي الإشعار المجدول فوراً — هيك ما
   بيوصل إشعار لحدا خلص طلبو أو رجع لحاله.
   ---------------------------------------------------------- */
const CART_REMINDER_ID = 90001;
const CART_REMINDER_DELAY_MS = 3 * 60 * 60 * 1000; // 3 ساعات

export async function scheduleCartReminder(cartCount) {
  if (!isNativeApp || cartCount <= 0) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display === "prompt" || perm.display === "prompt-with-rationale") {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== "granted") return;

    await LocalNotifications.cancel({ notifications: [{ id: CART_REMINDER_ID }] });
    await LocalNotifications.schedule({
      notifications: [{
        id: CART_REMINDER_ID,
        title: "Still in your bag",
        body: cartCount === 1
          ? "The piece you picked is waiting. Sizes go quickly."
          : `Your ${cartCount} pieces are waiting. Sizes go quickly.`,
        schedule: { at: new Date(Date.now() + CART_REMINDER_DELAY_MS) },
      }],
    });
  } catch { /* تجاهل — الإشعار مش وظيفة أساسية */ }
}

export async function cancelCartReminder() {
  if (!isNativeApp) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.cancel({ notifications: [{ id: CART_REMINDER_ID }] });
  } catch { /* تجاهل */ }
}

/* ----------------------------------------------------------
   مراقبة حالة التطبيق (فاتح بالمقدمة / رايح عالخلفية) — نستخدمها
   لتشغيل/إلغاء تذكير السلة بالتوقيت الصح.
   ---------------------------------------------------------- */
export async function registerAppStateListener(onChange) {
  if (!isNativeApp) return () => {};
  try {
    const { App } = await import("@capacitor/app");
    const sub = await App.addListener("appStateChange", (state) => onChange(state.isActive));
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

/* ----------------------------------------------------------
   "نبّهني لما يرجع متوفر" — بيستخدم نفس توكن الإشعارات المخزّن
   محلياً من registerPushNotifications. لو المستخدم ما وافق على
   الإشعارات أصلاً، ما رح يكون في توكن — بنرجع false ونخلي
   الواجهة تعرض رسالة توضيحية بدل ما تفشل بصمت.
   ---------------------------------------------------------- */
export async function subscribeToRestock(apiBaseUrl, productId) {
  if (!isNativeApp) return false;
  try {
    const token = localStorage.getItem(PUSH_TOKEN_KEY);
    if (!token) return false;
    const res = await fetch(`${apiBaseUrl}/api/restock/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, token }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/* ----------------------------------------------------------
   "تحديث متوفر" — بيقارن رقم نسخة أندرويد المثبتة فعلياً (من
   Capacitor نفسه، مش رقم مكتوب يدوياً بالكود — هيك ما فيه خطر
   يصير الرقمين غير متزامنين) مع آخر رقم حطيته بـ/admin. لو
   المثبت أقدم، بترجع true فتظهر الواجهة بانر "نسخة جديدة متوفرة".
   ---------------------------------------------------------- */
export async function checkAppUpdate(apiBaseUrl) {
  if (!isNativeApp) return { available: false };
  try {
    const { App } = await import("@capacitor/app");
    const info = await App.getInfo();
    const installed = parseInt(info.build, 10) || 0;
    if (!installed) return { available: false };

    const res = await fetch(`${apiBaseUrl}/api/app-version`);
    const data = await res.json();
    const latest = parseInt(data.latest, 10) || 0;

    return { available: latest > installed, installed, latest };
  } catch {
    return { available: false };
  }
}

/* ----------------------------------------------------------
   The orders placed from this phone, kept on it (the last 20): the app has no account, so this is how a shopper
   gets back to an order's own page after leaving the thank-you screen (More → Your orders).
   ---------------------------------------------------------- */
const ORDERS_KEY = "kanaan-orders";
export function getMyOrders() {
  try {
    const list = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    return Array.isArray(list) ? list.filter((o) => o && o.n) : [];
  } catch { return []; }
}
export function rememberOrder(o) {
  if (!o || !o.orderNumber) return;
  try {
    const list = getMyOrders().filter((x) => x.n !== String(o.orderNumber));
    list.unshift({ n: String(o.orderNumber), t: o.track || "", total: Number(o.total) || 0, q: Number(o.pieces) || 0, at: Date.now(), area: o.area || "" });
    localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(0, 20)));
  } catch { /* ignore */ }
}

/* The searches typed on this phone (the last 6), offered again when the search opens. */
const SEARCHES_KEY = "kanaan-searches";
export function getSearches() {
  try { const l = JSON.parse(localStorage.getItem(SEARCHES_KEY) || "[]"); return Array.isArray(l) ? l.filter((x) => typeof x === "string") : []; } catch { return []; }
}
export function rememberSearch(q) {
  const v = String(q || "").trim().slice(0, 40);
  if (v.length < 2) return;
  try {
    const l = getSearches().filter((x) => x.toLowerCase() !== v.toLowerCase());
    l.unshift(v);
    localStorage.setItem(SEARCHES_KEY, JSON.stringify(l.slice(0, 6)));
  } catch { /* ignore */ }
}
export function clearSearches() { try { localStorage.removeItem(SEARCHES_KEY); } catch { /* ignore */ } }

/* The installed version's name ("1.3"), for the More page. */
export async function appVersionName() {
  if (!Capacitor.isNativePlatform()) return "";
  try { const { App } = await import("@capacitor/app"); const info = await App.getInfo(); return info.version || ""; } catch { return ""; }
}

/* ----------------------------------------------------------
   Notifications switched on from anywhere in the app (the welcome sheet's "Yes, tell me", More, "Notify me" on a
   sold-out piece): the app says once how a notification is opened and shown, then any screen can ask.
   ---------------------------------------------------------- */
let pushSetup = null;
export function setPushHandlers(apiBaseUrl, onTap, onForeground) { pushSetup = { apiBaseUrl, onTap, onForeground }; }
export async function enablePush(ask = true) {
  if (!pushSetup) return false;
  return registerPushNotifications(pushSetup.apiBaseUrl, pushSetup.onTap, pushSetup.onForeground, ask);
}
/* the phone's token arrives a moment after the permission: wait for it (a few seconds at most) */
export async function waitForPushToken(ms = 5000) {
  const t0 = Date.now();
  for (;;) {
    try { const t = localStorage.getItem(PUSH_TOKEN_KEY); if (t) return t; } catch { return ""; }
    if (Date.now() - t0 > ms) return "";
    await new Promise((r) => setTimeout(r, 250));
  }
}

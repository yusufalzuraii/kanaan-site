import { json, rateLimit, tooManyRequests } from "../../_shared/util.js";

/* POST /api/push/register
   ------------------------------------------------------------
   بينادى هالمسار من التطبيق (أندرويد/آيفون) بس، مرة عند أول فتح
   بعد ما المستخدم يوافق على الإشعارات، ومرة كل ما التطبيق يفتح
   من جديد (احتياطاً، بما إنو توكن الجهاز ممكن يتغيّر). عام —
   ما بيحتاج تسجيل دخول، لأنو أي زبون بيقدر يوافق على الإشعارات.
   ============================================================ */
// a phone's notification key as Google and Apple make them: letters, digits and a few signs
const TOKEN_RX = /^[A-Za-z0-9_:.\-+/=]{20,500}$/;

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: "Database not configured." }, 500);

  /* Public endpoint that writes to the database, so it needs a ceiling.
     The app re-registers on each launch, so this needs headroom — 15
     an hour is plenty for that while stopping token-table flooding. */
  const limit = await rateLimit(request, env, "push-register", 15, 60 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);

  let body = {};
  try { body = await request.json(); } catch { return json({ error: "bad json" }, 400); }

  const token = String(body.token || "").trim();
  const platform = ["android", "ios"].includes(body.platform) ? body.platform : "android";
  if (!TOKEN_RX.test(token)) return json({ error: "Missing or invalid token." }, 400);

  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO push_tokens (token, platform, created_at, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(token) DO UPDATE SET updated_at = excluded.updated_at, platform = excluded.platform`
  ).bind(token, platform, now, now).run();

  return json({ ok: true });
}

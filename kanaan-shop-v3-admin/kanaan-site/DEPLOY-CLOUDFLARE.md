# الموقع على Cloudflare — شو مربوط بشو

الموقع كله على Cloudflare:

1. **Pages** — بيستضيف الموقع (النشر بيصير لحاله عند كل تعديل على `main`).
2. **D1** — قاعدتين: `kanaan-db` (المنتجات والطلبات) و`kanaan-pos` (بيانات برنامج المحل).
3. **R2** — `kanaan-images` (صور المنتجات) و`kanaan-pos-backups` (نسخ احتياطية خاصة، ما بتنعرض).

الأسماء مكتوبة بملف `wrangler.jsonc` ولازم تضل مطابقة: `DB`، `POS_DB`، `BUCKET`، `POS_BACKUPS`.

## إدارة المحل

كل شي بينعمل من **برنامج المحل (Kanaan POS)**: المنتجات والصور، المخزون، الطلبات،
إعدادات الموقع، الإشعارات ورقم إصدار التطبيق. ما في لوحة تحكم على الموقع نفسه
ولا كلمة سر بتنكتب بالمتصفح.

كل جهاز من أجهزة المحل إله مفتاحه الخاص، بياخده مرة وحدة بكود ربط صالح لعشر دقايق.

## القيم السرية (Pages → Settings → Variables and Secrets)

| الاسم | لشو |
| --- | --- |
| `POS_SYNC_KEY` | مفتاح الإعداد لبرنامج المحل (32 حرف أو أكتر). بينحط مرة وحدة. |
| `FCM_SERVICE_ACCOUNT_JSON` | إشعارات تطبيق أندرويد. |
| `WHISH_CHANNEL` / `WHISH_SECRET` / `WHISH_WEBSITE_URL` | الدفع عبر Whish (التفاصيل بدليل Whish). |

كلها **Secret**. ما بتنكتب بالكود ولا بتنبعت بمحادثة.

## أول تركيب (مرة وحدة)

1. D1 → Create → `kanaan-db`، وبالـConsole شغّل محتوى `schema.sql`.
2. R2 → Create bucket → `kanaan-images`.
3. Workers & Pages → Create → Pages → Connect to Git، Build command: `npm run build`، Output: `dist`.
4. Settings → Bindings: اربط القواعد والمخازن بالأسماء فوق، وبعدها Retry deployment.
5. Custom domains → اربط `kanaanshop.com`.

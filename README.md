# VYRON STORE

واجهة متجر VYRON STORE مبنية باستخدام React وVite وSupabase.

## تشغيل المشروع

1. `npm install`
2. `npm run dev`

## ملاحظات تحديث الواجهة 04

- تمت إضافة صفحة مستقلة للسلة بدلاً من الاعتماد على نافذة السلة عند فتحها من شريط المتجر.
- يتم حفظ محتويات السلة محلياً في المتصفح لاستعادتها بعد تحديث الصفحة.
- بعد إضافة منتج إلى السلة ينتقل المستخدم إلى صفحة السلة.
- لم يتم تعديل قاعدة البيانات أو RPCs.
- ما زالت الأطقم والكوبونات والعروض والمرتجعات في امتدادات الإدارة مسودات محلية وليست متصلة بقاعدة البيانات.
- لم يتم اعتماد خصم الكوبون ضمن الطلب الحقيقي لأن RPC الحالي لإنشاء الطلب لا يستقبل كوبوناً أو مبلغ خصم؛ تطبيقه في الواجهة وحدها سيؤدي إلى اختلاف الإجمالي عن المبلغ المحفوظ في قاعدة البيانات.


## ملاحظات تحديث الواجهة 05

- تمت إضافة أدوات إدارة للمسودات المحلية: حذف الأطقم والكوبونات والعروض وتقييمات الموردين وسجلات المرتجعات.
- يمكن تفعيل/تعطيل الكوبون والعرض من لوحة الإدارة المحلية.
- يمكن تغيير حالة سجل المرتجع إلى قبول مبدئي أو مرفوض في المسودة المحلية؛ لا ينفذ ذلك استرداداً مالياً أو حركة مخزون.
- تحسين عرض أدوات التحكم على الشاشات الصغيرة.
- لم يتم تعديل قاعدة البيانات أو تنفيذ أي اتصال جديد بها.
- لا تزال هذه الأدوات محلية في المتصفح حتى استكمال الجداول وواجهات RPC وربطها.


## UI Update 07
- Added a detailed editable size-guide administration screen for men's clothing, shoes, and bags.
- Added a local stock-alert threshold and supplier replenishment watchlist screen.
- Added local store operating-hours, weekly-holiday, order-acceptance, and closed-message settings.
- Added navigation entries for these screens.
- These settings are local UI drafts only and are not connected to Supabase yet.
- Size ranges are editable starter guidance, not verified manufacturer sizing. Confirm actual measurements per supplier/product before publishing.


## Update 07
- Added an owner-only finance workspace with local draft ledgers for cash movements, capital contributions, expenses, profit distribution proposals, partner-share previews, and local audit events.
- All finance amounts are displayed in Syrian pounds (SYP). Partner distribution preview uses the agreed equal 25% shares.
- Finance draft data stays in this browser's localStorage and is explicitly not connected to Supabase or treated as real balances.
- No database schema, policy, function, or data was changed.


## Update 08
- Reworked order preparation into a per-order local workflow board: manual order cards, configurable stages, stage progression, and timestamped stage history.
- This is a local UI preview only; it does not read or update real orders in Supabase.
- No database changes were made.

## Update 09
- Expanded returns/exchanges with product identification, processing type, replacement item, quantity, proposed refund, internal notes, review counters, status history, and a printable internal review slip.
- Expanded supplier scorecards to four criteria with per-supplier averages and multiple review history.
- Replaced dashboard placeholders with local preview indicators for preparation cards, returns, and supplier reviews.
- All additions remain local drafts; no real refund, stock movement, order mutation, or database write occurs.

## Update 10 — grouped operations package
- Added a local inventory movement ledger with inbound/outbound/adjustment records and derived preview balances.
- Added supplier purchase entry with SYP accounting base; USD entries retain original USD amount and exchange-rate snapshot alongside converted SYP amount and extra costs.
- Added printable local order invoice/receipt drafts with customer details, item description, discount, delivery, and SYP total.
- Expanded reports to summarize locally entered invoices, purchases, expenses, returns, inventory movements, and supplier reviews by selected period.
- Added owner navigation entries for invoices, purchases, and inventory.
- These are local previews only. No Supabase writes, stock mutations, real payment/refund, or tax invoice claims were introduced.

## Update 11 — storefront completion pass

- Search now matches both product names and product descriptions (still limited to fields actually available from the current products query; no brand field was added).
- Active seasonal campaigns created in the owner UI are surfaced on the storefront home page when the same browser has the locally saved campaign drafts. Start/end dates and the active toggle are respected.
- Existing product discounts, category navigation, product options, cart, checkout RPC, and WhatsApp order handoff are preserved.

### Important integration boundary

This update does not modify Supabase or claim local drafts are shared with customers on other devices. Campaign drafts, like the other `AdminExtensions` draft features, remain browser-local until a server-backed campaign table and policies are approved and implemented. Coupons and outfit bundles are still administrative drafts and are not applied to live order totals / live product records in this update; doing so safely requires server-side validation and order-pricing support. Customer cart-reminder consent is not used to send messages.

### Validation

- JSX transpilation syntax check: `src/App.jsx`, `src/AdminExtensions.jsx`, and `src/main.jsx` passed.
- Full Vite production build was not run because dependencies are not installed in this environment.
- No database schema, SQL function, RLS policy, or Supabase record was changed.


## Update 12 additions
- Outfit administration now selects existing products from the loaded product list and stores their product IDs in the local draft.
- The storefront displays locally saved outfits and can add all linked products to the cart using each product's current catalog price.
- Outfit drafts remain browser-local; no Supabase schema or RPC changes were made.
- Bundle-level promotional pricing, coupon redemption, consent-based automated abandoned-cart reminders, and store-hours enforcement are not represented as live server features. They require secure server-side validation/persistence before real customer orders can rely on them.


## Update 13 — financial and partner account integration

- Replaced the local finance draft screen with owner-only Supabase reads and RPC-backed workflows for capital rounds, partner contributions, general expenses, profit distributions, and distribution payments.
- The finance UI displays SYP amounts and uses the existing database function signatures. `create_general_expense` has a legacy parameter named `p_amount_usd`, but the inspected function stores that value in `amount_syp`; the UI therefore labels and sends SYP only.
- Added a server-side Cloudflare endpoint at `/api/manage-partner` for owner-authorized partner account creation and activation changes. The endpoint validates the caller's Supabase session and active owner profile before using the Supabase Admin API.
- The browser never receives or embeds the Supabase service-role key.

### Required Cloudflare secrets

Configure these as server-side Cloudflare environment variables/secrets (never as `VITE_` variables):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

The `profiles.role` column must retain its existing database default of `partner` for newly inserted profiles. The endpoint checks for a profile created by an existing auth trigger before inserting a missing profile. Test account creation on a staging project first.

### Validation boundary

- No SQL, schema, RLS policy, or existing database function was changed.
- No live Supabase transaction was executed from this build.
- A full Vite production build still requires installing the project's dependencies and was not available in the editing environment.
- Finance records are now loaded from Supabase. The other AdminExtensions features remain local drafts unless their section explicitly states otherwise.

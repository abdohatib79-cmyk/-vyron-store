const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});

export async function onRequestPost({ request, env }) {
  try {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return json(500, { success: false, message: "إعدادات الخادم غير مكتملة." });
    }
    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return json(401, { success: false, message: "يلزم تسجيل الدخول." });

    const api = env.SUPABASE_URL.replace(/\/$/, "");
    const serviceHeaders = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    };

    const userResponse = await fetch(`${api}/auth/v1/user`, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` },
    });
    if (!userResponse.ok) return json(401, { success: false, message: "جلسة الدخول غير صالحة." });
    const user = await userResponse.json();

    const ownerResponse = await fetch(
      `${api}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=id,role,active`,
      { headers: serviceHeaders }
    );
    if (!ownerResponse.ok) return json(502, { success: false, message: "تعذر التحقق من صلاحية المدير." });
    const ownerRows = await ownerResponse.json();
    if (!ownerRows[0] || ownerRows[0].role !== "owner" || ownerRows[0].active !== true) {
      return json(403, { success: false, message: "هذه العملية للمدير النشط فقط." });
    }

    const body = await request.json();
    if (body.action === "set_active") {
      if (typeof body.partner_id !== "string" || typeof body.active !== "boolean") {
        return json(400, { success: false, message: "بيانات الحساب غير صحيحة." });
      }
      const result = await fetch(
        `${api}/rest/v1/profiles?id=eq.${encodeURIComponent(body.partner_id)}&role=eq.partner`,
        { method: "PATCH", headers: { ...serviceHeaders, Prefer: "return=representation" }, body: JSON.stringify({ active: body.active }) }
      );
      const rows = await result.json().catch(() => []);
      if (!result.ok || !rows.length) return json(400, { success: false, message: "تعذر تحديث حساب الشريك." });
      return json(200, { success: true, message: body.active ? "تم تفعيل حساب الشريك." : "تم تعطيل حساب الشريك." });
    }

    if (body.action !== "create") return json(400, { success: false, message: "نوع العملية غير معروف." });
    const fullName = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!fullName || fullName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
      return json(400, { success: false, message: "تحقق من الاسم والبريد وكلمة المرور (8 أحرف على الأقل)." });
    }

    const createResponse = await fetch(`${api}/auth/v1/admin/users`, {
      method: "POST",
      headers: serviceHeaders,
      body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: fullName } }),
    });
    const created = await createResponse.json().catch(() => ({}));
    if (!createResponse.ok) {
      const message = createResponse.status === 422 ? "البريد الإلكتروني مستخدم أو بيانات الحساب غير مقبولة." : "تعذر إنشاء حساب الدخول.";
      return json(createResponse.status === 422 ? 409 : 502, { success: false, message });
    }

    const profileLookup = await fetch(
      `${api}/rest/v1/profiles?id=eq.${encodeURIComponent(created.id)}&select=id`,
      { headers: serviceHeaders }
    );
    if (!profileLookup.ok) return json(502, { success: false, message: "تم إنشاء حساب الدخول، لكن تعذر التحقق من ملف الشريك. راجع profiles قبل إعادة المحاولة." });
    const profileRows = await profileLookup.json();
    const profileResponse = profileRows.length
      ? await fetch(`${api}/rest/v1/profiles?id=eq.${encodeURIComponent(created.id)}`, {
          method: "PATCH", headers: { ...serviceHeaders, Prefer: "return=representation" },
          body: JSON.stringify({ full_name: fullName }),
        })
      : await fetch(`${api}/rest/v1/profiles`, {
          method: "POST", headers: { ...serviceHeaders, Prefer: "return=representation" },
          body: JSON.stringify({ id: created.id, full_name: fullName, active: true }),
        });
    if (!profileResponse.ok) {
      return json(502, { success: false, message: "تم إنشاء حساب الدخول، لكن تعذر تجهيز ملف الشريك. لا تعِد إنشاء الحساب؛ افحص profiles أولاً." });
    }
    return json(200, { success: true, message: "تم إنشاء حساب الشريك وتفعيله." });
  } catch (error) {
    return json(400, { success: false, message: "تعذرت معالجة الطلب." });
  }
}

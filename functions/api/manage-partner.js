
const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  },
});

const logFailure = (stage, response, code = null) => {
  console.error("VYRON_PARTNER_API", JSON.stringify({
    stage,
    status: response?.status ?? null,
    code: typeof code === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(code)
      ? code
      : null,
  }));
};

const getErrorCode = async (response) => {
  try {
    const data = await response.clone().json();
    return data?.code ?? data?.error_code ?? null;
  } catch {
    return null;
  }
};

export async function onRequestPost({ request, env }) {
  let stage = "start";

  try {
    stage = "environment";

    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      logFailure(stage);
      return json(500, {
        success: false,
        message: "إعدادات الخادم غير مكتملة.",
      });
    }

    const authorization = request.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token) {
      return json(401, {
        success: false,
        message: "يلزم تسجيل الدخول.",
      });
    }

    const api = env.SUPABASE_URL.replace(/\/$/, "");

    const serviceHeaders = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    };

    stage = "auth_verification";

    const userResponse = await fetch(`${api}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!userResponse.ok) {
      logFailure(stage, userResponse, await getErrorCode(userResponse));
      return json(401, {
        success: false,
        message: "جلسة الدخول غير صالحة.",
      });
    }

    const user = await userResponse.json();

    if (!user?.id) {
      logFailure(stage);
      return json(401, {
        success: false,
        message: "تعذر تحديد المستخدم.",
      });
    }

    stage = "owner_profile_lookup";

    const ownerResponse = await fetch(
      `${api}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=id,role,active`,
      { headers: serviceHeaders }
    );

    if (!ownerResponse.ok) {
      logFailure(stage, ownerResponse, await getErrorCode(ownerResponse));
      return json(502, {
        success: false,
        message: "تعذر التحقق من صلاحية المدير.",
      });
    }

    const ownerRows = await ownerResponse.json();

    if (
      !ownerRows[0] ||
      ownerRows[0].role !== "owner" ||
      ownerRows[0].active !== true
    ) {
      return json(403, {
        success: false,
        message: "هذه العملية للمدير النشط فقط.",
      });
    }

    stage = "request_body";

    let body;
    try {
      body = await request.json();
    } catch {
      return json(400, {
        success: false,
        message: "بيانات الطلب غير صحيحة.",
      });
    }

    if (body.action === "set_active") {
      stage = "partner_update";

      if (
        typeof body.partner_id !== "string" ||
        typeof body.active !== "boolean"
      ) {
        return json(400, {
          success: false,
          message: "بيانات الحساب غير صحيحة.",
        });
      }

      const result = await fetch(
        `${api}/rest/v1/profiles?id=eq.${encodeURIComponent(body.partner_id)}&role=eq.partner`,
        {
          method: "PATCH",
          headers: {
            ...serviceHeaders,
            Prefer: "return=representation",
          },
          body: JSON.stringify({ active: body.active }),
        }
      );

      const rows = await result.json().catch(() => []);

      if (!result.ok || !rows.length) {
        logFailure(stage, result, await getErrorCode(result));
        return json(400, {
          success: false,
          message: "تعذر تحديث حساب الشريك.",
        });
      }

      return json(200, {
        success: true,
        message: body.active
          ? "تم تفعيل حساب الشريك."
          : "تم تعطيل حساب الشريك.",
      });
    }

    if (body.action !== "create") {
      return json(400, {
        success: false,
        message: "نوع العملية غير معروف.",
      });
    }

    const fullName = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (
      !fullName ||
      fullName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 8 ||
      password.length > 128
    ) {
      return json(400, {
        success: false,
        message: "تحقق من الاسم والبريد وكلمة المرور (8 أحرف على الأقل).",
      });
    }

    stage = "auth_user_creation";

    const createResponse = await fetch(`${api}/auth/v1/admin/users`, {
      method: "POST",
      headers: serviceHeaders,
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      }),
    });

    const created = await createResponse.json().catch(() => ({}));

    if (!createResponse.ok) {
      logFailure(
        stage,
        createResponse,
        await getErrorCode(createResponse)
      );

      const message = createResponse.status === 422
        ? "البريد الإلكتروني مستخدم أو بيانات الحساب غير مقبولة."
        : "تعذر إنشاء حساب الدخول.";

      return json(
        createResponse.status === 422 ? 409 : 502,
        { success: false, message }
      );
    }

    if (!created?.id) {
      logFailure(stage, createResponse);
      return json(502, {
        success: false,
        message: "لم يتم تأكيد إنشاء حساب الدخول. راجع الحساب قبل إعادة المحاولة.",
      });
    }

    stage = "new_profile_lookup";

    const profileLookup = await fetch(
      `${api}/rest/v1/profiles?id=eq.${encodeURIComponent(created.id)}&select=id`,
      { headers: serviceHeaders }
    );

    if (!profileLookup.ok) {
      logFailure(
        stage,
        profileLookup,
        await getErrorCode(profileLookup)
      );

      return json(502, {
        success: false,
        message: "تم إنشاء حساب الدخول، لكن تعذر التحقق من ملف الشريك. راجع profiles قبل إعادة المحاولة.",
      });
    }

    const profileRows = await profileLookup.json();

    stage = "partner_profile_save";

    const profileResponse = profileRows.length
      ? await fetch(
          `${api}/rest/v1/profiles?id=eq.${encodeURIComponent(created.id)}`,
          {
            method: "PATCH",
            headers: {
              ...serviceHeaders,
              Prefer: "return=representation",
            },
            body: JSON.stringify({ full_name: fullName }),
          }
        )
      : await fetch(`${api}/rest/v1/profiles`, {
          method: "POST",
          headers: {
            ...serviceHeaders,
            Prefer: "return=representation",
          },
          body: JSON.stringify({
            id: created.id,
            full_name: fullName,
            active: true,
          }),
        });

    if (!profileResponse.ok) {
      logFailure(
        stage,
        profileResponse,
        await getErrorCode(profileResponse)
      );

      return json(502, {
        success: false,
        message: "تم إنشاء حساب الدخول، لكن تعذر تجهيز ملف الشريك. لا تعِد إنشاء الحساب؛ افحص profiles أولاً.",
      });
    }

    return json(200, {
      success: true,
      message: "تم إنشاء حساب الشريك وتفعيله.",
    });
  } catch (error) {
    console.error("VYRON_PARTNER_API", JSON.stringify({
      stage,
      error: error?.name || "UnknownError",
    }));

    return json(500, {
      success: false,
      message: "حدث خطأ أثناء معالجة الطلب.",
    });
  }
}

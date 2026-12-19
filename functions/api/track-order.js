
const attempts = new Map();

export async function onRequestPost({ request, env }) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };

  const response = (status, body) =>
    new Response(JSON.stringify(body), { status, headers });

  try {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now();
    const record = attempts.get(ip);

    if (record && now - record.start < 60000 && record.count >= 5) {
      return response(429, {
        success: false,
        message: "محاولات كثيرة، حاول بعد دقيقة",
      });
    }

    if (!record || now - record.start >= 60000) {
      attempts.set(ip, { start: now, count: 1 });
    } else {
      record.count++;
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error("Supabase environment variables are missing");
      return response(500, { success: false });
    }

    const body = await request.json();
    const orderNumber = Number(body.order_number);
    const phone = String(body.phone || "").trim();

    if (
      !Number.isSafeInteger(orderNumber) ||
      orderNumber <= 0 ||
      phone.length < 1 ||
      phone.length > 30
    ) {
      return response(400, {
        success: false,
        message: "بيانات الطلب غير صحيحة",
      });
    }

    const result = await fetch(
      `${env.SUPABASE_URL}/rest/v1/rpc/track_order_secure`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
        body: JSON.stringify({
          p_order_number: orderNumber,
          p_phone: phone,
        }),
      }
    );

    if (!result.ok) {
      const errorText = await result.text();

      console.error("Supabase RPC error:", {
        status: result.status,
        details: errorText.slice(0, 1000),
      });

      return response(502, {
        success: false,
        message: "تعذر التحقق من الطلب حالياً",
      });
    }

    const data = await result.json();
    const order = Array.isArray(data) ? data[0] : null;

    if (!order) {
      return response(404, {
        success: false,
        message: "لم يتم العثور على طلب مطابق",
      });
    }

    return response(200, { success: true, order });

  } catch (error) {
    console.error("Track order function error:", error.message);

    return response(400, {
      success: false,
      message: "تعذر معالجة الطلب",
    });
  }
}

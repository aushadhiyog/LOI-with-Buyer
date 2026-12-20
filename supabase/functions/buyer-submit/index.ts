import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const validText = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const validList = (value: unknown) => Array.isArray(value) && value.length > 0 && value.length <= 10 && value.every((item) => typeof item === "string");
const validBuyerPayload = (p: Record<string, unknown>) =>
  validText(p.recordDate, 20) && validText(p.buyerName, 140) && validText(p.location, 100) &&
  validText(p.contactPerson, 100) && validText(p.phone, 30) && validList(p.channel) && validList(p.category) &&
  Array.isArray(p.products) && p.products.length > 0 && p.products.length <= 6 && p.products.every((x) =>
    x && typeof x === "object" && validText((x as Record<string, unknown>).name, 120) &&
    validText((x as Record<string, unknown>).form, 40) && validText((x as Record<string, unknown>).estimatedQuantity, 80) &&
    validText((x as Record<string, unknown>).purchaseFrequency, 40)) &&
  validList(p.response) && validText(p.status, 40) && validList(p.nextAction) &&
  validText(p.nextContactDate, 20) && validText(p.responsibleRep, 100) && p.acknowledged === true &&
  validText(p.companyRep, 120) && validText(p.companySignature, 120) && validText(p.buyerRep, 120) && validText(p.buyerSignature, 120);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!supabaseUrl || !serviceKey) return json({ error: "Server is not configured" }, 500);

  try {
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 12_000_000) return json({ error: "Request is too large" }, 413);
    const body = await req.json();
    if (!body || typeof body !== "object" || body.website) return json({ error: "Invalid request" }, 400);

    const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" };
    if (body.action === "register") {
      if (typeof body.requestKey !== "string" || !/^[0-9a-f-]{36}$/i.test(body.requestKey) ||
          !body.payload || typeof body.payload !== "object" || Array.isArray(body.payload) || JSON.stringify(body.payload).length > 100_000 ||
          !validBuyerPayload(body.payload as Record<string, unknown>)) {
        return json({ error: "Please complete all required buyer fields" }, 400);
      }
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/register_buyer_intake`, {
        method: "POST", headers, body: JSON.stringify({ p_request_key: body.requestKey, p_payload: body.payload }),
      });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result) || !result[0]) {
        console.error("Registration RPC failed", response.status, result);
        return json({ error: "Could not register buyer" }, 500);
      }
      return json({ registered: true, ...result[0] });
    }

    if (body.action === "send_pdf") {
      if (!botToken || !chatId) return json({ error: "Telegram delivery is not configured yet", registered: true, recordNumber: body.recordNumber }, 503);
      if (typeof body.requestKey !== "string" || !/^[0-9a-f-]{36}$/i.test(body.requestKey) ||
          typeof body.pdfBase64 !== "string" || body.pdfBase64.length > 10_000_000) {
        return json({ error: "Invalid PDF request" }, 400);
      }
      const check = await fetch(`${supabaseUrl}/rest/v1/buyer_intakes?request_key=eq.${encodeURIComponent(body.requestKey)}&select=record_number&limit=1`, { headers });
      const rows = await check.json();
      if (!check.ok || !Array.isArray(rows) || !rows[0]) return json({ error: "Registration not found" }, 404);
      const recordNumber = rows[0].record_number as string;
      if (typeof body.recordNumber !== "string" || body.recordNumber !== recordNumber) return json({ error: "Record number mismatch" }, 400);

      const raw = atob(body.pdfBase64);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      if (bytes.length < 100 || bytes.length > 7_000_000 || String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") {
        return json({ error: "Invalid PDF file" }, 400);
      }
      const form = new FormData();
      form.append("chat_id", chatId);
      form.append("caption", `नया खरीदार अभिलेख: ${recordNumber}`);
      form.append("document", new Blob([bytes], { type: "application/pdf" }), `${recordNumber.replaceAll("/", "-")}.pdf`);
      const telegram = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, { method: "POST", body: form });
      const telegramResult = await telegram.json();
      if (!telegram.ok || !telegramResult.ok) {
        console.error("Telegram delivery failed", telegram.status, telegramResult?.description);
        return json({ error: "Registration saved, but Telegram could not deliver the PDF", registered: true, recordNumber }, 502);
      }
      return json({ sent: true, recordNumber });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("Buyer submission error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Unexpected server error" }, 500);
  }
});

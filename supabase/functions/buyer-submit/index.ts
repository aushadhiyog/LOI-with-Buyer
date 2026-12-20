import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const validText = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const validList = (value: unknown) => Array.isArray(value) && value.length > 0 && value.length <= 10 && value.every((item) => typeof item === "string");
const validPhone = (value: unknown) => typeof value === "string" && /^[0-9]{10}$/.test(value);
const validEmail = (value: unknown) => value === undefined || value === "" ||
  (typeof value === "string" && value.length <= 160 && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(value));
const validBuyerPayload = (p: Record<string, unknown>) =>
  validText(p.recordDate, 20) && validText(p.buyerName, 140) && validText(p.location, 100) &&
  validText(p.contactPerson, 100) && validPhone(p.phone) && validEmail(p.email) && validList(p.channel) && validList(p.category) &&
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
    const clientIp = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 128);
    const hmacKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(serviceKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const hmac = new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, new TextEncoder().encode(clientIp)));
    const bucketKey = Array.from(hmac, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const rateResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_buyer_submission_rate_limit`, {
      method: "POST", headers,
      body: JSON.stringify({ p_bucket_key: bucketKey, p_limit: 10, p_window_seconds: 600 }),
      signal: AbortSignal.timeout(10_000),
    });
    const rateRows = await rateResponse.json().catch(() => null);
    if (!rateResponse.ok || !Array.isArray(rateRows) || !rateRows[0]) {
      console.error("Buyer rate-limit check failed", rateResponse.status);
      return json({ error: "Submission service is temporarily unavailable. Please retry shortly." }, 503);
    }
    if (!rateRows[0].allowed) {
      return new Response(JSON.stringify({ error: "Too many attempts. Please wait before submitting again." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store", "Retry-After": String(rateRows[0].retry_after_seconds || 600) },
      });
    }

    if (body.action === "register") {
      if (typeof body.requestKey !== "string" || !/^[0-9a-f-]{36}$/i.test(body.requestKey) ||
          !body.payload || typeof body.payload !== "object" || Array.isArray(body.payload) || JSON.stringify(body.payload).length > 100_000 ||
          !validBuyerPayload(body.payload as Record<string, unknown>)) {
        return json({ error: "Please complete all required buyer fields" }, 400);
      }
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/register_buyer_intake`, {
        method: "POST", headers, body: JSON.stringify({ p_request_key: body.requestKey, p_payload: body.payload }),
        signal: AbortSignal.timeout(15_000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(result) || !result[0]) {
        const rpcError = result && typeof result === "object" && !Array.isArray(result)
          ? result as Record<string, unknown> : null;
        const databaseCode = typeof rpcError?.code === "string" ? rpcError.code : "unknown";
        console.error("Registration RPC failed", { status: response.status, code: databaseCode });
        const message = response.status === 404 || databaseCode === "PGRST202"
          ? "Buyer registration database is not set up. Apply the latest Supabase SQL migrations, then retry."
          : response.status === 401 || response.status === 403
            ? "Buyer registration service could not access the database. Check the Supabase service-role configuration."
            : "Could not register buyer. Check the latest Supabase migrations and buyer-submit function logs.";
        return json({ error: message }, 500);
      }
      return json({ registered: true, ...result[0] });
    }

    if (body.action === "send_pdf") {
      if (typeof body.requestKey !== "string" || !/^[0-9a-f-]{36}$/i.test(body.requestKey) ||
          typeof body.pdfBase64 !== "string" || body.pdfBase64.length > 10_000_000) {
        return json({ error: "Invalid PDF request" }, 400);
      }
      const check = await fetch(`${supabaseUrl}/rest/v1/buyer_intakes?request_key=eq.${encodeURIComponent(body.requestKey)}&select=record_number,payload&limit=1`, {
        headers, signal: AbortSignal.timeout(15_000),
      });
      const rows = await check.json().catch(() => null);
      if (!check.ok || !Array.isArray(rows) || !rows[0]) return json({ error: "Registration not found" }, 404);
      const recordNumber = rows[0].record_number as string;
      const savedPayload = rows[0].payload && typeof rows[0].payload === "object"
        ? rows[0].payload as Record<string, unknown> : {};
      const contactPerson = typeof savedPayload.contactPerson === "string" ? savedPayload.contactPerson : "Buyer";
      const fileBase = `${recordNumber} - ${contactPerson}`.replaceAll("/", "-").replaceAll("\\", "-")
        .replace(/[<>:"|?*\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 180);
      if (typeof body.recordNumber !== "string" || body.recordNumber !== recordNumber) return json({ error: "Record number mismatch" }, 400);

      let raw: string;
      try { raw = atob(body.pdfBase64); }
      catch { return json({ error: "Invalid PDF encoding", registered: true, recordNumber }, 400); }
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      if (bytes.length < 100 || bytes.length > 7_000_000 || String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") {
        return json({ error: "Invalid PDF file", registered: true, recordNumber }, 400);
      }
      if (!botToken || !chatId) {
        return json({ error: "Telegram delivery is not configured yet", registered: true, recordNumber }, 503);
      }

      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const pdfSha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
      const claimResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/claim_buyer_telegram_delivery`, {
        method: "POST", headers,
        body: JSON.stringify({ p_request_key: body.requestKey, p_pdf_sha256: pdfSha256 }),
        signal: AbortSignal.timeout(15_000),
      });
      const claimRows = await claimResponse.json().catch(() => null);
      if (!claimResponse.ok || !Array.isArray(claimRows) || !claimRows[0]) {
        console.error("Telegram delivery claim failed", claimResponse.status);
        return json({ error: "Could not verify Telegram delivery state. Please retry shortly.", registered: true, recordNumber }, 500);
      }
      const claim = claimRows[0] as { claimed: boolean; delivery_status: string; telegram_message_id: number | null };
      if (!claim.claimed) {
        if (claim.delivery_status === "sent") return json({ sent: true, duplicate: true, recordNumber });
        if (claim.delivery_status === "unknown") {
          return json({ error: "Telegram delivery status is uncertain. Check the group before asking the administrator to retry; automatic resend is blocked to prevent duplicates.", registered: true, recordNumber, deliveryUnknown: true }, 409);
        }
        return json({ error: "This PDF is already being sent. Wait briefly and check Telegram before retrying.", registered: true, recordNumber, deliveryInProgress: true }, 409);
      }

      const finishDelivery = async (status: "sent" | "failed" | "unknown", messageId: number | null = null) => {
        const response = await fetch(`${supabaseUrl}/rest/v1/rpc/finish_buyer_telegram_delivery`, {
          method: "POST", headers,
          body: JSON.stringify({ p_request_key: body.requestKey, p_pdf_sha256: pdfSha256, p_status: status, p_telegram_message_id: messageId }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error("Could not save Telegram delivery status");
      };

      const form = new FormData();
      form.append("chat_id", chatId);
      form.append("caption", `नया खरीदार अभिलेख: ${recordNumber}`);
      form.append("document", new Blob([bytes], { type: "application/pdf" }), `${fileBase || "Buyer-record"}.pdf`);

      let telegram: Response;
      let telegramResult: Record<string, unknown>;
      try {
        telegram = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
          method: "POST", body: form, signal: AbortSignal.timeout(20_000),
        });
        const parsed = await telegram.json().catch(() => null);
        telegramResult = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
      } catch {
        try { await finishDelivery("unknown"); }
        catch { console.error("Could not save uncertain Telegram delivery state"); }
        return json({ error: "Telegram response was lost or timed out. Delivery may have occurred; check the group before retrying. Automatic resend is blocked to prevent duplicates.", registered: true, recordNumber, deliveryUnknown: true }, 504);
      }

      if (!telegram.ok || telegramResult.ok !== true) {
        try { await finishDelivery("failed"); }
        catch { console.error("Could not save failed Telegram delivery state"); }
        const code = Number(telegramResult.error_code || telegram.status);
        const message = code === 401 ? "Telegram rejected the bot token. Check TELEGRAM_BOT_TOKEN."
          : code === 403 ? "The bot cannot post to this group. Add it and allow it to send documents."
          : code === 400 ? "Telegram rejected the chat ID or PDF. Check TELEGRAM_CHAT_ID and the attachment."
          : "Registration was saved, but Telegram rejected the PDF. Please retry after checking the bot and group settings.";
        console.error("Telegram delivery failed", telegram.status);
        return json({ error: message, registered: true, recordNumber }, 502);
      }

      const message = telegramResult.result as Record<string, unknown> | undefined;
      const messageId = typeof message?.message_id === "number" ? message.message_id : null;
      try { await finishDelivery("sent", messageId); }
      catch {
        // Telegram confirmed receipt. Keep the sending claim so a browser retry cannot resend it.
        console.error("Telegram accepted PDF; delivery marker could not be updated");
      }
      return json({ sent: true, recordNumber, telegramMessageId: messageId });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("Buyer submission error", error instanceof Error ? error.message : "unknown");
    return json({ error: "Unexpected server error" }, 500);
  }
});

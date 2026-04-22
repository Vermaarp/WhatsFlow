import { getConfig, getFlows, setFlows, appendLog } from "../../lib/storage";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const cfg = await getConfig();
  const expectedSecret = cfg.webhook_secret || process.env.WEBHOOK_SECRET;
  const token = cfg.access_token || process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = cfg.phone_number_id || process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (expectedSecret && req.headers["x-webhook-secret"] !== expectedSecret) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!token || !phoneNumberId) {
    return res.status(500).json({ error: "WhatsApp credentials not configured. Visit /settings." });
  }

  const { phone, order_name, template, language } = req.body || {};
  if (!phone) return res.status(400).json({ error: "phone is required" });
  if (!template) return res.status(400).json({ error: "template is required" });

  const normalizedPhone = String(phone).replace(/\D/g, "");

  // check flow exists + status
  const flows = await getFlows();
  const flow = flows.find((f) => f.template === template);
  if (flow && flow.status === "paused") {
    await appendLog({ phone: normalizedPhone, template, order_name, ok: false, error: "Flow paused" });
    return res.status(200).json({ skipped: true, reason: "Flow is paused" });
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: normalizedPhone,
          type: "template",
          template: { name: template, language: { code: language || "en" } },
        }),
      }
    );
    const data = await response.json();

    if (!response.ok) {
      await appendLog({
        phone: normalizedPhone,
        template,
        order_name,
        ok: false,
        error: data?.error?.message || `HTTP ${response.status}`,
      });
      return res.status(502).json({ error: "WhatsApp send failed", details: data });
    }

    if (flow) {
      flow.sent = (flow.sent || 0) + 1;
      await setFlows(flows);
    }
    await appendLog({
      phone: normalizedPhone,
      template,
      order_name,
      ok: true,
      message_id: data.messages?.[0]?.id,
    });
    return res.status(200).json({ success: true, message_id: data.messages?.[0]?.id });
  } catch (err) {
    await appendLog({ phone: normalizedPhone, template, order_name, ok: false, error: String(err) });
    return res.status(500).json({ error: "Internal server error" });
  }
}

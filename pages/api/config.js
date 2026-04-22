import { requireAuth } from "../../lib/auth";
import { getConfig, setConfig, hasRemoteStorage } from "../../lib/storage";

function mask(s) {
  if (!s) return "";
  if (s.length < 10) return "••••";
  return s.slice(0, 4) + "••••" + s.slice(-4);
}

export default async function handler(req, res) {
  if (!requireAuth(req, res)) return;

  if (req.method === "GET") {
    const cfg = await getConfig();
    return res.json({
      phone_number_id: cfg.phone_number_id || "",
      access_token_masked: mask(cfg.access_token),
      has_access_token: Boolean(cfg.access_token),
      webhook_secret_masked: mask(cfg.webhook_secret),
      has_webhook_secret: Boolean(cfg.webhook_secret),
      brand_name: cfg.brand_name || "",
      storage: hasRemoteStorage ? "upstash" : "in-memory",
    });
  }

  if (req.method === "POST") {
    const current = await getConfig();
    const { phone_number_id, access_token, webhook_secret, brand_name } = req.body || {};
    const next = {
      phone_number_id: phone_number_id ?? current.phone_number_id ?? "",
      // only replace secrets if non-empty value was sent
      access_token: access_token ? access_token : current.access_token || "",
      webhook_secret: webhook_secret ? webhook_secret : current.webhook_secret || "",
      brand_name: brand_name ?? current.brand_name ?? "",
    };
    await setConfig(next);
    return res.json({ ok: true });
  }

  res.status(405).end();
}

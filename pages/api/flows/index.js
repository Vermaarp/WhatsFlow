import { requireAuth } from "../../../lib/auth";
import { getFlows, setFlows } from "../../../lib/storage";

function slug(s) {
  return String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export default async function handler(req, res) {
  if (!requireAuth(req, res)) return;

  if (req.method === "GET") {
    return res.json({ flows: await getFlows() });
  }

  if (req.method === "POST") {
    const { label, trigger, delay, template, message } = req.body || {};
    if (!label || !template) return res.status(400).json({ error: "label and template are required" });
    const flows = await getFlows();
    const id = slug(label) || `flow_${Date.now()}`;
    if (flows.some((f) => f.id === id)) return res.status(409).json({ error: "Flow with this name already exists" });
    const flow = {
      id,
      label,
      trigger: trigger || "Order Confirmed",
      delay: delay || "4 days",
      template,
      message: message || "",
      status: "active",
      sent: 0,
      created_at: Date.now(),
    };
    flows.push(flow);
    await setFlows(flows);
    return res.json({ flow });
  }

  res.status(405).end();
}

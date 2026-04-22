import { requireAuth } from "../../../lib/auth";
import { getFlows, setFlows } from "../../../lib/storage";

export default async function handler(req, res) {
  if (!requireAuth(req, res)) return;
  const { id } = req.query;
  const flows = await getFlows();
  const idx = flows.findIndex((f) => f.id === id);
  if (idx < 0) return res.status(404).json({ error: "Not found" });

  if (req.method === "PATCH" || req.method === "PUT") {
    const { label, trigger, delay, template, message, status } = req.body || {};
    flows[idx] = {
      ...flows[idx],
      ...(label !== undefined && { label }),
      ...(trigger !== undefined && { trigger }),
      ...(delay !== undefined && { delay }),
      ...(template !== undefined && { template }),
      ...(message !== undefined && { message }),
      ...(status !== undefined && { status }),
    };
    await setFlows(flows);
    return res.json({ flow: flows[idx] });
  }

  if (req.method === "DELETE") {
    flows.splice(idx, 1);
    await setFlows(flows);
    return res.json({ ok: true });
  }

  res.status(405).end();
}

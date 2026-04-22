import { requireAuth } from "../../lib/auth";
import { getLogs } from "../../lib/storage";

export default async function handler(req, res) {
  if (!requireAuth(req, res)) return;
  res.json({ logs: await getLogs() });
}

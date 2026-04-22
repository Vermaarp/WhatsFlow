// Minimal key-value storage.
// Primary: Upstash Redis REST (works on Vercel, Deno Deploy, Netlify, Node).
// Fallback: in-memory map (local dev only — data lost on restart).

const URL = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const mem = new Map();

export const hasRemoteStorage = Boolean(URL && TOKEN);

async function upstash(path) {
  const res = await fetch(`${URL}${path}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  return res.json();
}

export async function kvGet(key) {
  if (!hasRemoteStorage) {
    return mem.has(key) ? JSON.parse(mem.get(key)) : null;
  }
  const { result } = await upstash(`/get/${encodeURIComponent(key)}`);
  return result ? JSON.parse(result) : null;
}

export async function kvSet(key, value) {
  const str = JSON.stringify(value);
  if (!hasRemoteStorage) {
    mem.set(key, str);
    return;
  }
  await upstash(`/set/${encodeURIComponent(key)}/${encodeURIComponent(str)}`);
}

export const KEYS = {
  config: "wf:config",
  flows: "wf:flows",
  logs: "wf:logs",
};

export async function getFlows() {
  return (await kvGet(KEYS.flows)) || [];
}
export async function setFlows(flows) {
  return kvSet(KEYS.flows, flows);
}
export async function getConfig() {
  return (await kvGet(KEYS.config)) || {};
}
export async function setConfig(cfg) {
  return kvSet(KEYS.config, cfg);
}
export async function getLogs() {
  return (await kvGet(KEYS.logs)) || [];
}
export async function appendLog(entry) {
  const logs = await getLogs();
  logs.unshift({ ts: Date.now(), ...entry });
  await kvSet(KEYS.logs, logs.slice(0, 200));
}

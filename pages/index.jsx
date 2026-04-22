import { useState, useEffect, useCallback } from "react";
import Head from "next/head";
import { useRouter } from "next/router";

const TRIGGER_OPTIONS = [
  "Order Confirmed",
  "Order Shipped",
  "Order Delivered",
  "Order Cancelled",
  "Refund Initiated",
];
const DELAY_OPTIONS = ["immediate", "1 day", "2 days", "3 days", "4 days", "5 days", "7 days", "14 days"];

export default function Dashboard() {
  const router = useRouter();
  const [tab, setTab] = useState("flows");
  const [flows, setFlows] = useState([]);
  const [logs, setLogs] = useState([]);
  const [config, setConfig] = useState(null);
  const [selected, setSelected] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newFlow, setNewFlow] = useState({ label: "", trigger: "Order Confirmed", delay: "4 days", template: "", message: "" });
  const [testPhone, setTestPhone] = useState("");
  const [testStatus, setTestStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [cfgForm, setCfgForm] = useState({ phone_number_id: "", access_token: "", webhook_secret: "", brand_name: "" });
  const [cfgMsg, setCfgMsg] = useState(null);

  const loadFlows = useCallback(async () => {
    const r = await fetch("/api/flows");
    if (r.status === 401) return router.push("/login");
    const d = await r.json();
    setFlows(d.flows || []);
  }, [router]);

  const loadLogs = useCallback(async () => {
    const r = await fetch("/api/logs");
    if (r.status === 401) return router.push("/login");
    const d = await r.json();
    setLogs(d.logs || []);
  }, [router]);

  const loadConfig = useCallback(async () => {
    const r = await fetch("/api/config");
    if (r.status === 401) return router.push("/login");
    const d = await r.json();
    setConfig(d);
    setCfgForm((f) => ({ ...f, phone_number_id: d.phone_number_id || "", brand_name: d.brand_name || "" }));
  }, [router]);

  useEffect(() => { loadFlows(); loadConfig(); }, [loadFlows, loadConfig]);
  useEffect(() => {
    if (tab === "logs") loadLogs();
    if (tab === "settings") loadConfig();
  }, [tab, loadLogs, loadConfig]);

  const brandName = config?.brand_name || "WhatsApp Flows";

  const handleToggle = async (id) => {
    const flow = flows.find((f) => f.id === id);
    const next = flow.status === "active" ? "paused" : "active";
    await fetch(`/api/flows/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
    loadFlows();
  };

  const handleAddFlow = async () => {
    if (!newFlow.label || !newFlow.template) return;
    setSaving(true);
    const r = await fetch("/api/flows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newFlow) });
    setSaving(false);
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      alert(d.error || "Failed to create flow");
      return;
    }
    setNewFlow({ label: "", trigger: "Order Confirmed", delay: "4 days", template: "", message: "" });
    setShowAdd(false);
    loadFlows();
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this flow?")) return;
    await fetch(`/api/flows/${id}`, { method: "DELETE" });
    setSelected(null);
    loadFlows();
  };

  const handleTest = async () => {
    if (!testPhone || !selected) return;
    setSaving(true);
    setTestStatus(null);
    try {
      const r = await fetch("/api/send-whatsapp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-secret": prompt("Enter webhook secret (same as in Settings):") || "",
        },
        body: JSON.stringify({ phone: testPhone, order_name: "TEST-001", template: selected.template }),
      });
      setTestStatus(r.ok ? "success" : "error");
    } catch {
      setTestStatus("error");
    }
    setSaving(false);
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    setCfgMsg(null);
    const body = { brand_name: cfgForm.brand_name, phone_number_id: cfgForm.phone_number_id };
    if (cfgForm.access_token) body.access_token = cfgForm.access_token;
    if (cfgForm.webhook_secret) body.webhook_secret = cfgForm.webhook_secret;
    const r = await fetch("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setSaving(false);
    setCfgMsg(r.ok ? "saved" : "error");
    if (r.ok) {
      setCfgForm((f) => ({ ...f, access_token: "", webhook_secret: "" }));
      loadConfig();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const totalSent = flows.reduce((a, f) => a + (f.sent || 0), 0);
  const activeCount = flows.filter((f) => f.status === "active").length;
  const pausedCount = flows.filter((f) => f.status === "paused").length;

  const navBtn = (key, label) => (
    <button
      onClick={() => setTab(key)}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs tracking-wider w-full text-left transition-all ${
        tab === key ? "text-accent bg-surface2" : "text-muted hover:text-text hover:bg-surface2"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
      {label}
    </button>
  );

  return (
    <>
      <Head><title>{brandName}</title></Head>

      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="w-[220px] shrink-0 border-r border-border py-8 flex flex-col sticky top-0 h-screen">
          <div className="px-6 pb-8 border-b border-border">
            <div className="font-serif text-xl font-semibold">{brandName}</div>
            <div className="text-[10px] text-muted tracking-[0.12em] uppercase mt-1">WhatsApp Flows</div>
          </div>
          <nav className="px-3 py-6 flex-1 space-y-0.5">
            {navBtn("flows", "Flows")}
            {navBtn("logs", "Logs")}
            {navBtn("settings", "Settings")}
          </nav>
          <div className="px-6 py-5 border-t border-border text-[11px] text-muted">
            <div className="mb-1.5">Storage: {config?.storage || "…"}</div>
            <button onClick={handleLogout} className="text-muted hover:text-text transition-colors">Sign out →</button>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 px-12 py-10 max-w-[960px]">
          {tab === "flows" && (
            <>
              <div className="flex items-end justify-between mb-10">
                <div>
                  <div className="font-serif italic text-4xl leading-none">Message Flows</div>
                  <div className="text-xs text-muted mt-1.5 tracking-wide">Automated WhatsApp touchpoints triggered by Shopify events</div>
                </div>
                <button className="btn-primary" onClick={() => setShowAdd(true)}>+ Add Flow</button>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-10">
                {[
                  ["Active Flows", activeCount, "text-accent2"],
                  ["Messages Sent", totalSent, ""],
                  ["Paused", pausedCount, ""],
                ].map(([label, val, cls]) => (
                  <div key={label} className="bg-surface border border-border rounded-xl px-6 py-5">
                    <div className="text-[10px] tracking-[0.12em] uppercase text-muted mb-2">{label}</div>
                    <div className={`font-serif text-3xl font-semibold leading-none ${cls}`}>{val}</div>
                  </div>
                ))}
              </div>

              <div className="section-title mb-4">All Flows</div>

              {flows.length === 0 && (
                <div className="p-10 text-center text-muted border border-dashed border-border rounded-xl">
                  No flows yet. Click "+ Add Flow" to create one.
                </div>
              )}

              {flows.map((flow) => (
                <div
                  key={flow.id}
                  onClick={() => setSelected(selected?.id === flow.id ? null : flow)}
                  className={`bg-surface border rounded-xl px-6 py-5 mb-3 cursor-pointer transition-colors ${
                    selected?.id === flow.id ? "border-accent" : "border-border hover:border-accent"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-serif text-lg font-semibold">{flow.label}</div>
                      <div className="flex gap-4 text-[11px] text-muted mt-1.5">
                        <span>⚡ {flow.trigger}</span>
                        <span>⏱ {flow.delay}</span>
                        <span>📤 {flow.sent || 0} sent</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={flow.status === "active" ? "pill-active" : "pill-paused"}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {flow.status}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleToggle(flow.id); }}
                        className={`relative w-9 h-5 rounded-full transition-colors ${flow.status === "active" ? "bg-accent2" : "bg-border"}`}
                      >
                        <span className={`absolute top-[3px] w-3.5 h-3.5 rounded-full bg-white transition-all ${flow.status === "active" ? "left-[18px]" : "left-[3px]"}`} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {selected && (
                <div className="bg-surface border border-border rounded-xl p-7 mt-6">
                  <div className="font-serif italic text-[22px] mb-5">{selected.label}</div>

                  <div className="grid grid-cols-2 gap-4 mb-5">
                    {[
                      ["Trigger Event", selected.trigger],
                      ["Send Delay", selected.delay],
                      ["Template Name", selected.template],
                      ["Status", selected.status],
                    ].map(([label, val]) => (
                      <div key={label}>
                        <div className="field-label">{label}</div>
                        <div className="bg-surface2 border border-border rounded-md px-3 py-2 text-[13px]">{val}</div>
                      </div>
                    ))}
                  </div>

                  {selected.message && (
                    <>
                      <div className="field-label">Message Preview</div>
                      <div className="bg-surface2 border border-border rounded-lg p-4 leading-relaxed whitespace-pre-wrap mb-5 border-l-[3px] border-l-accent">
                        {selected.message}
                      </div>
                    </>
                  )}

                  <div className="field-label">Shopify Flow HTTP Body</div>
                  <pre className="bg-[#0a0b09] border border-border rounded-lg p-4 text-xs leading-7 text-[#9fba9a] overflow-x-auto mt-3">{`{
  "phone": "{{order.customer.phone}}",
  "order_name": "{{order.name}}",
  "template": "${selected.template}"
}`}</pre>

                  <div className="field-label mt-5">Test Send</div>
                  <div className="flex gap-2.5 items-center">
                    <input className="input flex-1" placeholder="+91 98765 43210" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} />
                    <button className="btn-primary" onClick={handleTest} disabled={saving}>{saving ? "Sending..." : "Send Test"}</button>
                  </div>
                  {testStatus === "success" && <div className="inline-block text-[11px] px-3 py-1.5 rounded bg-accent2/15 text-accent2 mt-2">✓ Message sent</div>}
                  {testStatus === "error" && <div className="inline-block text-[11px] px-3 py-1.5 rounded bg-danger/15 text-danger mt-2">✗ Failed — check Settings & template approval</div>}

                  <div className="mt-6">
                    <button className="btn-danger" onClick={() => handleDelete(selected.id)}>Delete Flow</button>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "logs" && (
            <>
              <div className="flex items-end justify-between mb-10">
                <div>
                  <div className="font-serif italic text-4xl leading-none">Logs</div>
                  <div className="text-xs text-muted mt-1.5 tracking-wide">Last 200 WhatsApp send attempts</div>
                </div>
                <button className="btn-ghost" onClick={loadLogs}>Refresh</button>
              </div>
              <div className="bg-surface border border-border rounded-xl overflow-hidden">
                {logs.length === 0 ? (
                  <div className="p-10 text-center text-muted">No sends yet.</div>
                ) : (
                  logs.map((l, i) => (
                    <div key={i} className="grid grid-cols-[160px_1fr_120px_80px] gap-3 px-4 py-3 border-b border-border last:border-b-0 text-xs items-center">
                      <div className="text-muted">{new Date(l.ts).toLocaleString()}</div>
                      <div>
                        {l.template} <span className="text-muted">· {l.phone}{l.order_name ? ` · ${l.order_name}` : ""}</span>
                        {l.error && <div className="text-[11px] text-danger mt-0.5">{l.error}</div>}
                      </div>
                      <div className="text-[11px] text-muted truncate">{l.message_id?.slice(0, 16) || ""}</div>
                      <div className={l.ok ? "text-accent2" : "text-danger"}>{l.ok ? "✓ sent" : "✗ failed"}</div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === "settings" && (
            <>
              <div className="flex items-end justify-between mb-10">
                <div>
                  <div className="font-serif italic text-4xl leading-none">Settings</div>
                  <div className="text-xs text-muted mt-1.5 tracking-wide">WhatsApp Cloud API credentials & branding</div>
                </div>
              </div>

              <form onSubmit={handleSaveConfig} className="bg-surface border border-border rounded-xl p-7 space-y-4">
                <div>
                  <label className="field-label">Brand name (shown in sidebar)</label>
                  <input className="input" placeholder="My Store" value={cfgForm.brand_name} onChange={(e) => setCfgForm({ ...cfgForm, brand_name: e.target.value })} />
                </div>
                <div>
                  <label className="field-label">WhatsApp Phone Number ID</label>
                  <input className="input" placeholder="123456789012345" value={cfgForm.phone_number_id} onChange={(e) => setCfgForm({ ...cfgForm, phone_number_id: e.target.value })} />
                </div>
                <div>
                  <label className="field-label">
                    Access Token {config?.has_access_token && <span className="text-accent2">· set ({config.access_token_masked})</span>}
                  </label>
                  <input
                    className="input" type="password"
                    placeholder={config?.has_access_token ? "Leave blank to keep existing" : "EAAG..."}
                    value={cfgForm.access_token}
                    onChange={(e) => setCfgForm({ ...cfgForm, access_token: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">
                    Webhook Secret {config?.has_webhook_secret && <span className="text-accent2">· set</span>}
                  </label>
                  <input
                    className="input" type="password"
                    placeholder={config?.has_webhook_secret ? "Leave blank to keep existing" : "a shared random string"}
                    value={cfgForm.webhook_secret}
                    onChange={(e) => setCfgForm({ ...cfgForm, webhook_secret: e.target.value })}
                  />
                  <div className="text-[11px] text-muted mt-1.5">
                    Add this as <code className="text-text">x-webhook-secret</code> header in your Shopify Flow HTTP request.
                  </div>
                </div>
                <div className="flex gap-2.5 items-center pt-2">
                  <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
                  {cfgMsg === "saved" && <span className="text-[11px] px-3 py-1.5 rounded bg-accent2/15 text-accent2">Saved</span>}
                  {cfgMsg === "error" && <span className="text-[11px] px-3 py-1.5 rounded bg-danger/15 text-danger">Failed</span>}
                </div>
              </form>

              <div className="mt-8 text-[11px] text-muted leading-7 space-y-1">
                <div>
                  <span className="text-text font-medium">Webhook URL:</span>{" "}
                  <code>{typeof window !== "undefined" ? `${window.location.origin}/api/send-whatsapp` : ""}</code>
                </div>
                <div>
                  <span className="text-text font-medium">Storage:</span> {config?.storage || "…"}
                  {config?.storage === "in-memory" && <span className="text-danger"> — data will be lost on restart. Configure Upstash for persistence.</span>}
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Add Flow Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur z-50 flex items-center justify-center" onClick={() => setShowAdd(false)}>
          <div className="bg-surface border border-border rounded-xl p-8 w-[540px] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
            <div className="font-serif italic text-[26px] mb-6">New Flow</div>
            <div className="space-y-4">
              <div>
                <label className="field-label">Flow Name</label>
                <input className="input" placeholder="e.g. Shipping Confirmation" value={newFlow.label} onChange={(e) => setNewFlow({ ...newFlow, label: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Trigger Event</label>
                <select className="input" value={newFlow.trigger} onChange={(e) => setNewFlow({ ...newFlow, trigger: e.target.value })}>
                  {TRIGGER_OPTIONS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label">Delay After Trigger</label>
                <select className="input" value={newFlow.delay} onChange={(e) => setNewFlow({ ...newFlow, delay: e.target.value })}>
                  {DELAY_OPTIONS.map((d) => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label">Meta Template Name</label>
                <input className="input" placeholder="e.g. order_shipped_update" value={newFlow.template} onChange={(e) => setNewFlow({ ...newFlow, template: e.target.value })} />
              </div>
              <div>
                <label className="field-label">Message Preview (for reference)</label>
                <textarea className="input min-h-[120px] leading-relaxed resize-y" placeholder="Paste your WhatsApp template message here..." value={newFlow.message} onChange={(e) => setNewFlow({ ...newFlow, message: e.target.value })} />
              </div>
            </div>
            <div className="flex gap-2.5 justify-end mt-6">
              <button className="btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddFlow} disabled={saving}>{saving ? "Creating…" : "Create Flow"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

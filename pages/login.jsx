import { useState, useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";

export default function Login() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/status")
      .then((r) => r.json())
      .then((d) => {
        if (!d.passwordRequired || d.authed) router.replace("/");
      });
  }, [router]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setLoading(false);
    if (r.ok) router.replace("/");
    else setErr("Wrong password");
  };

  return (
    <>
      <Head><title>Sign in</title></Head>
      <div className="min-h-screen flex items-center justify-center">
        <form onSubmit={submit} className="bg-surface border border-border rounded-xl p-10 w-[380px] max-w-[90vw]">
          <div className="font-serif italic text-3xl mb-2">Sign in</div>
          <div className="text-xs text-muted mb-7">Enter the admin password to continue</div>
          <input
            type="password"
            autoFocus
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
          <button className="btn-primary w-full mt-4" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
          {err && <div className="text-danger text-xs mt-2.5">{err}</div>}
        </form>
      </div>
    </>
  );
}

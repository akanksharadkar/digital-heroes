"use client";
import { useState } from "react";
export default function PayButton({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function go() { setBusy(true); setErr(""); const r = await fetch(`/api/orders/${orderId}/pay`, { method: "POST" }); const j = await r.json(); if (!r.ok) { setBusy(false); return setErr(j.error); } window.location.href = j.url; }
  return <span><button disabled={busy} onClick={go} className="rounded bg-ink px-4 py-2 text-sm font-medium text-paper disabled:opacity-50">{busy ? "Redirecting…" : "Pay now"}</button>{err && <span role="alert" className="ml-3 text-sm text-red-700">{err}</span>}</span>;
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function ReorderButton({ orderId }: { orderId: string }) {
  const r = useRouter(); const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function go() { setBusy(true); setErr(""); const res = await fetch(`/api/orders/${orderId}/reorder`, { method: "POST" }); const j = await res.json(); setBusy(false); if (!res.ok) return setErr(j.error); r.push("/account"); r.refresh(); }
  return <span><button disabled={busy} onClick={go} className="rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark disabled:opacity-50">{busy ? "Reordering…" : "Reorder"}</button>{err && <span role="alert" className="ml-3 text-sm text-red-700">{err}</span>}</span>;
}

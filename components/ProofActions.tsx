"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function ProofActions({ proofId }: { proofId: string }) {
  const r = useRouter(); const [comment, setComment] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function send(decision: "approved" | "changes_requested") {
    setBusy(true); setErr("");
    const res = await fetch(`/api/proofs/${proofId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, comment }) });
    const j = await res.json(); setBusy(false);
    if (!res.ok) return setErr(j.error); r.refresh();
  }
  return (<div className="mt-3 space-y-2">
    <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Describe the changes you need (required to request changes)" className="w-full rounded border border-line bg-paper p-2 text-sm" rows={2} />
    {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
    <div className="flex gap-2">
      <button disabled={busy} onClick={() => confirm("Approve this proof? This starts production.") && send("approved")} className="rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark disabled:opacity-50">Approve proof</button>
      <button disabled={busy} onClick={() => send("changes_requested")} className="rounded border border-ink px-4 py-2 text-sm font-medium disabled:opacity-50">Request changes</button>
    </div></div>);
}

import { notFound } from "next/navigation";
import Link from "next/link";
import { serverDb } from "@/lib/supabase-server";
import { inr } from "@/lib/supabase";
import ProofActions from "@/components/ProofActions";
import ReorderButton from "@/components/ReorderButton";
import PayButton from "@/components/PayButton";
import { stripeEnabled } from "@/lib/stripe";
export const dynamic = "force-dynamic";
const STAGES = ["quote", "order", "artwork", "proof", "production", "completed"];
export default async function OrderPage({ params, searchParams }: { params: { id: string }; searchParams: { pay?: string } }) {
  const sb = serverDb();
  const { data: o } = await sb.from("orders").select("*, order_items(unit_price,discount_pct,line_total, products(name), configurations(*)), proof_versions(*, approvals(decision,comment,decided_at)), payments(status,provider)").eq("id", params.id).maybeSingle();
  if (!o) notFound();
  const proofs = [...(o.proof_versions ?? [])].sort((a: any, b: any) => b.version - a.version);
  const urls: Record<string, string> = {};
  for (const p of proofs) { const { data } = await sb.storage.from("proofs").createSignedUrl(p.file_path, 600); if (data) urls[p.id] = data.signedUrl; }
  const at = STAGES.indexOf(o.status);
  return (<div className="space-y-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-3xl font-bold">Order #{o.order_no}</h1>
      <div className="flex gap-3"><Link href={`/account/orders/${o.id}/invoice`} className="rounded border border-ink px-4 py-2 text-sm font-medium">Invoice</Link>{stripeEnabled() && !o.payments?.some((p: any) => p.status === "paid") && <PayButton orderId={o.id} />}<ReorderButton orderId={o.id} /></div></div>
    {searchParams.pay === "returned" && <p role="status" className="rounded border border-line bg-paper p-3 text-sm">Thanks. We are waiting for Stripe to confirm your payment; the status below updates once it does.</p>}
    {searchParams.pay === "cancelled" && <p className="rounded border border-line bg-paper p-3 text-sm">Payment was cancelled. No money was taken.</p>}
    <ol className="grid grid-cols-6 gap-1 text-center text-xs font-medium uppercase">{STAGES.map((s, i) => <li key={s} className={`rounded px-1 py-2 ${i <= at ? "bg-accent text-white" : "bg-paper text-ink/50"}`}>{s}</li>)}</ol>
    <section><h2 className="mb-2 font-display text-xl font-semibold">Items</h2><ul className="divide-y divide-line rounded border border-line bg-paper">
      {o.order_items.map((i: any, n: number) => <li key={n} className="flex justify-between p-4 text-sm"><span>{i.products?.name} · {i.configurations.width_mm}×{i.configurations.height_mm} mm · {i.configurations.material} · qty {i.configurations.quantity}</span><span>{inr(Number(i.line_total))}</span></li>)}</ul>
      <p className="mt-2 text-right font-semibold">Total {inr(Number(o.total))} <span className="text-sm font-normal text-ink/60">· payment {o.payments?.[0]?.status ?? "pending"}</span></p></section>
    <section><h2 className="mb-2 font-display text-xl font-semibold">Proofs</h2>
      {!proofs.length ? <p className="text-ink/70">No proof yet. We’ll notify you when version 1 is ready.</p> : proofs.map((p: any, idx: number) => (
        <div key={p.id} className="mb-3 rounded border border-line bg-paper p-4"><div className="flex justify-between"><strong>Version {p.version}</strong><span className="text-sm capitalize">{p.status.replace("_", " ")}</span></div>
          {urls[p.id] && <img src={urls[p.id]} alt={`Proof version ${p.version}`} className="mt-3 max-h-80 rounded border border-line" />}
          {p.notes && <p className="mt-2 text-sm text-ink/70">{p.notes}</p>}
          {p.approvals?.map((a: any, k: number) => <p key={k} className="mt-2 text-sm">{a.decision === "approved" ? "Approved" : "Changes requested"} on {new Date(a.decided_at).toLocaleString("en-IN")}{a.comment ? ` — ${a.comment}` : ""}</p>)}
          {idx === 0 && p.status === "pending" && <ProofActions proofId={p.id} />}</div>))}</section></div>);
}

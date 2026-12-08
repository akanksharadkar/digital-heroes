import { notFound } from "next/navigation";
import { requireAdmin, STAGES } from "@/lib/admin";
import { inr } from "@/lib/supabase";
import { advanceOrder, archiveOrder, uploadProof, generatePrintFiles } from "../../actions";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // print generation can take a while
export default async function AdminOrder({ params, searchParams }: { params: { id: string }; searchParams: { err?: string } }) {
  const { sb } = await requireAdmin();
  const { data: o } = await sb.from("orders").select("*, profiles(full_name,company,phone), order_items(line_total, products(name), configurations(*)), proof_versions(version,status,notes,approvals(decision,comment,decided_at)), production_jobs(files_unlocked,files), payments(status,provider)").eq("id", params.id).maybeSingle();
  if (!o) notFound();
  const pj: any = Array.isArray(o.production_jobs) ? o.production_jobs[0] : o.production_jobs, unlocked = !!pj?.files_unlocked;
  const i = STAGES.indexOf(o.status), next = STAGES[i + 1], prev = STAGES[i - 1];
  const files: { path: string; name: string; url?: string }[] = unlocked ? (pj.files ?? []) : []; // server-side gate: nothing is signed while locked
  for (const f of files) f.url = (await sb.storage.from("production").createSignedUrl(f.path, 120)).data?.signedUrl;
  const btn = "rounded px-4 py-2 text-sm font-medium";
  return (<div className="space-y-8">
    <div><h1 className="font-display text-3xl font-bold">Order #{o.order_no} <span className="text-base capitalize text-accent">· {o.status}</span></h1>
      <p className="text-sm text-ink/70">{o.profiles?.company || o.profiles?.full_name} · {o.profiles?.phone ?? "no phone"} · {inr(Number(o.total))} · payment {o.payments?.[0]?.status ?? "pending"} ({o.payments?.[0]?.provider ?? "none"})</p></div>
    {searchParams.err && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{searchParams.err}</p>}
    <section className="flex flex-wrap gap-3"><span className="self-center text-sm">Pipeline:</span>
      {prev && <form action={advanceOrder}><input type="hidden" name="order_id" value={o.id} /><input type="hidden" name="to" value={prev} /><button className={`${btn} border border-ink`}>← {prev}</button></form>}
      {next && <form action={advanceOrder}><input type="hidden" name="order_id" value={o.id} /><input type="hidden" name="to" value={next} /><button className={`${btn} bg-accent text-white`}>Advance to {next} →</button></form>}
      {o.status === "completed" && <form action={archiveOrder}><input type="hidden" name="order_id" value={o.id} /><input type="hidden" name="archive" value={o.archived ? "0" : "1"} /><button className={`${btn} border border-ink`}>{o.archived ? "Unarchive" : "Archive order"}</button></form>}</section>
    <section><h2 className="mb-2 font-display text-xl font-semibold">Items</h2><ul className="divide-y divide-line rounded border border-line bg-paper">{o.order_items.map((it: any, n: number) => <li key={n} className="p-3 text-sm">{it.products?.name} · {it.configurations.width_mm}×{it.configurations.height_mm} mm · {it.configurations.material} · {it.configurations.orientation} · qty {it.configurations.quantity} · {inr(Number(it.line_total))}</li>)}</ul></section>
    <section><h2 className="mb-2 font-display text-xl font-semibold">Proofs</h2>
      <ul className="mb-3 space-y-1 text-sm">{[...o.proof_versions].sort((a: any, b: any) => b.version - a.version).map((p: any) => <li key={p.version}>v{p.version} — <span className="capitalize">{p.status.replace("_", " ")}</span>{p.approvals?.map((a: any, k: number) => <span key={k} className="text-ink/70"> · {a.decision} {new Date(a.decided_at).toLocaleString("en-IN")} {a.comment && `“${a.comment}”`}</span>)}</li>)}{!o.proof_versions.length && <li className="text-ink/70">No proofs uploaded yet.</li>}</ul>
      <form action={uploadProof} className="flex flex-wrap items-end gap-3 rounded border border-line bg-paper p-4"><input type="hidden" name="order_id" value={o.id} />
        <label className="text-sm">New version file (PNG/JPG/PDF)<input type="file" name="file" accept="image/png,image/jpeg,application/pdf" required className="mt-1 block text-sm" /></label>
        <label className="text-sm">Notes<input name="notes" className="mt-1 block rounded border border-line px-2 py-1" /></label><button className={`${btn} bg-accent text-white`}>Upload &amp; notify customer</button></form></section>
    <section><h2 className="mb-2 font-display text-xl font-semibold">Production files</h2>
      {!unlocked ? <p className="rounded border border-line bg-paper p-4 text-sm">🔒 Locked until the customer approves a proof.</p>
        : !files.length ? <p className="text-sm text-ink/70">Unlocked. No print files generated yet (PDF/PNG/CSV engine arrives in step 5).</p>
        : <ul className="mb-3 space-y-1 text-sm">{files.map((f) => <li key={f.path}>{f.url ? <a className="text-accent underline" href={f.url}>{f.name}</a> : f.name}</li>)}</ul>}
      {unlocked && <form action={generatePrintFiles} className="mt-3 flex flex-wrap items-end gap-3 rounded border border-line bg-paper p-4"><input type="hidden" name="order_id" value={o.id} />
        <label className="text-sm">Optional CSV (one file per row; use {"{{column}}"} in the design)<input type="file" name="csv" accept=".csv,text/csv" className="mt-1 block text-sm" /></label>
        <button className={`${btn} bg-accent text-white`}>Generate PDF + PNG</button></form>}</section></div>);
}

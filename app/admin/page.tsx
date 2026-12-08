import { requireAdmin, STAGES } from "@/lib/admin";
import { inr } from "@/lib/supabase";
export const dynamic = "force-dynamic";
export default async function Dashboard() {
  const { sb } = await requireAdmin();
  const [{ data: orders }, { data: items }] = await Promise.all([
    sb.from("orders").select("status,total,created_at,payments(status)"),
    sb.from("order_items").select("line_total, configurations(quantity), products(categories(name))")]);
  const all = orders ?? [], paid = all.filter((o: any) => o.payments?.some((p: any) => p.status === "paid"));
  const sum = (l: any[]) => l.reduce((a, o) => a + Number(o.total), 0);
  const byStatus = Object.fromEntries(STAGES.map((s) => [s, all.filter((o: any) => o.status === s).length]));
  const fam: Record<string, { lines: number; units: number; value: number }> = {};
  for (const i of items ?? []) { const n = (i as any).products?.categories?.name ?? "Other"; fam[n] ??= { lines: 0, units: 0, value: 0 }; fam[n].lines++; fam[n].units += (i as any).configurations?.quantity ?? 0; fam[n].value += Number((i as any).line_total); }
  const card = (l: string, v: string) => <div className="rounded border border-line bg-paper p-5"><p className="text-sm text-ink/60">{l}</p><p className="font-display text-3xl font-bold">{v}</p></div>;
  return (<div className="space-y-8"><h1 className="font-display text-3xl font-bold">Dashboard</h1>
    <div className="grid gap-4 sm:grid-cols-4">{card("Orders", String(all.length))}{card("Order value", inr(sum(all)))}{card("Paid revenue", inr(sum(paid)))}{card("Awaiting payment", inr(sum(all) - sum(paid)))}</div>
    <section><h2 className="mb-2 font-display text-xl font-semibold">Pipeline</h2><ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">{STAGES.map((s) => <li key={s} className="rounded border border-line bg-paper p-3 text-center"><p className="text-2xl font-bold">{byStatus[s]}</p><p className="text-xs uppercase text-ink/60">{s}</p></li>)}</ol></section>
    <section><h2 className="mb-2 font-display text-xl font-semibold">Throughput by product family</h2>
      {!Object.keys(fam).length ? <p className="text-ink/70">No orders yet.</p> : <table className="w-full rounded border border-line bg-paper text-sm"><thead><tr className="text-left"><th className="p-3">Family</th><th>Lines</th><th>Units</th><th>Value</th></tr></thead><tbody>
        {Object.entries(fam).map(([k, v]) => <tr key={k} className="border-t border-line"><td className="p-3">{k}</td><td>{v.lines}</td><td>{v.units}</td><td>{inr(v.value)}</td></tr>)}</tbody></table>}</section>
    <p className="text-xs text-ink/60">Paid revenue counts only payments confirmed as paid; demo-checkout orders stay in “awaiting payment”.</p></div>);
}

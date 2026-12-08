import Link from "next/link";
import { requireAdmin, STAGES } from "@/lib/admin";
import { inr } from "@/lib/supabase";
export const dynamic = "force-dynamic";
export default async function AdminOrders({ searchParams: sp }: { searchParams: Record<string, string> }) {
  const { sb } = await requireAdmin();
  const { data: cats } = await sb.from("categories").select("slug,name").order("sort_order");
  const inner = sp.cat ? "!inner" : "";
  let q = sb.from("orders").select(`id,order_no,status,total,created_at,archived,profiles!inner(full_name,company),production_jobs(files_unlocked),order_items${inner}(products${inner}(categories${inner}(slug)))`).eq("archived", sp.archived === "1").order("created_at", { ascending: false }).limit(200);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.cat) q = q.eq("order_items.products.categories.slug", sp.cat);
  if (sp.from) q = q.gte("created_at", sp.from); if (sp.to) q = q.lte("created_at", sp.to + "T23:59:59");
  if (sp.q) { const n = Number(sp.q); q = Number.isInteger(n) ? q.eq("order_no", n) : q.ilike("profiles.full_name", `%${sp.q.replace(/[%,]/g, "")}%`); }
  const { data: orders, error } = await q;
  const f = "rounded border border-line bg-paper px-2 py-1.5 text-sm";
  return (<div><h1 className="font-display text-3xl font-bold">Orders</h1>
    <form className="my-5 flex flex-wrap gap-2"><input name="q" defaultValue={sp.q} placeholder="Order # or customer" className={f} />
      <select name="status" defaultValue={sp.status ?? ""} className={f}><option value="">All stages</option>{STAGES.map((s) => <option key={s}>{s}</option>)}</select>
      <select name="cat" defaultValue={sp.cat ?? ""} className={f}><option value="">All products</option>{cats?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
      <input type="date" name="from" defaultValue={sp.from} className={f} /><input type="date" name="to" defaultValue={sp.to} className={f} />
      <select name="archived" defaultValue={sp.archived ?? "0"} className={f}><option value="0">Active</option><option value="1">Archived</option></select>
      <button className="rounded bg-accent px-4 py-1.5 text-sm font-medium text-white">Filter</button><Link href="/admin/orders" className="px-2 py-1.5 text-sm underline">Reset</Link></form>
    {error && <p role="alert" className="text-red-700">Could not load orders.</p>}
    {!orders?.length ? <p className="text-ink/70">No orders match these filters.</p> :
      <ul className="divide-y divide-line rounded border border-line bg-paper">{orders.map((o: any) => { const pj = Array.isArray(o.production_jobs) ? o.production_jobs[0] : o.production_jobs; return (
        <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-concrete"><span>#{o.order_no} · {o.profiles.company || o.profiles.full_name} · {new Date(o.created_at).toLocaleDateString("en-IN")}</span>
          <span className="flex items-center gap-3 text-sm"><span className="capitalize">{o.status}</span><span className={`rounded px-2 py-0.5 text-xs ${pj?.files_unlocked ? "bg-accent text-white" : "bg-concrete text-ink/60"}`}>{pj?.files_unlocked ? "Files unlocked" : "Files locked"}</span>{inr(Number(o.total))}</span></Link></li>); })}</ul>}</div>);
}

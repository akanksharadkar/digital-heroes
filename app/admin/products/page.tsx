import { requireAdmin } from "@/lib/admin";
import { updateProduct } from "../actions";
export const dynamic = "force-dynamic";
export default async function Products({ searchParams }: { searchParams: { err?: string } }) {
  const { sb } = await requireAdmin();
  const { data } = await sb.from("products").select("*, categories(name)").order("name");
  const f = "mt-1 w-full rounded border border-line bg-paper px-2 py-1 text-sm";
  return (<div><h1 className="font-display text-3xl font-bold">Products</h1><p className="mb-4 text-sm text-ink/70">Edit pricing, materials and volume tiers. Changes apply to the storefront immediately.</p>
    {searchParams.err && <p role="alert" className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{searchParams.err}</p>}
    <div className="space-y-3">{data?.map((p: any) => <details key={p.id} className="rounded border border-line bg-paper p-4"><summary className="cursor-pointer font-medium">{p.name} <span className="text-sm text-ink/60">· {p.categories?.name}{p.active ? "" : " · inactive"}</span></summary>
      <form action={updateProduct} className="mt-4 grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={p.id} />
        <label className="text-sm">Name<input name="name" defaultValue={p.name} required className={f} /></label><label className="text-sm">Description<input name="description" defaultValue={p.description ?? ""} className={f} /></label>
        <label className="text-sm">Rate per cm²<input name="rate" type="number" step="0.0001" defaultValue={p.base_rate_per_sqcm} className={f} /></label><label className="text-sm">Minimum unit price<input name="min_price" type="number" step="0.01" defaultValue={p.min_unit_price} className={f} /></label>
        <label className="text-sm">Setup fee<input name="setup" type="number" step="0.01" defaultValue={p.setup_fee} className={f} /></label><label className="text-sm">GST % (included)<input name="tax" type="number" step="0.01" defaultValue={p.tax_rate} className={f} /></label>
        <label className="text-sm sm:col-span-2">Materials (JSON)<textarea name="materials" rows={3} defaultValue={JSON.stringify(p.materials)} className={f + " font-mono"} /></label>
        <label className="text-sm sm:col-span-2">Volume tiers (JSON)<textarea name="tiers" rows={2} defaultValue={JSON.stringify(p.discount_tiers)} className={f + " font-mono"} /></label>
        <label className="text-sm"><input type="checkbox" name="active" defaultChecked={p.active} /> Active on storefront</label><button className="justify-self-start rounded bg-accent px-4 py-2 text-sm font-medium text-white">Save product</button></form></details>)}</div></div>);
}

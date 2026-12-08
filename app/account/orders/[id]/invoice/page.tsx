import { notFound } from "next/navigation";
import { serverDb } from "@/lib/supabase-server";
import { inr } from "@/lib/supabase";
import PrintButton from "@/components/PrintButton";
export const dynamic = "force-dynamic";
export default async function Invoice({ params }: { params: { id: string } }) {
  const sb = serverDb();
  const { data: o } = await sb.from("orders").select("*, order_items(unit_price,discount_pct,line_total, products(name), configurations(*)), payments(status), profiles(full_name,company)").eq("id", params.id).maybeSingle();
  if (!o) notFound();
  const paid = o.payments?.some((p: any) => p.status === "paid");
  const no = "DH-" + String(o.order_no).padStart(6, "0");
  return (<div className="mx-auto max-w-3xl rounded border border-line bg-paper p-8 print:border-0">
    <div className="flex justify-between"><div><p className="font-display text-2xl font-bold">Digital Heroes</p><p className="text-sm text-ink/60">digitalheroes.co.in</p></div><PrintButton /></div>
    <h1 className="mt-6 font-display text-xl font-semibold">{paid ? "Receipt" : "Invoice — payment pending"} {no}</h1>
    <p className="text-sm text-ink/70">Date {new Date(o.created_at).toLocaleDateString("en-IN")} · Billed to {o.profiles?.company || o.profiles?.full_name}</p>
    <table className="mt-6 w-full text-sm"><thead><tr className="border-b border-line text-left"><th className="py-2">Item</th><th>Qty</th><th>Unit</th><th className="text-right">Amount</th></tr></thead><tbody>
      {o.order_items.map((i: any, n: number) => <tr key={n} className="border-b border-line"><td className="py-2">{i.products?.name} {i.configurations.width_mm}×{i.configurations.height_mm} mm, {i.configurations.material}</td><td>{i.configurations.quantity}</td><td>{inr(Number(i.unit_price))}</td><td className="text-right">{inr(Number(i.line_total))}</td></tr>)}</tbody></table>
    <dl className="ml-auto mt-4 w-56 space-y-1 text-sm"><div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(Number(o.subtotal))}</dd></div><div className="flex justify-between"><dt>GST (included)</dt><dd>{inr(Number(o.tax))}</dd></div><div className="flex justify-between font-semibold"><dt>Total</dt><dd>{inr(Number(o.total))}</dd></div></dl>
    {!paid && <p className="mt-6 text-sm text-ink/70">No payment has been received for this order yet.</p>}</div>);
}

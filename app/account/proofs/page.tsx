import Link from "next/link";
import { serverDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export default async function Proofs() {
  const { data } = await serverDb().from("proof_versions").select("id,version,status,created_at,orders(id,order_no)").eq("status", "pending").order("created_at", { ascending: false });
  return (<div><h1 className="font-display text-3xl font-bold">Active proofs</h1>
    {!data?.length ? <p className="mt-4 text-ink/70">Nothing waiting for your approval.</p> :
      <ul className="mt-6 divide-y divide-line rounded border border-line bg-paper">{data.map((p: any) => <li key={p.id}><Link className="flex justify-between p-4 hover:bg-concrete" href={`/account/orders/${p.orders.id}`}><span>Order #{p.orders.order_no} · version {p.version}</span><span className="text-accent">Review →</span></Link></li>)}</ul>}</div>);
}

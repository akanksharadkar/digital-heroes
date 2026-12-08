import Link from "next/link";
import { serverDb } from "@/lib/supabase-server";
import { inr } from "@/lib/supabase";
export const dynamic = "force-dynamic";
export default async function Account() {
  const { data: orders } = await serverDb().from("orders").select("id,order_no,status,total,created_at").eq("archived", false).order("created_at", { ascending: false }); // RLS: own rows only
  return (<div><h1 className="font-display text-3xl font-bold">My orders</h1>
    {!orders?.length ? <p className="mt-4">No orders yet. <Link href="/#divisions" className="text-accent underline">Browse products</Link></p> :
      <ul className="mt-6 divide-y divide-line rounded border border-line bg-paper">{orders.map((o) => (
        <li key={o.id}><Link href={`/account/orders/${o.id}`} className="flex justify-between p-4 hover:bg-concrete"><span>Order #{o.order_no} · {new Date(o.created_at).toLocaleDateString("en-IN")}</span>
          <span><span className="mr-4 capitalize">{o.status}</span>{inr(Number(o.total))}</span></Link></li>))}</ul>}</div>);
}

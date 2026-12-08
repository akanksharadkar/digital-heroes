import Link from "next/link";
import { serverDb } from "@/lib/supabase-server";
import CartLink from "./CartLink";
export default async function Nav() {
  const configured = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const user = configured ? (await serverDb().auth.getUser()).data.user : null;
  const role = user ? (await serverDb().from("profiles").select("role").eq("id", user.id).single()).data?.role : null;
  return (
    <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
      <Link href="/" className="font-display text-xl font-bold">digital<span className="text-accent">.</span>heroes</Link>
      <div className="flex items-center gap-5 text-sm font-medium">
        <Link href="/#divisions" className="hover:text-accent">Products</Link>
        <CartLink />
        {user ? (<>{role === "admin" && <Link href="/admin" className="text-accent hover:underline">Admin</Link>}<Link href="/account" className="hover:text-accent">My orders</Link>
          <form action="/auth/signout" method="post"><button className="hover:text-accent">Sign out</button></form></>)
          : <Link href="/login" className="hover:text-accent">Sign in</Link>}
      </div>
    </nav>
  );
}

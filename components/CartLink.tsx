"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getCart } from "@/lib/cart";
export default function CartLink() {
  const [n, setN] = useState(0);
  useEffect(() => { const u = () => setN(getCart().length); u(); window.addEventListener("cart", u); return () => window.removeEventListener("cart", u); }, []);
  return <Link href="/cart" className="hover:text-accent">Cart{n > 0 ? ` (${n})` : ""}</Link>;
}

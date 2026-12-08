"use client";
import { useState } from "react";
import { browserDb } from "@/lib/supabase-browser";
export default function ProfileForm({ id, full_name, phone, company }: { id: string; full_name: string; phone: string; company: string }) {
  const [msg, setMsg] = useState(""), [err, setErr] = useState("");
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg(""); setErr(""); const f = new FormData(e.currentTarget);
    const name = String(f.get("full_name")).trim(), phone = String(f.get("phone")).trim();
    if (!name) return setErr("Name is required."); if (phone && !/^[+\d][\d\s-]{6,15}$/.test(phone)) return setErr("Enter a valid phone number.");
    const { error } = await browserDb().from("profiles").update({ full_name: name, phone: phone || null, company: String(f.get("company")).trim() || null }).eq("id", id);
    error ? setErr("Could not save your profile.") : setMsg("Profile saved.");
  }
  const c = "mt-1 w-full rounded border border-line bg-paper px-3 py-2";
  return (<form onSubmit={save} className="max-w-md space-y-4" noValidate>
    <label className="block text-sm font-medium">Full name<input name="full_name" defaultValue={full_name} className={c} /></label>
    <label className="block text-sm font-medium">Phone<input name="phone" defaultValue={phone} className={c} /></label>
    <label className="block text-sm font-medium">Company<input name="company" defaultValue={company} className={c} /></label>
    {err && <p role="alert" className="text-sm text-red-700">{err}</p>}{msg && <p role="status" className="text-sm text-accent-dark">{msg}</p>}
    <button className="rounded bg-accent px-4 py-2 font-medium text-white hover:bg-accent-dark">Save profile</button></form>);
}

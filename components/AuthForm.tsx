"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { browserDb } from "@/lib/supabase-browser";
export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const r = useRouter(), next = useSearchParams().get("next") || "/account";
  const [err, setErr] = useState(""), [info, setInfo] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(""); setInfo("");
    const f = new FormData(e.currentTarget), email = String(f.get("email")).trim(), password = String(f.get("password")), name = String(f.get("name") || "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr("Enter a valid email address.");
    if (password.length < 8) return setErr("Password must be at least 8 characters.");
    if (mode === "register" && !name) return setErr("Enter your name.");
    setBusy(true); const sb = browserDb();
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setErr("Email or password is incorrect."); else { r.push(next); r.refresh(); }
    } else {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) setErr(error.message); else if (data.session) { r.push(next); r.refresh(); } else setInfo("Check your email to confirm your account, then sign in.");
    }
    setBusy(false);
  }
  const f = "mt-1 w-full rounded border border-line bg-paper px-3 py-2";
  return (
    <form onSubmit={submit} className="mx-auto mt-12 max-w-sm space-y-4 rounded border border-line bg-paper p-6" noValidate>
      <h1 className="font-display text-2xl font-bold">{mode === "login" ? "Sign in" : "Create your account"}</h1>
      {mode === "register" && <label className="block text-sm font-medium">Full name<input name="name" className={f} autoComplete="name" /></label>}
      <label className="block text-sm font-medium">Email<input name="email" type="email" className={f} autoComplete="email" /></label>
      <label className="block text-sm font-medium">Password<input name="password" type="password" className={f} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      {info && <p role="status" className="text-sm text-accent-dark">{info}</p>}
      <button disabled={busy} className="w-full rounded bg-accent px-4 py-2 font-medium text-white hover:bg-accent-dark disabled:opacity-60">{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
      <a className="block text-center text-sm text-accent underline" href={mode === "login" ? "/register" : "/login"}>{mode === "login" ? "New here? Create an account" : "Already registered? Sign in"}</a>
    </form>
  );
}

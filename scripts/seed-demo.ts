// Creates demo logins + one demo order with a proof waiting for approval. Safe to re-run.
// Usage: npm run seed:demo   (needs .env.local with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { renderSvg } from "../lib/designer";
import { quote } from "../lib/pricing";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local"); process.exit(1); }
const sb = createClient(url, key, { auth: { persistSession: false } });
const password = process.env.DEMO_PASSWORD ?? randomBytes(9).toString("base64url");
async function user(email: string, role: "admin" | "customer", full_name: string) {
  const list = (await sb.auth.admin.listUsers({ perPage: 1000 })).data.users; let u = list.find((x) => x.email === email);
  if (u) await sb.auth.admin.updateUserById(u.id, { password, email_confirm: true });
  else { const r = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } }); if (r.error) throw r.error; u = r.data.user!; }
  await sb.from("profiles").upsert({ id: u.id, role, full_name }); return u.id;
}
(async () => {
  const adminId = await user("admin@digitalheroes.test", "admin", "Demo Admin"), custId = await user("customer@digitalheroes.test", "customer", "Demo Customer");
  const { count } = await sb.from("orders").select("id", { count: "exact", head: true }).eq("customer_id", custId);
  if (!count) {
    const { data: p } = await sb.from("products").select("*").eq("slug", "race-bibs").single(); if (!p) throw new Error("Run seed.sql first");
    const sel = { width_mm: 150, height_mm: 100, material: "tyvek", quantity: 100 }, q = quote(p, sel); if (!q.ok) throw new Error(q.error);
    const design = { elements: [{ id: "n", type: "text", x: 75, y: 50, w: 110, h: 40, rot: 0, text: "{{number}}", font: "Sans", size: 60, fit: true, minSize: 12, color: "#111111", tracking: 0 }] };
    const { data: d } = await sb.from("saved_designs").insert({ customer_id: custId, product_id: p.id, name: "Spring 10K bib", canvas_json: design, config: sel }).select("id").single();
    const { data: c } = await sb.from("configurations").insert({ product_id: p.id, ...sel, orientation: "landscape" }).select("id").single();
    const tax = Math.round((q.total - q.total / (1 + p.tax_rate / 100)) * 100) / 100;
    const { data: o } = await sb.from("orders").insert({ customer_id: custId, status: "proof", subtotal: q.total - tax, tax, total: q.total }).select("id").single();
    await sb.from("order_items").insert({ order_id: o!.id, product_id: p.id, configuration_id: c!.id, design_id: d!.id, unit_price: q.unitPrice, discount_pct: q.discountPct, line_total: q.total });
    await sb.from("payments").insert({ order_id: o!.id, provider: "demo", amount: q.total, status: "pending" });
    const png = await sharp(Buffer.from(renderSvg(design as any, { W: 150, H: 100, bleed: Number(p.bleed_mm), area: p.print_area, vars: { number: "1001" }, px: 900 }))).png().toBuffer();
    await sb.storage.from("proofs").upload(`${o!.id}/v1.png`, png, { contentType: "image/png", upsert: true });
    await sb.from("proof_versions").insert({ order_id: o!.id, version: 1, file_path: `${o!.id}/v1.png`, notes: "First proof. Please check spelling and layout.", created_by: adminId });
    console.log("Created demo order with proof v1 awaiting approval.");
  }
  console.log(`\nAdmin:    admin@digitalheroes.test / ${password}\nCustomer: customer@digitalheroes.test / ${password}\n(Change or delete these accounts before real use.)`);
})().catch((e) => { console.error(e); process.exit(1); });

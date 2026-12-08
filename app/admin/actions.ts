"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, STAGES } from "@/lib/admin";
import { parseCsv } from "@/lib/csv";
import { notify } from "@/lib/notify";
import { renderPrintFiles, outputName } from "@/lib/print";
const back = (path: string, err: string): never => redirect(`${path}?err=${encodeURIComponent(err)}`);

// Move a job one stage forward/back. PRODUCTION is blocked until a proof has been approved (files unlocked).
export async function advanceOrder(fd: FormData) {
  const { sb } = await requireAdmin(); const id = String(fd.get("order_id")), to = String(fd.get("to")), path = `/admin/orders/${id}`;
  const { data: o } = await sb.from("orders").select("status, customer_id, order_no, production_jobs(files_unlocked)").eq("id", id).single();
  if (!o || !STAGES.includes(to as any)) return back(path, "Invalid stage.");
  const diff = STAGES.indexOf(to as any) - STAGES.indexOf(o.status);
  if (Math.abs(diff) !== 1) return back(path, "Move one stage at a time.");
  const pj: any = Array.isArray(o.production_jobs) ? o.production_jobs[0] : o.production_jobs;
  if (to === "production" && !pj?.files_unlocked) return back(path, "Cannot start production: no approved proof yet.");
  await sb.from("orders").update({ status: to, updated_at: new Date().toISOString() }).eq("id", id);
  if (to === "production" || to === "completed") await notify(sb, o.customer_id, id, "status", to === "completed" ? `Order #${o.order_no} is completed.` : `Order #${o.order_no} is now in production.`);
  revalidatePath(path); redirect(path);
}
export async function archiveOrder(fd: FormData) {
  const { sb } = await requireAdmin(); const id = String(fd.get("order_id")), archive = fd.get("archive") === "1", path = `/admin/orders/${id}`;
  const { data: o } = await sb.from("orders").select("status").eq("id", id).single();
  if (archive && o?.status !== "completed") return back(path, "Only completed orders can be archived.");
  await sb.from("orders").update({ archived: archive }).eq("id", id); redirect(path);
}
// Upload proof vN: stores the file, supersedes the previous pending proof, notifies the customer.
export async function uploadProof(fd: FormData) {
  const { sb, user } = await requireAdmin(); const id = String(fd.get("order_id")), path = `/admin/orders/${id}`;
  const file = fd.get("file") as File | null;
  if (!file || !file.size) return back(path, "Choose a proof file.");
  if (!["image/png", "image/jpeg", "application/pdf"].includes(file.type)) return back(path, "Proofs must be PNG, JPG or PDF.");
  if (file.size > 10 * 1024 * 1024) return back(path, "File is larger than 10 MB.");
  const { data: o } = await sb.from("orders").select("customer_id").eq("id", id).single();
  if (!o) return back(path, "Order not found.");
  const { data: last } = await sb.from("proof_versions").select("version").eq("order_id", id).order("version", { ascending: false }).limit(1);
  const version = (last?.[0]?.version ?? 0) + 1, ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
  const file_path = `${id}/v${version}.${ext}`;
  const up = await sb.storage.from("proofs").upload(file_path, file, { contentType: file.type });
  if (up.error) return back(path, "Upload failed: " + up.error.message);
  await sb.from("proof_versions").update({ status: "superseded" }).eq("order_id", id).eq("status", "pending");
  const { error } = await sb.from("proof_versions").insert({ order_id: id, version, file_path, notes: String(fd.get("notes") || "").slice(0, 500) || null, created_by: user.id });
  if (error) return back(path, "Could not save the proof version.");
  await sb.from("orders").update({ status: "proof", updated_at: new Date().toISOString() }).eq("id", id);
  await notify(sb, o.customer_id, id, "proof_ready", `Proof v${version} is ready for your review.`);
  revalidatePath(path); redirect(path);
}
export async function updateProduct(fd: FormData) {
  const { sb } = await requireAdmin(); const id = String(fd.get("id")), path = "/admin/products", n = (k: string) => Number(fd.get(k));
  let materials: any, tiers: any;
  try { materials = JSON.parse(String(fd.get("materials"))); tiers = JSON.parse(String(fd.get("tiers"))); } catch { return back(path, "Materials / tiers must be valid JSON."); }
  if (!Array.isArray(materials) || !materials.length || !materials.every((m) => m.key && m.label && m.multiplier > 0)) return back(path, "Each material needs key, label and multiplier > 0.");
  if (!Array.isArray(tiers) || !tiers.every((t) => Number.isInteger(t.min_qty) && t.min_qty > 0 && t.pct >= 0 && t.pct <= 90)) return back(path, "Each tier needs whole min_qty > 0 and pct 0–90.");
  if (!(n("rate") > 0) || n("min_price") < 0 || n("setup") < 0 || n("tax") < 0 || n("tax") > 50) return back(path, "Check rate, minimum price, setup fee and tax.");
  const { error } = await sb.from("products").update({ name: String(fd.get("name")).trim(), description: String(fd.get("description")), base_rate_per_sqcm: n("rate"), min_unit_price: n("min_price"), setup_fee: n("setup"), tax_rate: n("tax"), materials, discount_tiers: tiers, active: fd.get("active") === "on" }).eq("id", id);
  if (error) return back(path, "Could not save the product.");
  revalidatePath(path); revalidatePath("/"); redirect(path);
}

// Generates print-ready PDF + PNG on the server. Blocked until a proof is approved. With a CSV, makes one file pair per row.
export async function generatePrintFiles(fd: FormData) {
  const { sb } = await requireAdmin(); const id = String(fd.get("order_id")), path = `/admin/orders/${id}`;
  const { data: o } = await sb.from("orders").select("order_no, production_jobs(files_unlocked, files), order_items(products(slug,bleed_mm,dpi,print_area), saved_designs:design_id(canvas_json), configurations(width_mm,height_mm))").eq("id", id).single();
  if (!o) return back(path, "Order not found.");
  const pj: any = Array.isArray(o.production_jobs) ? o.production_jobs[0] : o.production_jobs;
  if (!pj?.files_unlocked) return back(path, "Locked: the customer has not approved a proof yet.");
  const item: any = (o.order_items as any[]).find((i) => i.saved_designs?.canvas_json?.elements?.length);
  if (!item) return back(path, "No in-browser design on this order (customer may have uploaded finished artwork).");
  let rows: Record<string, string>[] | null = null; const csv = fd.get("csv") as File | null;
  if (csv && csv.size) {
    if (csv.size > 2 * 1024 * 1024) return back(path, "CSV is larger than 2 MB.");
    rows = parseCsv(await csv.text()); if (!rows.length) return back(path, "CSV has no data rows.");
    if (rows.length > 200) return back(path, "CSV has more than 200 rows; split it into batches.");
  }
  const p = { W: item.configurations.width_mm, H: item.configurations.height_mm, bleed: Number(item.products.bleed_mm), dpi: item.products.dpi, area: item.products.print_area };
  const dir = outputName(o.order_no, item.products.slug), made: { path: string; name: string }[] = [];
  try {
    for (const [n, vars] of (rows ?? [undefined]).entries()) {
      const { png, pdf } = await renderPrintFiles(item.saved_designs.canvas_json, p, vars);
      const base = rows ? `${dir}_${String(n + 1).padStart(4, "0")}` : dir;
      for (const [ext, buf, type] of [["pdf", pdf, "application/pdf"], ["png", png, "image/png"]] as const) {
        const file = `${base}.${ext}`, up = await sb.storage.from("production").upload(`${id}/${dir}/${file}`, buf, { contentType: type, upsert: true });
        if (up.error) throw up.error; made.push({ path: `${id}/${dir}/${file}`, name: file });
      }
    }
  } catch { return back(path, "Print file generation failed. Nothing was marked complete; try again."); }
  await sb.from("production_jobs").update({ files: made, output_dir: dir, updated_at: new Date().toISOString() }).eq("order_id", id);
  revalidatePath(path); redirect(path);
}

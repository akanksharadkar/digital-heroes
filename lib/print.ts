import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { Design, Area, renderSvg } from "./designer";
// Server-side print output: SVG -> high-res PNG (sharp), then PNG placed on a PDF page at true physical size incl. bleed.
export async function renderPrintFiles(d: Design, p: { W: number; H: number; bleed: number; dpi: number; area: Area }, vars?: Record<string, string>) {
  const px = Math.min(12000, Math.round(((p.W + 2 * p.bleed) / 25.4) * p.dpi));
  const png = await sharp(Buffer.from(renderSvg(d, { ...p, vars, px }))).png().toBuffer();
  const pdf = await PDFDocument.create(), mm = 72 / 25.4;
  const page = pdf.addPage([(p.W + 2 * p.bleed) * mm, (p.H + 2 * p.bleed) * mm]);
  page.drawImage(await pdf.embedPng(png), { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  return { png, pdf: Buffer.from(await pdf.save()) };
}
// Output naming: OrderID_ProductType_Date_Output
export const outputName = (orderNo: number, slug: string, d = new Date()) => `DH-${String(orderNo).padStart(6, "0")}_${slug}_${d.toISOString().slice(0, 10).replace(/-/g, "")}_Output`;

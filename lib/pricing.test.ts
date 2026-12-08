import assert from "node:assert/strict";
import { quote, PricedProduct } from "./pricing";
const p: PricedProduct = { min_w_mm: 20, max_w_mm: 300, min_h_mm: 20, max_h_mm: 300,
  materials: [{ key: "vinyl", label: "Vinyl", multiplier: 1 }, { key: "foil", label: "Foil", multiplier: 1.5 }],
  base_rate_per_sqcm: 0.05, min_unit_price: 2, setup_fee: 100,
  discount_tiers: [{ min_qty: 100, pct: 10 }, { min_qty: 500, pct: 20 }], tax_rate: 18 };
const q = (o: object) => quote(p, { width_mm: 100, height_mm: 50, material: "vinyl", quantity: 10, ...o });
let r: any = q({}); // area 50cm2 * .05 = 2.5
assert.equal(r.unitPrice, 2.5); assert.equal(r.total, 125); assert.equal(r.discountPct, 0); assert.equal(r.nextTier.min_qty, 100);
r = q({ quantity: 99 }); assert.equal(r.discountPct, 0);
r = q({ quantity: 100 }); assert.equal(r.discountPct, 10); assert.equal(r.unitPrice, 2.25); assert.equal(r.total, 325);
r = q({ quantity: 500 }); assert.equal(r.discountPct, 20); assert.equal(r.nextTier, null);
r = q({ material: "foil" }); assert.equal(r.unitPrice, 3.75);
r = q({ width_mm: 20, height_mm: 20 }); assert.equal(r.unitBase, 2); // minimum unit price floor
assert.equal(q({ width_mm: 301 }).ok, false); assert.equal(q({ quantity: 0 }).ok, false);
assert.equal(q({ quantity: 1.5 }).ok, false); assert.equal(q({ material: "gold" }).ok, false);
console.log("pricing: all tests passed");

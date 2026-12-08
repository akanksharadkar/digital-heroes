"use client";
// Cart lives in the browser; prices are always re-computed on the server at checkout.
export type CartItem = { id: string; slug: string; name: string; width_mm: number; height_mm: number; material: string; orientation: string; quantity: number; design_id?: string };
const KEY = "dh_cart";
export const getCart = (): CartItem[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
export const setCart = (c: CartItem[]) => { localStorage.setItem(KEY, JSON.stringify(c)); window.dispatchEvent(new Event("cart")); };
export const addToCart = (i: Omit<CartItem, "id">) => setCart([...getCart(), { ...i, id: crypto.randomUUID() }]);

import { round2 } from "./pricing";

type PricedItem = { product: { price: number; oldPrice?: number }; qty: number };

/** Preços do catálogo já estão descontados; a economia é apenas demonstrada. */
export function cartPriceSummary(items: PricedItem[]) {
  const subtotal = round2(items.reduce((sum, { product, qty }) => sum + product.price * qty, 0));
  const originalSubtotal = round2(items.reduce((sum, { product, qty }) =>
    sum + Math.max(product.price, product.oldPrice ?? product.price) * qty, 0));
  return { subtotal, originalSubtotal, productDiscount: round2(originalSubtotal - subtotal) };
}
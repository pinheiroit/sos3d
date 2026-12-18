import { cartPriceSummary } from "./cart-pricing";
import { paymentDiscountPercent, quoteFor, round2, shippingFor, type PricingRules, type Quote } from "./pricing";

/** Demonstrates discounts without applying the catalog promotion a second time. */
export function telesalesPriceSummary(
  items: { product: { price: number; oldPrice?: number; installments?: Quote[] }; qty: number }[],
  paymentMethod: string,
  months: number,
  rules: PricingRules,
) {
  const base = cartPriceSummary(items);
  const chargedSubtotal = paymentMethod === "cartao"
    ? round2(items.reduce((sum, { product, qty }) => sum + quoteFor(product, months, rules).total * qty, 0))
    : base.subtotal;
  const paymentDiscount = round2(chargedSubtotal * paymentDiscountPercent(paymentMethod, rules) / 100);
  const shipping = items.length ? shippingFor(chargedSubtotal, rules) : 0;
  return {
    originalSubtotal: base.originalSubtotal,
    productDiscount: base.productDiscount,
    paymentDiscount,
    totalDiscount: round2(base.productDiscount + paymentDiscount),
    subtotal: round2(base.subtotal - paymentDiscount),
    installmentAdjustment: round2(chargedSubtotal - base.subtotal),
    shipping,
    total: round2(chargedSubtotal + shipping - paymentDiscount),
  };
}
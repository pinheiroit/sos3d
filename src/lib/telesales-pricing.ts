import { cartPriceSummary } from "./cart-pricing";
import { paymentDiscountPercent, quoteFor, round2, shippingFor, type PricingRules, type Quote } from "./pricing";

/** The operator may only discount the remaining merchandise amount, never shipping. */
export function telesalesManualDiscount(subtotal: number, paymentDiscount: number, rules: PricingRules, requested: number) {
  const remaining = Math.max(0, round2(subtotal - paymentDiscount));
  const maxAmount = round2(remaining * rules.telesalesMaxDiscountPercent / 100);
  const error = !Number.isFinite(requested) || requested < 0 || requested !== round2(requested)
    ? "Informe um desconto válido em reais, com até duas casas decimais."
    : requested > maxAmount
      ? "O desconto do operador excede o limite definido em Regras de preço."
      : null;
  return { amount: error ? 0 : requested, maxAmount, error };
}

/** Demonstrates discounts without applying the catalog promotion a second time. */
export function telesalesPriceSummary(
  items: { product: { price: number; oldPrice?: number; installments?: Quote[] }; qty: number }[],
  paymentMethod: string,
  months: number,
  rules: PricingRules,
  requestedDiscount = 0,
) {
  const base = cartPriceSummary(items);
  const chargedSubtotal = paymentMethod === "cartao"
    ? round2(items.reduce((sum, { product, qty }) => sum + quoteFor(product, months, rules).total * qty, 0))
    : base.subtotal;
  const paymentDiscount = round2(chargedSubtotal * paymentDiscountPercent(paymentMethod, rules) / 100);
  const manual = telesalesManualDiscount(chargedSubtotal, paymentDiscount, rules, requestedDiscount);
  const shipping = items.length ? shippingFor(chargedSubtotal, rules) : 0;
  return {
    originalSubtotal: base.originalSubtotal,
    productDiscount: base.productDiscount,
    paymentDiscount,
    manualDiscount: manual.amount,
    maxManualDiscount: manual.maxAmount,
    discountError: manual.error,
    totalDiscount: round2(base.productDiscount + paymentDiscount + manual.amount),
    subtotal: round2(base.subtotal - paymentDiscount - manual.amount),
    installmentAdjustment: round2(chargedSubtotal - base.subtotal),
    shipping,
    total: round2(chargedSubtotal + shipping - paymentDiscount - manual.amount),
  };
}
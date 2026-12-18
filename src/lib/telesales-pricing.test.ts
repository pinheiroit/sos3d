import { describe, expect, it } from "vitest";
import { applyCatalogPromotion, defaultPricingRules, normalizeRules } from "./pricing";
import { telesalesManualDiscount, telesalesPriceSummary } from "./telesales-pricing";

const rules = { ...defaultPricingRules, flatShipping: 0, promos: [
  { id: "natal", label: "Natal", scope: "category" as const, target: "filamentos", percent: 10, active: true },
  { id: "geral", label: "Geral", scope: "all" as const, target: "", percent: 5, active: true },
] };
const raw = { slug: "pla", brand: "SUNLU", category: "filamentos", price: 135 };
const product = applyCatalogPromotion(raw, rules);

describe("resumo de preços das Televendas", () => {
  it("respeita a primeira promoção e mostra original, desconto total e subtotal sem desconto duplo", () => {
    expect(product).toMatchObject({ oldPrice: 135, price: 121.5, promotion: { percent: 10 } });
    expect(telesalesPriceSummary([{ product, qty: 2 }], "pix", 1, rules))
      .toMatchObject({ originalSubtotal: 270, productDiscount: 27, totalDiscount: 27, subtotal: 243, total: 243 });
  });
  it("não inventa desconto em produtos fora da promoção e atualiza a quantidade", () => {
    const onlyFilaments = { ...rules, promos: rules.promos.slice(0, 1) };
    const printer = applyCatalogPromotion({ ...raw, category: "impressoras", price: 200 }, onlyFilaments);
    expect(telesalesPriceSummary([{ product, qty: 3 }, { product: printer, qty: 1 }], "pix", 1, onlyFilaments))
      .toMatchObject({ originalSubtotal: 605, totalDiscount: 40.5, subtotal: 564.5, total: 564.5 });
  });
  it("demonstra o desconto da forma de pagamento no total sem reaplicar a promoção", () => {
    expect(telesalesPriceSummary([{ product, qty: 2 }], "pix", 1, { ...rules, pixDiscountPercent: 5 }))
      .toMatchObject({ originalSubtotal: 270, productDiscount: 27, paymentDiscount: 12.15, totalDiscount: 39.15, subtotal: 230.85, total: 230.85 });
  });
  it("separa taxa do cartão e frete do desconto e reproduz o total do fechamento", () => {
    expect(telesalesPriceSummary([{ product, qty: 2 }], "cartao", 2, { ...rules, flatShipping: 20, installmentFees: [{ months: 2, percent: 10 }] }))
      .toMatchObject({ originalSubtotal: 270, totalDiscount: 27, subtotal: 243, installmentAdjustment: 24.3, shipping: 20, total: 287.3 });
  });
  it("respeita a tabela própria de parcelamento e zera o resumo ao remover todos os itens", () => {
    expect(telesalesPriceSummary([{ product: { ...product, installments: [{ months: 2, installment: 65, total: 130 }] }, qty: 2 }], "cartao", 2, rules))
      .toMatchObject({ installmentAdjustment: 17, total: 260 });
    expect(telesalesPriceSummary([], "pix", 1, rules)).toMatchObject({ originalSubtotal: 0, totalDiscount: 0, shipping: 0, total: 0 });
  });
  it("soma o desconto do operador ao total e reduz a venda uma única vez", () => {
    expect(telesalesPriceSummary([{ product, qty: 2 }], "pix", 1, { ...rules, telesalesMaxDiscountPercent: 10 }, 20))
      .toMatchObject({ productDiscount: 27, manualDiscount: 20, totalDiscount: 47, subtotal: 223, total: 223, maxManualDiscount: 24.3, discountError: null });
  });
  it("permite exatamente o limite e bloqueia um centavo acima", () => {
    const r = { ...rules, telesalesMaxDiscountPercent: 10 };
    expect(telesalesManualDiscount(243, 0, r, 24.3)).toEqual({ amount: 24.3, maxAmount: 24.3, error: null });
    expect(telesalesManualDiscount(243, 0, r, 24.31)).toMatchObject({ amount: 0, error: "O desconto do operador excede o limite definido em Regras de preço." });
  });
  it("calcula o limite após promoção e pagamento e não inclui frete", () => {
    const summary = telesalesPriceSummary([{ product, qty: 2 }], "pix", 1, { ...rules, pixDiscountPercent: 5, flatShipping: 79, telesalesMaxDiscountPercent: 10 }, 23.09);
    expect(summary).toMatchObject({ paymentDiscount: 12.15, maxManualDiscount: 23.09, manualDiscount: 23.09, totalDiscount: 62.24, subtotal: 207.76, shipping: 79, total: 286.76 });
  });
  it("mantém bloqueado por padrão, sem mudar as regras salvas antigas", () => {
    expect(normalizeRules({}).telesalesMaxDiscountPercent).toBe(0);
    expect(telesalesManualDiscount(243, 0, rules, 1).error).not.toBeNull();
    expect(telesalesManualDiscount(243, 0, rules, 0).error).toBeNull();
  });
  it("rejeita valores negativos, inválidos e frações de centavo", () => {
    for (const amount of [-1, NaN, Infinity, 1.001]) {
      expect(telesalesManualDiscount(243, 0, { ...rules, telesalesMaxDiscountPercent: 10 }, amount))
        .toMatchObject({ amount: 0, error: "Informe um desconto válido em reais, com até duas casas decimais." });
    }
  });
  it("revalida quando a quantidade ou o limite muda e não faz desconto sobre venda vazia", () => {
    const r = { ...rules, telesalesMaxDiscountPercent: 10 };
    expect(telesalesPriceSummary([{ product, qty: 2 }], "pix", 1, r, 20).discountError).toBeNull();
    expect(telesalesPriceSummary([{ product, qty: 1 }], "pix", 1, r, 20).discountError).not.toBeNull();
    expect(telesalesManualDiscount(243, 0, { ...r, telesalesMaxDiscountPercent: 5 }, 20).error).not.toBeNull();
    expect(telesalesPriceSummary([], "pix", 1, r, 1)).toMatchObject({ manualDiscount: 0, total: 0 });
  });
});
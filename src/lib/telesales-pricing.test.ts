import { describe, expect, it } from "vitest";
import { applyCatalogPromotion, defaultPricingRules } from "./pricing";
import { telesalesPriceSummary } from "./telesales-pricing";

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
});
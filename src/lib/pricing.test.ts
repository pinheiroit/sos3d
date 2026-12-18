import { describe, expect, it } from "vitest";
import { defaultPricingRules, effectivePrice, promoFor, promoPercentFor, type PromoRule } from "./pricing";

const SUNLU = "95657411-48d0-46a3-bec8-4ceff0ddb905";
const promo = (p: Partial<PromoRule> & Pick<PromoRule, "id" | "scope" | "percent">): PromoRule => ({
  label: p.id,
  target: "",
  active: true,
  ...p,
});
const rules = (promos: PromoRule[]) => ({ ...defaultPricingRules, promos });
const filament = { slug: "pla-preto-sunlu", category: "filamentos", brand: "SUNLU", brandId: SUNLU, price: 100 };

describe("promoções por marca e ordem de prioridade", () => {
  it("aplica o desconto da marca vinculada ao produto", () => {
    const r = rules([promo({ id: "marca", scope: "brand", target: SUNLU, percent: 15 })]);
    expect(promoPercentFor(filament, r)).toBe(15);
    expect(effectivePrice(filament, r)).toBe(85);
    expect(promoPercentFor({ ...filament, brand: "Voolt 3D", brandId: "outra" }, r)).toBe(0);
  });

  it("não soma promoções: vale só a primeira da ordem", () => {
    const natal = promo({ id: "natal", scope: "category", target: "filamentos", percent: 10 });
    const marca = promo({ id: "marca", scope: "brand", target: SUNLU, percent: 15 });
    expect(promoPercentFor(filament, rules([natal, marca]))).toBe(10);
    expect(promoFor(filament, rules([natal, marca]))?.id).toBe("natal");
    expect(promoPercentFor(filament, rules([marca, natal]))).toBe(15);
    expect(effectivePrice(filament, rules([marca, natal]))).toBe(85);
  });

  it("pula regras inativas ou que não servem ao produto e usa a próxima", () => {
    const r = rules([
      promo({ id: "off", scope: "brand", target: SUNLU, percent: 30, active: false }),
      promo({ id: "outra-marca", scope: "brand", target: "outra", percent: 25 }),
      promo({ id: "geral", scope: "all", percent: 5 }),
    ]);
    expect(promoFor(filament, r)?.id).toBe("geral");
  });

  it("regra de marca sem marca escolhida não vale para ninguém", () => {
    const r = rules([promo({ id: "vazia", scope: "brand", target: "", percent: 20 })]);
    expect(promoPercentFor({ ...filament, brand: "", brandId: null }, r)).toBe(0);
    expect(promoPercentFor(filament, r)).toBe(0);
  });
});

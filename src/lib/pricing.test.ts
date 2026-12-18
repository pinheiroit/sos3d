import { describe, expect, it } from "vitest";
import { applyCatalogPromotion, defaultPricingRules, effectivePrice, productFeatureBadge, promoFor, promoPercentFor, type PromoRule } from "./pricing";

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
  it("identifica a promoção nos filamentos elegíveis e não nas impressoras", () => {
    const r = rules([promo({ id: "natal", label: "Promoção de Natal", scope: "category", target: "filamentos", percent: 10 })]);
    expect(applyCatalogPromotion(filament, r)).toMatchObject({ price: 90, oldPrice: 100, promotion: { label: "Promoção de Natal", percent: 10 } });
    expect(applyCatalogPromotion({ ...filament, category: "impressoras" }, r).promotion).toBeUndefined();
    expect(applyCatalogPromotion(filament, rules([])).promotion).toBeUndefined();
  });

  it("não usa texto antigo como selo de promoção e preserva as características", () => {
    expect(productFeatureBadge("Promoção de Natal")).toBeUndefined();
    expect(productFeatureBadge("FOSCO")).toBe("FOSCO");
  });

  it("usa a base real dos 10% como preço original, não um preço histórico", () => {
    const r = rules([promo({ id: "natal", scope: "category", target: "filamentos", percent: 10 })]);
    expect(applyCatalogPromotion({ ...filament, price: 135, oldPrice: 140 }, r))
      .toMatchObject({ oldPrice: 135, price: 121.5, promotion: { percent: 10 } });
  });

  it("aplica a promoção somente aos produtos selecionados, sem acumular com a marca", () => {
    const selected = promo({ id: "produtos", scope: "product", productSlugs: [filament.slug, "pla-branco"], percent: 12 });
    const r = rules([selected, promo({ id: "marca", scope: "brand", target: SUNLU, percent: 20 })]);
    expect(effectivePrice(filament, r)).toBe(88);
    expect(promoPercentFor({ ...filament, slug: "pla-branco" }, r)).toBe(12);
    expect(promoPercentFor({ ...filament, slug: "pla-verde" }, r)).toBe(20);
  });

  it("preserva a promoção antiga por slug e não aplica uma seleção vazia", () => {
    const legacy = promo({ id: "antiga", scope: "product", target: filament.slug, percent: 10 });
    expect(promoPercentFor(filament, rules([legacy]))).toBe(10);
    expect(promoPercentFor(filament, rules([{ ...legacy, productSlugs: [] }]))).toBe(0);
  });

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

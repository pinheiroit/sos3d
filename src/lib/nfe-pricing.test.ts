import { describe, expect, it } from "vitest";
import { nfeMargin, nfeSalePriceSchema } from "./nfe-pricing";

describe("precificação na entrada NF-e", () => {
  it("calcula a margem sobre a venda e recalcula ao mudar o preço", () => {
    expect(nfeMargin(60, 100)).toEqual({ profit: 40, percent: 40 });
    expect(nfeMargin(60, 120)).toEqual({ profit: 60, percent: 50 });
  });
  it("indica prejuízo abaixo do custo", () => {
    expect(nfeMargin(100, 80)).toEqual({ profit: -20, percent: -25 });
  });
  it("não divide por zero", () => {
    expect(nfeMargin(60, 0)).toEqual({ profit: -60, percent: null });
  });
  it("aceita preços válidos e rejeita negativos e não finitos", () => {
    expect(nfeSalePriceSchema.parse(125.9)).toBe(125.9);
    expect(nfeSalePriceSchema.safeParse(-1).success).toBe(false);
    expect(nfeSalePriceSchema.safeParse(Infinity).success).toBe(false);
    expect(nfeSalePriceSchema.safeParse(NaN).success).toBe(false);
  });
});
import { describe, expect, it } from "vitest";
import { cartPriceSummary } from "./cart-pricing";

describe("economia demonstrada no carrinho", () => {
  it("mostra os 10% obtidos sem descontar novamente o subtotal", () => {
    expect(cartPriceSummary([{ product: { oldPrice: 135, price: 121.5 }, qty: 2 }]))
      .toEqual({ originalSubtotal: 270, productDiscount: 27, subtotal: 243 });
  });
  it("soma apenas a economia dos itens com desconto em um carrinho misto", () => {
    expect(cartPriceSummary([
      { product: { oldPrice: 120, price: 108 }, qty: 3 },
      { product: { price: 180 }, qty: 1 },
    ])).toEqual({ originalSubtotal: 540, productDiscount: 36, subtotal: 504 });
  });
  it("não inventa desconto em itens sem promoção ou com preço antigo menor", () => {
    expect(cartPriceSummary([{ product: { price: 100, oldPrice: 90 }, qty: 1 }]))
      .toEqual({ originalSubtotal: 100, productDiscount: 0, subtotal: 100 });
    expect(cartPriceSummary([])).toEqual({ originalSubtotal: 0, productDiscount: 0, subtotal: 0 });
  });
  it("atualiza a economia pela quantidade e mantém valores em centavos", () => {
    expect(cartPriceSummary([{ product: { oldPrice: 99.9, price: 89.91 }, qty: 3 }]))
      .toEqual({ originalSubtotal: 299.7, productDiscount: 29.97, subtotal: 269.73 });
  });
});
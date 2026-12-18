import { describe, expect, it } from "vitest";
import { consignmentProductPricing, priceConsignmentShipmentItems, type ConsignmentCatalogProduct } from "./consignment-pricing";
import { normalizeRules } from "./pricing";
import { lineTotal } from "./consignment";

const product: ConsignmentCatalogProduct = {
  id: "produto-1",
  slug: "pla-preto",
  name: "PLA Preto",
  brand: "SOS.3D",
  category: "filamentos",
  price: 100,
  stock: 20,
};

const items = [{ productId: "produto-1", qty: 2, lot: "", serial: "" }];

describe("Consignação: preço automático da loja e Televendas", () => {
  it("usa o preço de venda do catálogo sem pedir fornecimento ao operador", () => {
    const priced = priceConsignmentShipmentItems(items, [product], normalizeRules({}));
    expect(priced[0]).toMatchObject({ price: 100, suggestedPrice: 100, qty: 2 });
  });

  it("aplica a mesma promoção do catálogo e conserva o preço original para exibição", () => {
    const rules = normalizeRules({
      promos: [{ id: "natal", label: "Promoção de Natal", scope: "category", target: "filamentos", percent: 10, active: true }],
    });
    const pricing = consignmentProductPricing(product, rules);
    const priced = priceConsignmentShipmentItems(items, [product], rules);
    expect(pricing).toEqual({ originalPrice: 100, price: 90, promotion: { label: "Promoção de Natal", percent: 10 } });
    expect(priced[0]?.price).toBe(90);
    expect(lineTotal(items[0]?.qty ?? 0, priced[0]?.price ?? 0)).toBe(180);
  });

  it("não aceita um preço manual enviado junto com o item", () => {
    const forgedItems = [{ ...items[0]!, price: 1, suggestedPrice: 1 }];
    const priced = priceConsignmentShipmentItems(forgedItems, [product], normalizeRules({}));
    expect(priced[0]?.price).toBe(100);
    expect(priced[0]?.suggestedPrice).toBe(100);
  });

  it("bloqueia produto fora do catálogo ou sem preço válido", () => {
    expect(() => priceConsignmentShipmentItems(items, [], normalizeRules({}))).toThrow("Produto indisponível");
    expect(() => priceConsignmentShipmentItems(items, [{ ...product, price: 0 }], normalizeRules({}))).toThrow("sem um preço de venda válido");
  });
});

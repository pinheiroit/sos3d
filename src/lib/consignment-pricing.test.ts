import { describe, expect, it } from "vitest";
import { consignmentProductPricing, priceConsignmentShipmentItems, type ConsignmentCatalogProduct } from "./consignment-pricing";
import { applyCatalogPromotion, normalizeRules } from "./pricing";
import { lineTotal } from "./consignment";

const product: ConsignmentCatalogProduct = {
  id: "produto-1",
  name: "PLA Preto",
  price: 100,
  stock: 20,
};

const items = [{ productId: "produto-1", qty: 2, lot: "", serial: "" }];

describe("Consignação: preço normal do produto", () => {
  it("usa o preço de venda do cadastro sem pedir fornecimento ao operador", () => {
    const priced = priceConsignmentShipmentItems(items, [product]);
    expect(priced[0]).toMatchObject({ price: 100, suggestedPrice: 100, qty: 2 });
  });

  it("desconsidera uma promoção ativa das regras de preço", () => {
    const rules = normalizeRules({
      promos: [{ id: "natal", label: "Promoção de Natal", scope: "product", productSlugs: ["pla-preto"], percent: 10, active: true }],
    });
    const promotedProduct = { ...product, slug: "pla-preto", brand: "SOS.3D", category: "filamentos" };
    expect(applyCatalogPromotion(promotedProduct, rules).price).toBe(90);
    expect(consignmentProductPricing(product)).toEqual({ price: 100 });
    const priced = priceConsignmentShipmentItems(items, [product]);
    expect(priced[0]?.price).toBe(100);
    expect(lineTotal(items[0]?.qty ?? 0, priced[0]?.price ?? 0)).toBe(200);
  });

  it("não aceita um preço manual enviado junto com o item", () => {
    const forgedItems = [{ ...items[0]!, price: 1, suggestedPrice: 1 }];
    const priced = priceConsignmentShipmentItems(forgedItems, [product]);
    expect(priced[0]?.price).toBe(100);
    expect(priced[0]?.suggestedPrice).toBe(100);
  });

  it("bloqueia produto fora do catálogo ou sem preço válido", () => {
    expect(() => priceConsignmentShipmentItems(items, [])).toThrow("Produto indisponível");
    expect(() => priceConsignmentShipmentItems(items, [{ ...product, price: 0 }])).toThrow("sem um preço de venda válido");
  });
});

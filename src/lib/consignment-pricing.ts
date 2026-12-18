import { applyCatalogPromotion, normalizeRules, round2, type PricingRules, type PromoProduct } from "./pricing";

export type ConsignmentCatalogProduct = PromoProduct & {
  id: string;
  name: string;
  price: number;
  stock: number;
};

export type ConsignmentShipmentItemInput = {
  productId: string;
  qty: number;
  lot: string;
  serial: string;
};

/** Exibe o mesmo preço final e a mesma promoção usados na loja e nas Televendas. */
export function consignmentProductPricing(product: ConsignmentCatalogProduct, rules: PricingRules) {
  const priced = applyCatalogPromotion(product, normalizeRules(rules));
  return {
    originalPrice: round2(product.price),
    price: round2(priced.price),
    promotion: priced.promotion ?? null,
  };
}

/** O servidor define os dois campos legados do banco; o navegador nunca informa preços. */
export function priceConsignmentShipmentItems(
  items: ConsignmentShipmentItemInput[],
  products: ConsignmentCatalogProduct[],
  rules: PricingRules,
) {
  const normalizedRules = normalizeRules(rules);
  return items.map(item => {
    const product = products.find(candidate => candidate.id === item.productId);
    if (!product) throw new Error("Produto indisponível para consignação.");
    const { price } = consignmentProductPricing(product, normalizedRules);
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`O produto ${product.name} está sem um preço de venda válido.`);
    }
    return { ...item, price, suggestedPrice: price };
  });
}

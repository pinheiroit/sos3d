import { round2 } from "./pricing";

export type ConsignmentCatalogProduct = {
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

/** A consignação usa somente o preço normal do produto, sem promoções. */
export function consignmentProductPricing(product: ConsignmentCatalogProduct) {
  return { price: round2(product.price) };
}

/** O servidor define os dois campos legados do banco; o navegador nunca informa preços. */
export function priceConsignmentShipmentItems(
  items: ConsignmentShipmentItemInput[],
  products: ConsignmentCatalogProduct[],
) {
  return items.map(item => {
    const product = products.find(candidate => candidate.id === item.productId);
    if (!product) throw new Error("Produto indisponível para consignação.");
    const { price } = consignmentProductPricing(product);
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`O produto ${product.name} está sem um preço de venda válido.`);
    }
    return { ...item, price, suggestedPrice: price };
  });
}

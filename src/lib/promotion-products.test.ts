import { describe, expect, it } from "vitest";
import { addPromotionProducts, filterPromotionProducts, type PromotionSelectableProduct } from "./promotion-products";

const products: PromotionSelectableProduct[] = [
  { id: "1", slug: "pla-roxo", name: "PLA Roxo", brand: "SUNLU", category: "filamentos", stock: 3, active: true, price: 100 },
  { id: "2", slug: "pla-preto", name: "PLA Preto", brand: "SUNLU", category: "filamentos", stock: 0, active: false, price: 110 },
  { id: "3", slug: "peca", name: "Peça Roxa", brand: "SOS.3D", category: "acessorios", stock: 2, active: true, price: 20 },
];
const empty = { search: "", brand: "", category: "", availability: "" };

describe("seleção de produtos para promoção", () => {
  it("combina pesquisa sem acentos, marca, categoria e estoque", () => {
    expect(filterPromotionProducts(products, { search: "sunlu pla", brand: "SUNLU", category: "filamentos", availability: "stock" }).map((p) => p.id)).toEqual(["1"]);
    expect(filterPromotionProducts(products, { ...empty, search: "peca" }).map((p) => p.id)).toEqual(["3"]);
    expect(filterPromotionProducts(products, { ...empty, availability: "active" }).map((p) => p.id)).toEqual(["3", "1"]);
  });
  it("seleciona somente resultados e preserva escolhas anteriores sem duplicar", () => {
    const results = filterPromotionProducts(products, { ...empty, brand: "SUNLU" });
    expect(addPromotionProducts(["peca", "pla-roxo"], results)).toEqual(["peca", "pla-roxo", "pla-preto"]);
  });
});
import { describe, expect, it } from "vitest";
import { filterTelesalesProducts } from "./telesales-products";

const products = [
  { name: "PLA Azul", brand: "Marca", slug: "pla-azul", stock: 2 },
  { name: "PLA Verde", brand: "Marca", slug: "pla-verde", stock: 0 },
  { name: "PLA Preto", brand: "Marca", slug: "pla-preto", stock: -1 },
  { name: "PETG Amarelo", brand: "Outra", slug: "petg-amarelo", stock: 3 },
];

describe("filtro de estoque das Televendas", () => {
  it("com a opção marcada retorna somente os resultados com estoque positivo", () => {
    expect(filterTelesalesProducts(products, "pla", true).map((p) => p.slug)).toEqual(["pla-azul"]);
  });
  it("desmarcar a opção volta a exibir todos os resultados do texto", () => {
    expect(filterTelesalesProducts(products, "pla", false)).toEqual(products.slice(0, 3));
  });
  it("combina estoque com pesquisa por nome, marca e identificador sem diferenciar acentos", () => {
    expect(filterTelesalesProducts(products, "MÁRCA", true)).toEqual([products[0]]);
    expect(filterTelesalesProducts(products, "petg-amarelo", true)).toEqual([products[3]]);
    expect(filterTelesalesProducts(products, "verde", true)).toEqual([]);
    expect(filterTelesalesProducts(products, "  ", true)).toEqual([]);
  });
});
export type PromotionSelectableProduct = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  stock: number;
  active: boolean;
  price: number | string;
};

export type PromotionProductFilters = {
  search: string;
  brand: string;
  category: string;
  availability: string;
};

const searchKey = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function filterPromotionProducts(products: PromotionSelectableProduct[], filters: PromotionProductFilters) {
  const terms = searchKey(filters.search).trim().split(/\s+/).filter(Boolean);
  return products.filter((product) => {
    const text = searchKey(`${product.name} ${product.brand} ${product.slug}`);
    return terms.every((term) => text.includes(term))
      && (!filters.brand || product.brand === filters.brand)
      && (!filters.category || product.category === filters.category)
      && (filters.availability !== "stock" || product.stock > 0)
      && (filters.availability !== "active" || product.active);
  }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** Selecionar os resultados preserva produtos escolhidos em outros filtros. */
export function addPromotionProducts(selected: string[], products: PromotionSelectableProduct[]) {
  return [...new Set([...selected, ...products.map((product) => product.slug)])];
}
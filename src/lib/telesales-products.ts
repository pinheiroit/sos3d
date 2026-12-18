type SearchableProduct = { name: string; brand: string; slug: string; stock: number };

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function filterTelesalesProducts<T extends SearchableProduct>(products: T[], search: string, onlyInStock: boolean): T[] {
  const q = normalize(search.trim());
  if (!q) return [];
  return products.filter((p) =>
    (!onlyInStock || p.stock > 0) && normalize(`${p.name} ${p.brand} ${p.slug}`).includes(q),
  );
}
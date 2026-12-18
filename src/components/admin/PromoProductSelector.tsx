import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCategories } from "@/lib/categories";
import { addPromotionProducts, filterPromotionProducts, type PromotionSelectableProduct } from "@/lib/promotion-products";

export function PromoProductSelector({ products, selected, onChange }: {
  products: PromotionSelectableProduct[];
  selected: string[];
  onChange: (slugs: string[]) => void;
}) {
  const { categories, labelOf } = useCategories();
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [availability, setAvailability] = useState("");
  const [onlySelected, setOnlySelected] = useState(false);
  const brands = [...new Set(products.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const filtered = filterPromotionProducts(products, { search, brand, category, availability })
    .filter((p) => !onlySelected || selected.includes(p.slug));
  const selectClass = "h-10 min-w-0 w-full rounded-md border border-input bg-background px-3 text-sm";
  const unknown = selected.filter((slug) => !products.some((p) => p.slug === slug));

  return (
    <section aria-label="Seleção de produtos da promoção" className="space-y-3 rounded-lg bg-muted/30 p-3">
      <div>
        <h4 className="text-sm font-semibold">Produtos participantes da promoção</h4>
        <p className="mt-1 text-xs text-muted-foreground">Marque os produtos que receberão o desconto. Pesquise ou use os filtros para encontrar os itens desejados.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input aria-label="Pesquisar produtos da promoção" placeholder="Nome, marca ou código do produto" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Filtrar marca dos produtos" className={selectClass} value={brand} onChange={(e) => setBrand(e.target.value)}>
          <option value="">Todas as marcas</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select aria-label="Filtrar categoria dos produtos" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <select aria-label="Filtrar disponibilidade dos produtos" className={selectClass} value={availability} onChange={(e) => setAvailability(e.target.value)}>
          <option value="">Todos os produtos</option>
          <option value="stock">Com estoque</option>
          <option value="active">Publicados na loja</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">{selected.length} selecionado(s) · {filtered.length} resultado(s)</span>
        <Button size="sm" variant="outline" disabled={!filtered.length} onClick={() => onChange(addPromotionProducts(selected, filtered))}>Selecionar resultados</Button>
        <Button size="sm" variant="ghost" disabled={!selected.length} onClick={() => onChange([])}>Limpar seleção</Button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlySelected} onChange={(e) => setOnlySelected(e.target.checked)} />Somente selecionados
        </label>
      </div>
      <div className="max-h-72 overflow-y-auto rounded-md border border-border bg-background">
        {filtered.map((product) => (
          <label key={product.id} className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-3 border-b border-border p-3 last:border-0">
            <input type="checkbox" className="mt-1" checked={selected.includes(product.slug)} onChange={(e) => onChange(e.target.checked ? addPromotionProducts(selected, [product]) : selected.filter((slug) => slug !== product.slug))} />
            <span className="min-w-0">
              <span className="block break-words text-sm font-medium">{product.name}</span>
              <span className="block text-xs text-muted-foreground">{product.brand} · {labelOf(product.category)} · Estoque: {product.stock} · {Number(product.price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}{!product.active && " · Não publicado"}</span>
            </span>
          </label>
        ))}
        {!filtered.length && <p className="p-4 text-sm text-muted-foreground">Nenhum produto encontrado com esses filtros.</p>}
      </div>
      {unknown.map((slug) => <div key={slug} className="flex flex-wrap items-center gap-2 text-sm"><span>Produto não listado: {slug}</span><Button size="sm" variant="ghost" onClick={() => onChange(selected.filter((s) => s !== slug))}>Remover {slug}</Button></div>)}
      <p className="text-xs text-muted-foreground">Os filtros ajudam a escolher; o desconto vale somente para os produtos marcados. Alterar filtros não desfaz a seleção.</p>
    </section>
  );
}
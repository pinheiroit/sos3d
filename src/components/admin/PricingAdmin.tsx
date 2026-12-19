import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  defaultPricingRules,
  normalizeRules,
  pricingQueryOptions,
  type PricingRules,
  type PromoRule,
} from "@/lib/pricing";
import { savePricingRules } from "@/lib/pricing.functions";
import { useCategories } from "@/lib/categories";
import { adminListBrands } from "@/lib/site-content.functions";
import { PromoProductSelector } from "./PromoProductSelector";
import type { PromotionSelectableProduct } from "@/lib/promotion-products";

const scopeLabels: Record<PromoRule["scope"], string> = {
  all: "Todos os produtos",
  category: "Categoria",
  brand: "Marca",
  product: "Produtos selecionados",
};

export function PricingAdmin({ products }: { products: PromotionSelectableProduct[] }) {
  const queryClient = useQueryClient();
  const rules = useQuery(pricingQueryOptions);
  const saveRules = useServerFn(savePricingRules);
  const { categories } = useCategories();
  const brandsQuery = useQuery({
    queryKey: ["admin-brands"],
    queryFn: () => adminListBrands(),
    retry: false,
  });
  const brands = ((brandsQuery.data ?? []) as { id: string; name: string }[])
    .map((b) => ({ id: b.id, name: b.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const [state, setState] = useState<PricingRules>(defaultPricingRules);

  useEffect(() => {
    if (rules.data) setState(normalizeRules(rules.data));
  }, [rules.data]);

  const save = useMutation({
    mutationFn: (values: PricingRules) => saveRules({ data: values } as never),
    onSuccess: () => {
      toast.success("Regras de negócio atualizadas");
      void queryClient.invalidateQueries({ queryKey: ["pricing-rules"] });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (e: Error) => toast.error("Erro ao salvar", { description: e.message }),
  });

  function num(v: string) {
    const n = Number(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }

  function updatePromo(id: string, patch: Partial<PromoRule>) {
    setState((s) => ({
      ...s,
      promos: s.promos.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }

  function movePromo(index: number, delta: -1 | 1) {
    setState((s) => {
      const to = index + delta;
      const promos = [...s.promos];
      const current = promos[index];
      const other = promos[to];
      if (!current || !other) return s;
      promos[index] = other;
      promos[to] = current;
      return { ...s, promos };
    });
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Configure aqui os descontos e regras comerciais aplicados em toda a loja, no carrinho e no
        checkout.
      </p>

      <div className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-3">
        <div>
          <Label>Desconto Pix (%)</Label>
          <Input
            className="mt-1"
            inputMode="decimal"
            value={String(state.pixDiscountPercent)}
            onChange={(e) => setState({ ...state, pixDiscountPercent: num(e.target.value) })}
          />
        </div>
        <div>
          <Label>Desconto boleto (%)</Label>
          <Input
            className="mt-1"
            inputMode="decimal"
            value={String(state.boletoDiscountPercent)}
            onChange={(e) => setState({ ...state, boletoDiscountPercent: num(e.target.value) })}
          />
        </div>
        <div>
          <Label>Desconto cartão (%)</Label>
          <Input
            className="mt-1"
            inputMode="decimal"
            value={String(state.cardDiscountPercent)}
            onChange={(e) => setState({ ...state, cardDiscountPercent: num(e.target.value) })}
          />
        </div>
        <div>
          <Label>Frete grátis a partir de (R$)</Label>
          <Input
            className="mt-1"
            inputMode="decimal"
            value={String(state.freeShippingFrom)}
            onChange={(e) => setState({ ...state, freeShippingFrom: num(e.target.value) })}
          />
        </div>
        <div>
          <Label>Valor do frete (R$)</Label>
          <Input
            className="mt-1"
            inputMode="decimal"
            value={String(state.flatShipping)}
            onChange={(e) => setState({ ...state, flatShipping: num(e.target.value) })}
          />
        </div>
        <div>
          <Label>Parcelas padrão (com juros)</Label>
          <Input
            className="mt-1"
            inputMode="numeric"
            value={String(state.defaultInstallments)}
            onChange={(e) =>
              setState({ ...state, defaultInstallments: Math.max(1, Math.round(num(e.target.value))) })
            }
          />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold">Desconto do operador de Televendas</h3>
        <Label htmlFor="telesales-max-discount" className="mt-3 block">Limite de desconto extra nas Televendas (%)</Label>
        <Input id="telesales-max-discount" className="mt-1 max-w-xs" type="number" min={0} max={100} step="0.01"
          value={state.telesalesMaxDiscountPercent}
          onChange={(e) => setState({ ...state, telesalesMaxDiscountPercent: num(e.target.value) })} />
        <p className="mt-2 text-xs text-muted-foreground">Percentual máximo sobre os produtos após promoções e desconto de pagamento, sem frete. O operador informa o desconto em reais no resumo da venda. Zero desativa o desconto extra. Use Salvar regras para aplicar.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold">Orçamentos</h3>
        <Label htmlFor="quote-validity-days" className="mt-3 block">Validade do orçamento (dias)</Label>
        <Input id="quote-validity-days" className="mt-1 max-w-xs" type="number" min={1} max={365} step={1}
          value={state.quoteValidityDays}
          onChange={(e) => setState({ ...state, quoteValidityDays: Math.min(365, Math.max(1, Math.round(num(e.target.value)) || 1)) })} />
        <p className="mt-2 text-xs text-muted-foreground">Quantos dias um orçamento novo fica válido para aprovação, contados da data de emissão. Vale para os próximos orçamentos e para renovações; orçamentos já emitidos mantêm a data impressa. Use Salvar regras para aplicar.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Promoções por escopo</h3>
            <p className="text-xs text-muted-foreground">
              As promoções não se somam: para cada produto vale só a primeira regra ativa da
              lista que servir para ele. Use as setas para definir a ordem de prioridade.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setState((s) => ({
                ...s,
                promos: [
                  ...s.promos,
                  {
                    id: crypto.randomUUID(),
                    label: "Nova promoção",
                    scope: "all",
                    target: "",
                    percent: 0,
                    active: true,
                  },
                ],
              }))
            }
          >
            <Plus /> Nova regra
          </Button>
        </div>

        <div className="mt-4 space-y-3">
          {state.promos.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma promoção cadastrada.</p>
          )}
          {state.promos.map((promo, index) => (
            <div
              key={promo.id}
              data-testid="promo-rule"
              className="grid gap-3 rounded-lg border border-border p-4 md:grid-cols-[auto_1.4fr_1fr_1.2fr_0.7fr_auto_auto] md:items-end"
            >
              <div className="flex items-center gap-1 md:flex-col md:pb-1">
                <span className="text-xs font-semibold text-muted-foreground">
                  Prioridade {index + 1}
                </span>
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    aria-label={`Subir prioridade de ${promo.label}`}
                    disabled={index === 0}
                    onClick={() => movePromo(index, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    aria-label={`Descer prioridade de ${promo.label}`}
                    disabled={index === state.promos.length - 1}
                    onClick={() => movePromo(index, 1)}
                  >
                    <ArrowDown />
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs">Nome</Label>
                <Input
                  className="mt-1"
                  maxLength={120}
                  value={promo.label}
                  onChange={(e) => updatePromo(promo.id, { label: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs">Aplicar em</Label>
                <select
                  aria-label="Aplicar promoção em"
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={promo.scope}
                  onChange={(e) =>
                    updatePromo(promo.id, { scope: e.target.value as PromoRule["scope"], target: "", productSlugs: [] })
                  }
                >
                  {Object.entries(scopeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-xs">Alvo</Label>
                {promo.scope === "category" ? (
                  <select
                    className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={promo.target}
                    onChange={(e) => updatePromo(promo.id, { target: e.target.value })}
                  >
                    <option value="">Selecione…</option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : promo.scope === "brand" ? (
                  <select
                    aria-label="Marca da promoção"
                    className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={brands.some((b) => b.id === promo.target) ? promo.target : ""}
                    onChange={(e) => updatePromo(promo.id, { target: e.target.value })}
                  >
                    <option value="">Selecione a marca…</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                ) : promo.scope === "product" ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {(promo.productSlugs ?? (promo.target ? [promo.target] : [])).length} produto(s) selecionado(s)
                  </p>
                ) : (
                  <Input
                    className="mt-1"
                    disabled={promo.scope === "all"}
                    placeholder="slug-do-produto"
                    value={promo.scope === "all" ? "" : promo.target}
                    onChange={(e) => updatePromo(promo.id, { target: e.target.value })}
                  />
                )}
              </div>
              <div>
                <Label className="text-xs">Desconto (%)</Label>
                <Input
                  className="mt-1"
                  inputMode="decimal"
                  value={String(promo.percent)}
                  onChange={(e) => updatePromo(promo.id, { percent: num(e.target.value) })}
                />
              </div>
              <div className="flex items-center gap-2 pb-2">
                <Switch
                  checked={promo.active}
                  onCheckedChange={(v) => updatePromo(promo.id, { active: v })}
                />
                <span className="text-xs text-muted-foreground">Ativa</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Remover regra"
                onClick={() =>
                  setState((s) => ({ ...s, promos: s.promos.filter((p) => p.id !== promo.id) }))
                }
              >
                <Trash2 />
              </Button>
              {promo.scope === "product" && (
                <div className="min-w-0 md:col-span-7">
                  <PromoProductSelector
                    products={products}
                    selected={promo.productSlugs ?? (promo.target ? [promo.target] : [])}
                    onChange={(productSlugs) => updatePromo(promo.id, { productSlugs, target: "" })}
                  />
                </div>
              )}
              {promo.scope !== "product" && (
                <div className="min-w-0 space-y-2 rounded-lg bg-secondary/40 p-3 md:col-span-7">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-10 max-w-full whitespace-normal text-left"
                    onClick={() => updatePromo(promo.id, { scope: "product", target: "", productSlugs: [] })}
                  >
                    Escolher produtos participantes
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Use esta opção para aplicar o desconto somente nos produtos que você marcar,
                    em vez de todos os produtos deste escopo. Depois clique em Salvar regras.
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <Button
        variant="cta"
        disabled={save.isPending}
        onClick={() => {
          const incomplete = state.promos.find(
            (p) => p.active && p.scope !== "all" && (p.scope === "product"
              ? !(p.productSlugs ?? (p.target ? [p.target] : [])).length
              : !p.target.trim()),
          );
          if (incomplete) {
            toast.error(`Escolha onde aplicar a promoção "${incomplete.label}"`);
            return;
          }
          save.mutate(state);
        }}
      >
        {save.isPending ? "Salvando…" : "Salvar regras"}
      </Button>
    </div>
  );
}

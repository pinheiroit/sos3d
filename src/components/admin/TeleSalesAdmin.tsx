import { CustomerRegistrationDialog, customerToForm, emptyCustomer, type CustomerForm } from "./CustomerRegistrationDialog";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Globe, Headset, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { missingFiscalFields } from "@/lib/customer-fiscal";
import { formatBRL } from "@/lib/catalog";
import { applyCatalogPromotion, normalizeRules, pricingQueryOptions, type PromoProduct, type Quote } from "@/lib/pricing";
import { telesalesPriceSummary } from "@/lib/telesales-pricing";
import { filterTelesalesProducts } from "@/lib/telesales-products";
import {
  createSalesOrder,
  deleteCustomer,
  listCustomers,
  type UnifiedCustomer,
} from "@/lib/admin.functions";
import { saveQuote } from "@/lib/quotes.functions";
import { formatQuoteDate } from "@/lib/quotes";

type ProductOption = PromoProduct & {
  slug: string;
  name: string;
  brand: string;
  price: number;
  oldPrice?: number;
  stock: number;
  active: boolean;
  installments: Quote[];
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function TeleSalesAdmin({ products }: { products: ProductOption[] }) {
  const queryClient = useQueryClient();
  const createSale = useServerFn(createSalesOrder);
  const createQuote = useServerFn(saveQuote);
  const pricing = useQuery(pricingQueryOptions);
  const rules = useMemo(() => normalizeRules(pricing.data), [pricing.data]);
  const pricedProducts = useMemo(
    () => products.map((p) => applyCatalogPromotion(p, rules)),
    [products, rules],
  );
  const customers = useQuery({
    queryKey: ["admin-customers"],
    queryFn: () => listCustomers(),
    retry: false,
  });

  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"todos" | "site" | "televendas">("todos");
  const [form, setForm] = useState<CustomerForm | null>(null);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [productSearch, setProductSearch] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [items, setItems] = useState<{ slug: string; qty: number }[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "boleto" | "cartao">("pix");
  const [installmentMonths, setInstallmentMonths] = useState("1");
  const [status, setStatus] = useState("pendente");
  const [orderNotes, setOrderNotes] = useState("");
  const [manualDiscount, setManualDiscount] = useState("");

  const rows: UnifiedCustomer[] = (customers.data ?? []).filter((customer) => customer.active);
  const counts = useMemo(
    () => ({
      todos: rows.length,
      site: rows.filter((c) => c.source === "site").length,
      televendas: rows.filter((c) => c.source === "televendas").length,
    }),
    [rows],
  );
  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    return rows.filter(
      (c) =>
        (sourceFilter === "todos" || c.source === sourceFilter) &&
        (!q ||
          normalize(`${c.name} ${c.email} ${c.phone} ${c.document} ${c.city}`).includes(q)),
    );
  }, [rows, search, sourceFilter]);

  const selectedCustomer = rows.find((c) => c.key === selectedCustomerId) ?? null;

  const productMatches = useMemo(() => {
    return filterTelesalesProducts(pricedProducts, productSearch, onlyInStock);
  }, [pricedProducts, productSearch, onlyInStock]);

  const cart = items
    .map((i) => ({ ...i, product: pricedProducts.find((p) => p.slug === i.slug) }))
    .filter((i): i is typeof i & { product: ReturnType<typeof applyCatalogPromotion<ProductOption>> } => Boolean(i.product));
  const requestedDiscount = Number(manualDiscount.replace(",", "."));
  const summary = pricing.data ? telesalesPriceSummary(cart, paymentMethod, Number(installmentMonths), rules, requestedDiscount) : null;

  const removeCustomerMutation = useMutation({
    mutationFn: (id: string) => deleteCustomer({ data: { id } } as never),
    onSuccess: () => {
      toast.success("Cliente removido");
      void queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: (e: Error) => toast.error("Erro ao remover", { description: e.message }),
  });

  const createOrderMutation = useMutation({
    mutationFn: (input: unknown) => createSale({ data: input } as never),
    onSuccess: (result: { reference: string; total: number }) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
      toast.success(`Pedido ${result.reference} criado`, {
        description: `Total ${formatBRL(result.total)}`,
      });
      setItems([]);
      setOrderNotes("");
      setManualDiscount("");
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (e: Error) => toast.error("Erro ao gerar pedido", { description: e.message }),
  });

  const saveQuoteMutation = useMutation({
    mutationFn: (input: unknown) => createQuote({ data: input } as never),
    onSuccess: (result: { number: number; total: number; validUntil: string }) => {
      toast.success(`Orçamento nº ${result.number} gravado`, {
        description: `Total ${formatBRL(result.total)} · válido até ${formatQuoteDate(result.validUntil)}. Acompanhe em Orçamentos.`,
      });
      setItems([]);
      setOrderNotes("");
      setManualDiscount("");
      void queryClient.invalidateQueries({ queryKey: ["admin-quotes"] });
    },
    onError: (e: Error) => toast.error("Erro ao gravar orçamento", { description: e.message }),
  });

  function addItem(slug: string) {
    setItems((prev) => {
      const existing = prev.find((i) => i.slug === slug);
      if (existing) return prev.map((i) => (i.slug === slug ? { ...i, qty: i.qty + 1 } : i));
      return [...prev, { slug, qty: 1 }];
    });
    setProductSearch("");
  }

  function submitOrder(asQuote = false) {
    if (!summary || summary.discountError) {
      toast.error(summary?.discountError ?? "Aguarde o carregamento das regras de preço.");
      return;
    }
    if (!selectedCustomer) {
      toast.error("Selecione um cliente");
      return;
    }
    const missing = missingFiscalFields(selectedCustomer);
    if (missing.length) {
      toast.error("Atualize o cadastro do cliente antes de vender", { description: missing.join(", ") });
      setForm(customerToForm(selectedCustomer));
      return;
    }
    if (items.length === 0) {
      toast.error("Adicione ao menos um produto");
      return;
    }
    (asQuote ? saveQuoteMutation : createOrderMutation).mutate({
      customerId: selectedCustomer.customerId ?? undefined,
      userId: selectedCustomer.userId ?? undefined,
      customer: {
        requires_invoice: selectedCustomer.requires_invoice,
        name: selectedCustomer.name,
        email: selectedCustomer.email,
        phone: selectedCustomer.phone,
        document: selectedCustomer.document,
        zip: selectedCustomer.zip,
        street: selectedCustomer.street,
        neighborhood: selectedCustomer.neighborhood,
        number: selectedCustomer.number,
        complement: selectedCustomer.complement,
        city: selectedCustomer.city,
        state: selectedCustomer.state,
      },
      paymentMethod,
      manualDiscount: requestedDiscount,
      installmentMonths: paymentMethod === "cartao" ? Number(installmentMonths) || 1 : undefined,
      status,
      notes: orderNotes,
      items,
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">Clientes</h3>
          <Button variant="cta" size="sm" onClick={() => setForm({ ...emptyCustomer })}>
            <UserPlus className="mr-2 h-4 w-4" /> Novo cliente
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Inclui quem se cadastrou no site e quem foi cadastrado por aqui.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Origem do cliente">
          {(
            [
              ["todos", "Todos"],
              ["site", "Cadastro no site"],
              ["televendas", "Só televendas"],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              role="tab"
              aria-selected={sourceFilter === value}
              variant={sourceFilter === value ? "cta" : "outline"}
              onClick={() => setSourceFilter(value)}
            >
              {label} ({counts[value]})
            </Button>
          ))}
        </div>
        <Input
          className="mt-3"
          placeholder="Buscar por nome, e-mail, telefone ou documento"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="mt-3 max-h-[480px] space-y-2 overflow-y-auto">
          {customers.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {!customers.isLoading && filtered.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum cliente encontrado.</p>
          )}
          {filtered.map((c) => (
            <div
              key={c.key}
              className={`rounded-lg border p-3 ${
                selectedCustomerId === c.key ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate font-medium">{c.name}</p>
                    {c.source === "site" ? (
                      <Badge variant="secondary" className="gap-1 text-[10px]">
                        <Globe className="h-3 w-3" /> Site
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 text-[10px]">
                        <Headset className="h-3 w-3" /> Televendas
                      </Badge>
                    )}
                    <Badge variant={c.requires_invoice ? "default" : "outline"}>
                      {c.requires_invoice ? "Precisa de nota fiscal" : "Não precisa de nota fiscal"}
                    </Badge>
                    {c.isMember && (
                      <Badge variant="outline" className="text-[10px]">
                        Membro
                      </Badge>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {[c.phone, c.email, c.city].filter(Boolean).join(" · ") || "Sem contato"}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant={selectedCustomerId === c.key ? "cta" : "outline"}
                    onClick={() => {
                      if (missingFiscalFields(c).length) {
                        toast.error("Vá ao cadastro do cliente e atualize os dados fiscais", { description: missingFiscalFields(c).join(", ") });
                        setForm(customerToForm(c));
                        return;
                      }
                      setSelectedCustomerId(c.key);
                    }}
                  >
                    {selectedCustomerId === c.key ? "Selecionado" : "Vender"}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Editar cliente"
                    onClick={() => setForm(customerToForm(c))}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  {c.source === "televendas" && c.customerId && (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remover cliente"
                      onClick={() => {
                        if (c.customerId && confirm(`Remover ${c.name}?`))
                          removeCustomerMutation.mutate(c.customerId);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="text-lg font-semibold">Pedido de venda (televendas)</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {selectedCustomer
            ? `Cliente: ${selectedCustomer.name}${
                selectedCustomer.source === "site"
                  ? " · o pedido também aparece em “Meus pedidos” da conta dele"
                  : ""
              }`
            : "Selecione um cliente na lista ao lado."}
        </p>

        {selectedCustomer && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-y border-border py-3">
            <Badge variant={selectedCustomer.requires_invoice ? "default" : "outline"}>
              {selectedCustomer.requires_invoice ? "Cliente precisa de nota fiscal" : "Cliente não precisa de nota fiscal"}
            </Badge>
            <Button size="sm" variant="outline" onClick={() => setForm(customerToForm(selectedCustomer))}>
              <Pencil className="mr-2 size-4" /> Editar cadastro / nota fiscal
            </Button>
          </div>
        )}
        <div className="mt-4">
          <Label htmlFor="televendas-produto">Adicionar produto</Label>
          <Input
            id="televendas-produto"
            aria-controls="televendas-resultados"
            className="mt-1"
            placeholder="Digite o nome ou a marca do produto"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
          />
          <div className="mt-3 flex items-center gap-2">
            <Switch id="televendas-apenas-estoque" checked={onlyInStock} onCheckedChange={setOnlyInStock} />
            <Label htmlFor="televendas-apenas-estoque">Apenas produtos com estoque</Label>
          </div>
          {productMatches.length > 0 && (
            <>
            <p className="mt-2 text-xs text-muted-foreground" role="status">
              {productMatches.length} produto(s) encontrado(s). Role a lista para ver todos.
            </p>
            <div
              id="televendas-resultados"
              role="region"
              aria-label="Produtos encontrados"
              tabIndex={0}
              className="mt-2 max-h-80 space-y-1 overflow-y-scroll overscroll-contain rounded-lg border border-border p-2 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {productMatches.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  className="flex w-full flex-col items-start gap-1 rounded px-2 py-2 text-left text-sm hover:bg-muted sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-2"
                  onClick={() => addItem(p.slug)}
                >
                  <span className="min-w-0 break-words">
                    {p.name} <span className="text-muted-foreground">· {p.brand}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {p.promotion && <span className="block text-primary"><s className="mr-2">{formatBRL(p.oldPrice ?? p.price)}</s>{p.promotion.percent}% de desconto</span>}
                    <span className="font-semibold text-foreground">{formatBRL(p.price)}</span> · {p.stock} un
                  </span>
                </button>
              ))}
            </div>
            </>
          )}
          {productSearch.trim() && productMatches.length === 0 && (
            <p className="mt-2 text-sm text-muted-foreground" role="status">{onlyInStock ? "Nenhum produto com estoque encontrado com esse texto." : "Nenhum produto encontrado com esse texto."}</p>
          )}
        </div>

        <div className="mt-4 space-y-2">
          {cart.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum item no pedido.</p>
          )}
          {cart.map((i) => (
            <div
              key={i.slug}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{i.product?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {i.product.promotion && <span className="mb-1 block text-primary"><s className="mr-2">De {formatBRL(i.product.oldPrice ?? i.product.price)}</s>{i.product.promotion.label} · {i.product.promotion.percent}% de desconto</span>}
                  {formatBRL(i.product?.price ?? 0)} · estoque {i.product?.stock}
                </p>
                {i.product.promotion && <p className="text-xs font-medium text-primary">Economize {formatBRL((i.product.oldPrice ?? i.product.price) - i.product.price)} por unidade</p>}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  className="h-9 w-20"
                  value={i.qty}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it) =>
                        it.slug === i.slug
                          ? { ...it, qty: Math.max(1, Math.round(Number(e.target.value) || 1)) }
                          : it,
                      ),
                    )
                  }
                />
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Remover item"
                  onClick={() => setItems((prev) => prev.filter((it) => it.slug !== i.slug))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Forma de pagamento</Label>
            <Select
              value={paymentMethod}
              onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pix">Pix</SelectItem>
                <SelectItem value="boleto">Boleto</SelectItem>
                <SelectItem value="cartao">Cartão</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {paymentMethod === "cartao" && (
            <div>
              <Label>Parcelas (com juros)</Label>
              <Select value={installmentMonths} onValueChange={setInstallmentMonths}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {m}x
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Situação do pedido</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="pago">Pago</SelectItem>
                <SelectItem value="em_producao">Em produção</SelectItem>
                <SelectItem value="enviado">Enviado</SelectItem>
                <SelectItem value="concluido">Concluído</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-3">
          <Label>Observações</Label>
          <Textarea
            className="mt-1"
            rows={2}
            maxLength={1000}
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="w-full">
            <Label htmlFor="telesales-manual-discount">Desconto do operador (R$)</Label>
            <Input id="telesales-manual-discount" inputMode="decimal" placeholder="0,00" className="mt-1 max-w-xs"
              value={manualDiscount} onChange={(e) => setManualDiscount(e.target.value)}
              disabled={!pricing.data || rules.telesalesMaxDiscountPercent === 0 || cart.length === 0}
              aria-invalid={Boolean(summary?.discountError)} aria-describedby="telesales-discount-help" />
            <p id="telesales-discount-help" className="mt-1 text-xs text-muted-foreground">{rules.telesalesMaxDiscountPercent === 0
              ? "Desconto extra desativado. Configure o limite em Regras de preço."
              : `Limite: ${rules.telesalesMaxDiscountPercent}% do valor após os descontos existentes, sem frete — até ${formatBRL(summary?.maxManualDiscount ?? 0)}.`}</p>
            {summary?.discountError && <p role="alert" className="mt-1 text-sm text-destructive">{summary.discountError}</p>}
          </div>
          <div role="region" aria-label="Resumo da venda" className="w-full space-y-2 text-sm">
            {summary ? <>
              <div className="flex justify-between gap-3"><span>Valor dos produtos</span><span>{formatBRL(summary.originalSubtotal)}</span></div>
              <div className="flex justify-between gap-3"><span>Desconto nas promoções</span><span>− {formatBRL(summary.productDiscount)}</span></div>
              {summary.paymentDiscount > 0 && <div className="flex justify-between gap-3"><span>Desconto da forma de pagamento</span><span>− {formatBRL(summary.paymentDiscount)}</span></div>}
              <div className="flex justify-between gap-3"><span>Desconto do operador</span><span>− {formatBRL(summary.manualDiscount)}</span></div>
              <div className="flex justify-between gap-3 font-semibold text-primary"><span>Desconto total</span><span>− {formatBRL(summary.totalDiscount)}</span></div>
              <p className="text-xs text-muted-foreground">O desconto total reúne promoções, pagamento e desconto do operador, sem descontar novamente.</p>
              <div className="flex justify-between gap-3"><span>Subtotal com descontos</span><span>{formatBRL(summary.subtotal)}</span></div>
              {summary.installmentAdjustment !== 0 && <div className="flex justify-between gap-3"><span>Ajuste do parcelamento</span><span>{formatBRL(summary.installmentAdjustment)}</span></div>}
              <div className="flex justify-between gap-3"><span>Frete</span><span>{formatBRL(summary.shipping)}</span></div>
              <div className="flex justify-between gap-3 border-t border-border pt-2 text-xl font-semibold"><span>Total da venda</span><span>{formatBRL(summary.total)}</span></div>
              <p className="text-xs text-muted-foreground">Os valores são confirmados com as regras vigentes ao gerar o pedido.</p>
            </> : <p className="text-muted-foreground">{pricing.isError ? "Não foi possível carregar as regras de preço. Tente novamente antes de gerar o pedido." : "Carregando regras de preço…"}</p>}
          </div>
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <p className="mr-auto text-xs text-muted-foreground">
              O orçamento guarda estes preços por {rules.quoteValidityDays} dia(s) e não baixa estoque.
            </p>
            <Button
              variant="outline"
              disabled={saveQuoteMutation.isPending || createOrderMutation.isPending || !pricing.data || Boolean(summary?.discountError)}
              onClick={() => submitOrder(true)}
            >
              <FileText className="mr-2 h-4 w-4" />
              {saveQuoteMutation.isPending ? "Gravando…" : "Salvar como orçamento"}
            </Button>
            <Button
              variant="cta"
              disabled={createOrderMutation.isPending || saveQuoteMutation.isPending || !pricing.data || Boolean(summary?.discountError)}
              onClick={() => submitOrder()}
            >
              <Plus className="mr-2 h-4 w-4" />
              {createOrderMutation.isPending ? "Gerando…" : "Gerar pedido"}
            </Button>
          </div>
        </div>
      </section>

      <CustomerRegistrationDialog form={form} setForm={setForm} />

    </div>
  );
}

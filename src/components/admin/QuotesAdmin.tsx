import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Check, ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { OrderDocumentActions } from "@/components/admin/OrderDocumentActions";
import { formatBRL } from "@/lib/catalog";
import { paymentLabels } from "@/lib/sales-analytics";
import { approveQuote, listQuotes, rejectQuote, renewQuote } from "@/lib/quotes.functions";
import {
  formatQuoteDate,
  quoteSituation,
  quoteSituationLabels,
  type QuoteRow,
  type QuoteSituation,
} from "@/lib/quotes";

type Filter = QuoteSituation | "todos";
const filters: { value: Filter; label: string }[] = [
  { value: "aberto", label: "Aguardando aprovação" },
  { value: "vencido", label: "Vencidos" },
  { value: "aprovado", label: "Aprovados" },
  { value: "recusado", label: "Recusados" },
  { value: "todos", label: "Todos" },
];

const badgeVariant: Record<QuoteSituation, "default" | "secondary" | "destructive" | "outline"> = {
  aberto: "secondary",
  vencido: "destructive",
  aprovado: "default",
  recusado: "outline",
};

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Controle de orçamentos: acompanhar validade, aprovar (gera pedido), recusar e imprimir. */
export function QuotesAdmin({ onNewQuote }: { onNewQuote: () => void }) {
  const queryClient = useQueryClient();
  const list = useServerFn(listQuotes);
  const approve = useServerFn(approveQuote);
  const reject = useServerFn(rejectQuote);
  const renew = useServerFn(renewQuote);
  const quotes = useQuery({ queryKey: ["admin-quotes"], queryFn: () => list(), retry: false });

  const [filter, setFilter] = useState<Filter>("aberto");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "approve" | "reject"; quote: QuoteRow } | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const rows = useMemo(
    () => (quotes.data ?? []).map((quote) => ({ quote, situation: quoteSituation(quote, new Date()) })),
    [quotes.data],
  );
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { aberto: 0, vencido: 0, aprovado: 0, recusado: 0, todos: rows.length };
    for (const r of rows) c[r.situation] += 1;
    return c;
  }, [rows]);
  const visible = useMemo(() => {
    const q = normalize(search.trim());
    return rows.filter(
      ({ quote, situation }) =>
        (filter === "todos" || situation === filter) &&
        (!q || normalize(`${quote.number} ${quote.customer_name} ${quote.customer.document} ${quote.seller_name} ${quote.order_reference ?? ""}`).includes(q)),
    );
  }, [rows, filter, search]);
  const openTotal = rows.filter((r) => r.situation === "aberto").reduce((sum, r) => sum + r.quote.total, 0);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin-quotes"] });
  const approveMutation = useMutation({
    mutationFn: (id: string) => approve({ data: { id } }),
    onSuccess: (result) => {
      toast.success(`Orçamento aprovado · pedido ${result.reference} gerado`, {
        description: `Total ${formatBRL(result.total)}. O pedido está em Pedidos como pendente.`,
      });
      refresh();
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (e: Error) => { toast.error("Não foi possível aprovar", { description: e.message }); refresh(); },
  });
  const rejectMutation = useMutation({
    mutationFn: (input: { id: string; note: string }) => reject({ data: input }),
    onSuccess: () => { toast.success("Orçamento recusado"); refresh(); },
    onError: (e: Error) => { toast.error("Não foi possível recusar", { description: e.message }); refresh(); },
  });
  const renewMutation = useMutation({
    mutationFn: (id: string) => renew({ data: { id } }),
    onSuccess: (result) => { toast.success(`Validade renovada até ${formatQuoteDate(result.validUntil)}`); refresh(); },
    onError: (e: Error) => toast.error("Não foi possível renovar", { description: e.message }),
  });
  const busy = approveMutation.isPending || rejectMutation.isPending || renewMutation.isPending;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">Orçamentos</h2>
          <p className="text-sm text-muted-foreground">
            {counts.aberto} aguardando aprovação · {formatBRL(openTotal)} em aberto. Aprovar gera o pedido com os preços do orçamento.
          </p>
        </div>
        <Button variant="cta" size="sm" className="shrink-0" onClick={onNewQuote}>
          <Plus className="mr-2 size-4" /> Novo orçamento
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Situação do orçamento">
        {filters.map((f) => (
          <Button key={f.value} size="sm" role="tab" aria-selected={filter === f.value}
            variant={filter === f.value ? "cta" : "outline"} onClick={() => setFilter(f.value)}>
            {f.label} ({counts[f.value]})
          </Button>
        ))}
      </div>
      <Input aria-label="Buscar orçamento" placeholder="Buscar por número, cliente, documento ou vendedor"
        value={search} onChange={(e) => setSearch(e.target.value)} />

      {quotes.isLoading && <p className="text-sm text-muted-foreground">Carregando orçamentos…</p>}
      {quotes.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os orçamentos. Atualize a página.</p>}
      {quotes.data && visible.length === 0 && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {rows.length === 0
            ? "Nenhum orçamento gravado ainda. Monte a venda em Nova venda e use “Salvar como orçamento”."
            : "Nenhum orçamento nesta situação."}
        </p>
      )}

      <div className="space-y-3">
        {visible.map(({ quote: q, situation }) => (
          <article key={q.id} aria-label={`Orçamento nº ${q.number}`} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">Orçamento nº {q.number}</p>
                  <Badge variant={badgeVariant[situation]}>{quoteSituationLabels[situation]}</Badge>
                  {q.order_reference && <Badge variant="outline">Pedido {q.order_reference}</Badge>}
                </div>
                <p className="mt-1 break-words text-sm">{q.customer_name}</p>
                <p className="text-xs text-muted-foreground">
                  Emitido em {new Date(q.created_at).toLocaleDateString("pt-BR")} · válido até {formatQuoteDate(q.valid_until)} ({q.validity_days} dia(s))
                  {q.seller_name ? ` · ${q.seller_name}` : ""} · {paymentLabels[q.payment_method] ?? q.payment_method}
                  {q.installment_months && q.installment_months > 1 ? ` ${q.installment_months}x` : ""}
                </p>
                {situation === "recusado" && q.decision_note && (
                  <p className="mt-1 text-xs text-muted-foreground">Motivo da recusa: {q.decision_note}</p>
                )}
              </div>
              <span className="text-lg font-bold text-brand">{formatBRL(q.total)}</span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <OrderDocumentActions
                order={{
                  kind: "orcamento",
                  reference: String(q.number),
                  created_at: q.created_at,
                  customer_name: q.customer_name,
                  customer_document: q.customer.document,
                  customer_phone: q.customer.phone,
                  customer_email: q.customer.email,
                  payment_method: q.payment_method,
                  installment_months: q.installment_months,
                  shipping_address: q.customer,
                  notes: q.notes,
                  subtotal: q.subtotal,
                  shipping: q.shipping,
                  discount: q.discount,
                  total: q.total,
                  valid_until: q.valid_until,
                  validity_days: q.validity_days,
                  seller_name: q.seller_name,
                  items: q.items.map((i) => ({ qty: i.qty, product_name: i.product_name, unit_price: i.unit_price, detail: i.brand })),
                }}
              />
              {situation === "aberto" && (
                <>
                  <Button size="sm" variant="cta" disabled={busy} onClick={() => setConfirm({ kind: "approve", quote: q })}>
                    <Check className="size-4" /> Aprovar
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => { setRejectNote(""); setConfirm({ kind: "reject", quote: q }); }}>
                    <X className="size-4" /> Recusar
                  </Button>
                </>
              )}
              {situation === "vencido" && (
                <>
                  <Button size="sm" variant="cta" disabled={busy} onClick={() => renewMutation.mutate(q.id)}>
                    <CalendarClock className="size-4" /> Renovar validade
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => { setRejectNote(""); setConfirm({ kind: "reject", quote: q }); }}>
                    <X className="size-4" /> Recusar
                  </Button>
                </>
              )}
              <Button size="sm" variant="ghost" aria-expanded={expanded === q.id}
                onClick={() => setExpanded(expanded === q.id ? null : q.id)}>
                {expanded === q.id ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                {q.items.length} item(ns)
              </Button>
            </div>

            {expanded === q.id && (
              <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
                {q.items.map((i) => (
                  <div key={i.product_id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <span className="min-w-0 break-words">{i.qty} × {i.product_name} <span className="text-muted-foreground">· {i.brand}</span></span>
                    <span className="shrink-0">{formatBRL(i.qty * i.unit_price)}</span>
                  </div>
                ))}
                <div className="mt-2 space-y-1 border-t border-border pt-2 text-muted-foreground">
                  <div className="flex justify-between gap-3"><span>Subtotal</span><span>{formatBRL(q.subtotal)}</span></div>
                  {q.shipping > 0 && <div className="flex justify-between gap-3"><span>Frete</span><span>{formatBRL(q.shipping)}</span></div>}
                  {q.discount > 0 && <div className="flex justify-between gap-3"><span>Desconto</span><span>− {formatBRL(q.discount)}</span></div>}
                  <div className="flex justify-between gap-3 font-semibold text-foreground"><span>Total</span><span>{formatBRL(q.total)}</span></div>
                </div>
                {q.notes && <p className="mt-2 whitespace-pre-wrap text-muted-foreground">Observações: {q.notes}</p>}
              </div>
            )}
          </article>
        ))}
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "approve" ? `Aprovar orçamento nº ${confirm.quote.number}?` : `Recusar orçamento nº ${confirm?.quote.number}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "approve"
                ? `Será gerado um pedido pendente de ${formatBRL(confirm.quote.total)} para ${confirm.quote.customer_name}, com os preços do orçamento, e o estoque dos produtos será baixado.`
                : "O orçamento fica registrado como recusado e não poderá mais ser aprovado."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirm?.kind === "reject" && (
            <div>
              <Label htmlFor="quote-reject-note">Motivo (opcional)</Label>
              <Input id="quote-reject-note" className="mt-1" maxLength={500} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirm) return;
                if (confirm.kind === "approve") approveMutation.mutate(confirm.quote.id);
                else rejectMutation.mutate({ id: confirm.quote.id, note: rejectNote });
              }}
            >
              {confirm?.kind === "approve" ? "Aprovar e gerar pedido" : "Recusar orçamento"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

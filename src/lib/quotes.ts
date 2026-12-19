// Regras dos orçamentos (validade e situação). A loja opera no horário de Rio Branco (UTC−5).

export const DEFAULT_QUOTE_VALIDITY_DAYS = 7;
const STORE_UTC_OFFSET_MS = -5 * 60 * 60 * 1000;

export type QuoteSituation = "aberto" | "vencido" | "aprovado" | "recusado";

export const quoteSituationLabels: Record<QuoteSituation, string> = {
  aberto: "Aguardando aprovação",
  vencido: "Vencido",
  aprovado: "Aprovado",
  recusado: "Recusado",
};

export type QuoteItem = {
  product_id: string;
  product_slug: string;
  product_name: string;
  brand: string;
  qty: number;
  unit_price: number;
};

export type QuoteCustomer = {
  requires_invoice: boolean;
  name: string;
  email: string;
  phone: string;
  document: string;
  zip: string;
  street: string;
  neighborhood: string;
  number: string;
  complement: string;
  city: string;
  state: string;
};

export type QuoteRow = {
  id: string;
  number: number;
  status: "aberto" | "aprovado" | "recusado";
  customer_name: string;
  customer: QuoteCustomer;
  payment_method: string;
  installment_months: number | null;
  items: QuoteItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  manual_discount: number;
  total: number;
  notes: string;
  validity_days: number;
  valid_until: string;
  seller_name: string;
  order_reference: string | null;
  decided_at: string | null;
  decision_note: string;
  created_at: string;
};

/** Dias de validade aceitos: inteiro de 1 a 365; valor inválido volta ao padrão. */
export function normalizeQuoteValidityDays(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : DEFAULT_QUOTE_VALIDITY_DAYS;
  return n < 1 ? DEFAULT_QUOTE_VALIDITY_DAYS : Math.min(365, n);
}

/** Data (AAAA-MM-DD) no horário da loja. */
export function storeDate(now: Date): string {
  return new Date(now.getTime() + STORE_UTC_OFFSET_MS).toISOString().slice(0, 10);
}

/** Último dia em que o orçamento ainda vale: data de emissão + dias de validade. */
export function quoteValidUntil(issuedAt: Date, validityDays: number): string {
  const day = new Date(`${storeDate(issuedAt)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + validityDays);
  return day.toISOString().slice(0, 10);
}

export function quoteSituation(quote: { status: string; valid_until: string }, now: Date): QuoteSituation {
  if (quote.status === "aprovado" || quote.status === "recusado") return quote.status;
  return storeDate(now) > quote.valid_until ? "vencido" : "aberto";
}

/** Só orçamento aguardando aprovação e dentro da validade pode virar pedido. */
export function assertQuoteCanBeApproved(quote: { status: string; valid_until: string }, now: Date) {
  const situation = quoteSituation(quote, now);
  if (situation === "vencido") throw new Error("Orçamento vencido. Renove a validade antes de aprovar.");
  if (situation !== "aberto") throw new Error("Este orçamento já foi aprovado ou recusado.");
}

export function formatQuoteDate(day: string): string {
  const [y, m, d] = day.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

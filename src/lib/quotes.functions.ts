import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertFiscalCustomer } from "./customer-fiscal";
import { assertCustomerCanReceiveSale } from "./customer-status";
import { salesOrderSchema } from "./sales-order-schema";
import {
  assertQuoteCanBeApproved,
  quoteValidUntil,
  type QuoteCustomer,
  type QuoteItem,
  type QuoteRow,
} from "./quotes";
import type { Json } from "@/integrations/supabase/types";

const idSchema = z.object({ id: z.string().uuid() });

/** Lista todos os orçamentos (mais recentes primeiro) para a tela de controle. */
export const listQuotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<QuoteRow[]> => {
    const { assertAdmin, adminClient } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.supabase, context.userId);
    const db = await adminClient();
    const rows: QuoteRow[] = [];
    for (let from = 0; ; ) {
      const { data, error } = await db
        .from("quotes")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + 499);
      if (error) throw new Error(error.message);
      for (const q of data ?? []) {
        rows.push({
          id: q.id,
          number: Number(q.number),
          status: q.status as QuoteRow["status"],
          customer_name: q.customer_name,
          customer: q.customer as unknown as QuoteCustomer,
          payment_method: q.payment_method,
          installment_months: q.installment_months,
          items: q.items as unknown as QuoteItem[],
          subtotal: Number(q.subtotal),
          shipping: Number(q.shipping),
          discount: Number(q.discount),
          manual_discount: Number(q.manual_discount),
          total: Number(q.total),
          notes: q.notes,
          validity_days: q.validity_days,
          valid_until: q.valid_until,
          seller_name: q.seller_name,
          order_reference: q.order_reference,
          decided_at: q.decided_at,
          decision_note: q.decision_note,
          created_at: q.created_at,
        });
      }
      if (!data?.length) break;
      from += data.length;
    }
    return rows;
  });

/** Grava a venda montada na Nova venda como orçamento: preços vigentes, sem baixa de estoque. */
export const saveQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => salesOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertAdmin, adminClient } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.supabase, context.userId);
    const db = await adminClient();
    const { priceSalesOrder } = await import("./sales-order.server");
    const priced = await priceSalesOrder(db, data, context.userId);
    const validityDays = priced.rules.quoteValidityDays;
    const validUntil = quoteValidUntil(new Date(), validityDays);
    const items: QuoteItem[] = priced.lines.map(({ stock: _stock, ...line }) => line);
    const { data: quote, error } = await db
      .from("quotes")
      .insert({
        customer_id: data.customerId ?? null,
        user_id: data.userId ?? null,
        customer_name: priced.customer.name,
        customer: priced.customer as unknown as NonNullable<Json>,
        payment_method: data.paymentMethod,
        installment_months: data.paymentMethod === "cartao" ? (data.installmentMonths ?? priced.rules.defaultInstallments) : null,
        items: items as unknown as NonNullable<Json>,
        subtotal: priced.subtotal,
        shipping: priced.shipping,
        discount: priced.discount,
        manual_discount: priced.manualAmount,
        total: priced.total,
        notes: data.notes,
        validity_days: validityDays,
        valid_until: validUntil,
        seller_id: context.userId,
        seller_name: priced.sellerName,
      })
      .select("number, total, valid_until")
      .single();
    if (error) throw new Error(error.message);
    return { number: Number(quote.number), total: Number(quote.total), validUntil: quote.valid_until };
  });

/** Aprova o orçamento: gera o pedido pendente com os preços do orçamento e baixa o estoque. */
export const approveQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertAdmin, adminClient } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.supabase, context.userId);
    const db = await adminClient();
    const { data: quote, error } = await db.from("quotes").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!quote) throw new Error("Orçamento não encontrado.");
    assertQuoteCanBeApproved(quote, new Date());

    const customer = quote.customer as unknown as QuoteCustomer;
    if (quote.customer_id) {
      const { data: stored } = await db.from("customers").select("*").eq("id", quote.customer_id).maybeSingle();
      if (stored) {
        assertCustomerCanReceiveSale(stored);
        assertFiscalCustomer(stored);
      }
    } else {
      assertFiscalCustomer(customer);
    }

    const items = quote.items as unknown as QuoteItem[];
    const { data: products, error: productsError } = await db
      .from("products")
      .select("id, stock")
      .in("id", items.map((i) => i.product_id));
    if (productsError) throw new Error(productsError.message);
    const lines = items.map((item) => {
      const product = (products ?? []).find((p) => p.id === item.product_id);
      if (!product) throw new Error(`O produto "${item.product_name}" não está mais cadastrado. Faça um novo orçamento.`);
      return { ...item, stock: product.stock };
    });

    // Reserva a aprovação antes de gerar o pedido: dois cliques nunca geram dois pedidos.
    const { data: claimed, error: claimError } = await db
      .from("quotes")
      .update({ status: "aprovado", decided_at: new Date().toISOString(), decided_by: context.userId })
      .eq("id", quote.id)
      .eq("status", "aberto")
      .select("id");
    if (claimError) throw new Error(claimError.message);
    if (!claimed?.length) throw new Error("Este orçamento já foi aprovado ou recusado.");

    try {
      const { writeSalesOrder } = await import("./sales-order.server");
      const manual = Number(quote.manual_discount);
      const order = await writeSalesOrder(db, {
        userId: quote.user_id,
        sellerId: quote.seller_id ?? context.userId,
        sellerName: quote.seller_name || "Vendedor",
        customer,
        address: {
          zip: customer.zip, street: customer.street, neighborhood: customer.neighborhood, number: customer.number,
          complement: customer.complement, city: customer.city, state: customer.state,
        },
        paymentMethod: quote.payment_method,
        notes: [
          "Televendas",
          `Orçamento nº ${quote.number}`,
          quote.notes,
          ...(manual > 0 ? [`Desconto do operador: R$ ${manual.toFixed(2).replace(".", ",")}`] : []),
        ].filter(Boolean).join(" - "),
        subtotal: Number(quote.subtotal),
        shipping: Number(quote.shipping),
        discount: Number(quote.discount),
        total: Number(quote.total),
        status: "pendente",
        lines,
      });
      await db.from("quotes").update({ order_id: order.id, order_reference: order.reference }).eq("id", quote.id);
      return { reference: order.reference, total: Number(order.total) };
    } catch (e) {
      await db.from("quotes").update({ status: "aberto", decided_at: null, decided_by: null }).eq("id", quote.id);
      throw e;
    }
  });

/** Recusa um orçamento que ainda aguardava aprovação. */
export const rejectQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => idSchema.extend({ note: z.string().trim().max(500).default("") }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertAdmin, adminClient } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.supabase, context.userId);
    const db = await adminClient();
    const { data: rows, error } = await db
      .from("quotes")
      .update({ status: "recusado", decided_at: new Date().toISOString(), decided_by: context.userId, decision_note: data.note })
      .eq("id", data.id)
      .eq("status", "aberto")
      .select("id");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("Este orçamento já foi aprovado ou recusado.");
    return { ok: true };
  });

/** Renova a validade a partir de hoje, com o prazo atual dos parâmetros, mantendo os preços. */
export const renewQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertAdmin, adminClient } = await import("@/lib/admin-guard.server");
    await assertAdmin(context.supabase, context.userId);
    const db = await adminClient();
    const { data: settings } = await db.from("site_settings").select("value").eq("key", "pricing").maybeSingle();
    const { normalizeRules } = await import("@/lib/pricing");
    const days = normalizeRules(settings?.value ?? null).quoteValidityDays;
    const validUntil = quoteValidUntil(new Date(), days);
    const { data: rows, error } = await db
      .from("quotes")
      .update({ validity_days: days, valid_until: validUntil })
      .eq("id", data.id)
      .eq("status", "aberto")
      .select("id");
    if (error) throw new Error(error.message);
    if (!rows?.length) throw new Error("Só é possível renovar orçamento que aguarda aprovação.");
    return { validUntil };
  });

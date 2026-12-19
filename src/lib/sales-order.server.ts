import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { assertFiscalCustomer } from "./customer-fiscal";
import { assertCustomerCanReceiveSale } from "./customer-status";
import type { SalesOrderInput } from "./sales-order-schema";

type Db = SupabaseClient<Database>;

export type SalesLine = {
  product_id: string;
  product_slug: string;
  product_name: string;
  brand: string;
  qty: number;
  unit_price: number;
  stock: number;
};

/** Valida o cliente e calcula preços, frete e descontos da Nova venda com as regras vigentes. */
export async function priceSalesOrder(db: Db, data: SalesOrderInput, operatorId: string) {
  const { currentFiscalCustomer } = await import("./customer-fiscal.server");
  let customer = data.customer;
  const stored = data.customerId
    ? await db.from("customers").select("*").eq("id", data.customerId).single().then((r) => {
        if (r.error) throw new Error("Cliente não encontrado.");
        return r.data;
      })
    : await currentFiscalCustomer(db, data.userId ?? null, data.customer.email, data.customer.document);
  if (stored) {
    assertCustomerCanReceiveSale(stored);
    assertFiscalCustomer(stored);
    customer = {
      ...customer,
      requires_invoice: stored.requires_invoice ?? false,
      name: stored.name,
      email: stored.email,
      phone: stored.phone,
      document: stored.document,
      zip: stored.zip ?? "",
      street: stored.street ?? "",
      neighborhood: stored.neighborhood ?? "",
      number: stored.number ?? "",
      complement: stored.complement ?? "",
      city: stored.city ?? "",
      state: stored.state ?? "",
    };
  }
  assertFiscalCustomer(customer);
  if (data.userId) {
    const { data: account } = await db.from("profiles").select("id").eq("id", data.userId).maybeSingle();
    if (!account) throw new Error("Conta do site não encontrada para este cliente.");
  }

  const slugs = data.items.map((i) => i.slug);
  const [{ data: rows, error }, settings, sellerProfile] = await Promise.all([
    db
      .from("products")
      .select("id, slug, name, brand, brand_id, category, price, stock, active, installments")
      .in("slug", slugs),
    db.from("site_settings").select("value").eq("key", "pricing").maybeSingle(),
    db.from("profiles").select("full_name, email").eq("id", operatorId).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  if (sellerProfile.error) throw new Error(sellerProfile.error.message);
  const sellerName = sellerProfile.data?.full_name?.trim() || sellerProfile.data?.email || "Vendedor";

  const { normalizeRules, effectivePrice, paymentDiscountPercent, shippingFor, round2, quoteFor } =
    await import("@/lib/pricing");
  const rules = normalizeRules(settings.data?.value ?? null);

  type Plan = { months: number; installment: number; total: number };
  const lines: SalesLine[] = data.items.map((item) => {
    const product = (rows ?? []).find((r) => r.slug === item.slug);
    if (!product) throw new Error(`Produto não encontrado: ${item.slug}`);
    const base = effectivePrice(
      {
        slug: product.slug,
        brand: product.brand,
        brandId: product.brand_id,
        category: product.category,
        price: Number(product.price),
      },
      rules,
    );
    const plans = Array.isArray(product.installments)
      ? (product.installments as unknown as Plan[]).filter((p) => p && p.total > 0)
      : [];
    const unit =
      data.paymentMethod === "cartao"
        ? quoteFor({ price: base, installments: plans }, data.installmentMonths ?? rules.defaultInstallments, rules).total
        : base;
    return {
      product_id: product.id,
      product_slug: product.slug,
      product_name: product.name,
      brand: product.brand,
      qty: item.qty,
      unit_price: unit,
      stock: product.stock,
    };
  });

  const subtotal = round2(lines.reduce((s, l) => s + l.qty * l.unit_price, 0));
  const shipping = shippingFor(subtotal, rules);
  const paymentDiscount = round2((subtotal * paymentDiscountPercent(data.paymentMethod, rules)) / 100);
  const { telesalesManualDiscount } = await import("./telesales-pricing");
  const manual = telesalesManualDiscount(subtotal, paymentDiscount, rules, data.manualDiscount);
  if (manual.error) throw new Error(manual.error);
  const discount = round2(paymentDiscount + manual.amount);
  const total = round2(subtotal + shipping - discount);

  const address = {
    zip: customer.zip,
    street: customer.street,
    neighborhood: customer.neighborhood,
    number: customer.number,
    complement: customer.complement,
    city: customer.city,
    state: customer.state,
  };

  return { customer, address, lines, subtotal, shipping, discount, manualAmount: manual.amount, total, sellerName, rules };
}

/** Grava o pedido de Televendas, seus itens e a baixa de estoque. */
export async function writeSalesOrder(
  db: Db,
  o: {
    userId: string | null;
    sellerId: string;
    sellerName: string;
    customer: { name: string; email: string; phone: string; document: string };
    address: Record<string, string>;
    paymentMethod: string;
    notes: string;
    subtotal: number;
    shipping: number;
    discount: number;
    total: number;
    status: string;
    lines: Omit<SalesLine, "brand">[];
  },
) {
  const { data: order, error: orderError } = await db
    .from("orders")
    .insert({
      // Pedido de cliente com conta no site aparece em "Meus pedidos" dele.
      user_id: o.userId,
      seller_id: o.sellerId,
      seller_name: o.sellerName,
      customer_name: o.customer.name,
      customer_email: o.customer.email || "televendas@sos3d.com.br",
      customer_phone: o.customer.phone || null,
      customer_document: o.customer.document || null,
      shipping_address: o.address,
      payment_method: o.paymentMethod,
      notes: o.notes,
      subtotal: o.subtotal,
      shipping: o.shipping,
      discount: o.discount,
      total: o.total,
      status: o.status,
    })
    .select("id, reference, total")
    .single();
  if (orderError) throw new Error(orderError.message);

  const { error: itemsError } = await db.from("order_items").insert(
    o.lines.map((l) => ({
      order_id: order.id,
      product_id: l.product_id,
      product_slug: l.product_slug,
      product_name: l.product_name,
      qty: l.qty,
      unit_price: l.unit_price,
    })),
  );
  if (itemsError) {
    await db.from("orders").delete().eq("id", order.id);
    throw new Error(itemsError.message);
  }

  for (const l of o.lines) {
    await db.from("products").update({ stock: Math.max(0, l.stock - l.qty) }).eq("id", l.product_id);
  }
  return order;
}

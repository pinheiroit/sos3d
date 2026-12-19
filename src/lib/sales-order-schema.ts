import { z } from "zod";

export const customerSchema = z.object({
  requires_invoice: z.boolean().default(false),
  id: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().max(180).default(""),
  phone: z.string().trim().max(40).default(""),
  document: z.string().trim().max(40).default(""),
  zip: z.string().trim().max(20).default(""),
  street: z.string().trim().max(180).default(""),
  neighborhood: z.string().trim().max(100).default(""),
  number: z.string().trim().max(20).default(""),
  complement: z.string().trim().max(120).default(""),
  city: z.string().trim().max(120).default(""),
  state: z.string().trim().max(60).default(""),
  notes: z.string().trim().max(1000).default(""),
});

/** Entrada comum da Nova venda: usada para gerar o pedido ou gravar o orçamento. */
export const salesOrderSchema = z.object({
  manualDiscount: z.number().min(0).max(1_000_000).default(0),
  customerId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  customer: customerSchema.omit({ id: true, userId: true, notes: true }),
  paymentMethod: z.enum(["pix", "boleto", "cartao"]),
  installmentMonths: z.number().int().min(1).max(48).optional(),
  status: z.enum(["pendente", "pago", "em_producao", "enviado", "concluido"]).default("pendente"),
  notes: z.string().trim().max(1000).default(""),
  items: z
    .array(z.object({ slug: z.string().trim().max(120), qty: z.number().int().min(1).max(999) }))
    .min(1)
    .max(60),
});

export type SalesOrderInput = z.infer<typeof salesOrderSchema>;

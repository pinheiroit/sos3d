import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { canOperateConsignment } from './consignment'

const id = z.string().uuid()
const qty = z.number().int().positive().max(1000000)
const money = z.number().nonnegative().max(100000000).multipleOf(0.01)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const note = z.string().trim().max(4000)
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('partner'), key: z.string().regex(/^(user|customer):[a-f0-9-]{36}$/), userId: id.nullable(), customerId: id.nullable(), enabled: z.boolean(), blocked: z.boolean(), limitValue: money, limitQty: z.number().int().min(0).max(1000000), paymentDays: z.number().int().min(0).max(365), closingPeriod: z.enum(['semanal','quinzenal','mensal','esgotamento']), terms: z.record(z.string(), z.string().max(4000)) }),
  z.object({ action: z.literal('shipment'), partnerId: id, notes: note, items: z.array(z.object({ productId: id, qty, lot: z.string().max(100), serial: z.string().max(100) })).min(1).max(200) }),
  z.object({ action: z.literal('shipment_status'), id, status: z.enum(['separacao','em_transito','recebida','encerrada','cancelada']) }),
  z.object({ action: z.literal('sale'), itemId: id, qty, soldOn: date, mode: z.enum(['individual','consolidada']), notes: note }),
  z.object({ action: z.literal('settle'), partnerId: id, saleIds: z.array(id).min(1).max(1000), mode: z.enum(['parcial','periodico','integral']), periodStart: date.nullable(), periodEnd: date.nullable(), dueDate: date }),
  z.object({ action: z.literal('payment'), id, amount: money.positive(), paidOn: date, method: z.enum(['pix','boleto','transferencia','dinheiro','outro']), notes: note }),
  z.object({ action: z.literal('cancel_settlement'), id, reason: note.min(5) }),
  z.object({ action: z.literal('return'), itemId: id, qty, condition: z.enum(['integro','embalagem_danificada','avariado','incorreto']), reason: note.min(5) }),
  z.object({ action: z.literal('return_status'), id, status: z.enum(['autorizada','em_transito','recebida','rejeitada']) }),
  z.object({ action: z.literal('inventory'), itemId: id, physicalQty: z.number().int().min(0).max(1000000), reason: note.min(5) }),
  z.object({ action: z.literal('inventory_resolve'), id, decision: z.enum(['sem_ajuste','perda_sem_cobranca','perda_com_cobranca']), reason: note.min(5) }),
  z.object({ action: z.literal('export_order'), orderId: id, partnerId: id, notes: note }),
])
export type ConsignmentInput = z.infer<typeof schema>

async function access(context: { supabase: Parameters<typeof import('./admin-guard.server').getRoles>[0]; userId: string }) {
  const { getRoles, adminClient } = await import('./admin-guard.server')
  const roles = await getRoles(context.supabase, context.userId)
  if (!canOperateConsignment([...(roles.isAdmin ? ['admin'] : []), ...(roles.isSeller ? ['seller'] : [])])) throw new Error('Acesso restrito à equipe.')
  return { db: await adminClient(), roles }
}

export const consignmentBoard = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db, roles } = await access(context)
  const [partners, shipments, items, sales, settlements, payments, returns, inventories, events, products] = await Promise.all([
    db.from('consignment_partners').select('*').order('created_at', { ascending: false }),
    db.from('consignment_shipments').select('*').order('created_at', { ascending: false }),
    db.from('consignment_items').select('*'), db.from('consignment_sales').select('*').order('created_at', { ascending: false }),
    db.from('consignment_settlements').select('*').order('created_at', { ascending: false }),
    db.from('consignment_payments').select('*').order('created_at', { ascending: false }),
    db.from('consignment_returns').select('*').order('created_at', { ascending: false }),
    db.from('consignment_inventories').select('*').order('created_at', { ascending: false }),
    db.from('consignment_events').select('*').order('created_at', { ascending: false }).limit(500),
    db.from('products').select('id,slug,name,brand,brand_id,category,stock,price,active').eq('active', true).order('name'),
  ])
  for (const result of [partners, shipments, items, sales, settlements, payments, returns, inventories, events, products]) if (result.error) throw new Error(result.error.message)
  return {
    partners: partners.data ?? [], shipments: shipments.data ?? [], items: items.data ?? [], sales: sales.data ?? [],
    settlements: settlements.data ?? [], payments: payments.data ?? [], returns: returns.data ?? [], inventories: inventories.data ?? [], events: events.data ?? [],
    products: (products.data ?? []).map(product => ({ id: product.id, slug: product.slug, name: product.name, brand: product.brand, brandId: product.brand_id, category: product.category, stock: product.stock, price: Number(product.price), active: product.active })),
    isAdmin: roles.isAdmin,
  }
})

export const consignmentOrderPartners = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await access(context)
  const { data: partnerRows, error } = await db.from('consignment_partners')
    .select('id,customer_id,user_id')
    .eq('enabled', true)
    .eq('blocked', false)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  const partners = partnerRows ?? []
  const customerIds = partners.map(partner => partner.customer_id).filter((value): value is string => Boolean(value))
  const userIds = partners.map(partner => partner.user_id).filter((value): value is string => Boolean(value))
  const customers = customerIds.length
    ? await db.from('customers').select('id,name,email').in('id', customerIds)
    : { data: [], error: null }
  const profiles = userIds.length
    ? await db.from('profiles').select('id,full_name,email').in('id', userIds)
    : { data: [], error: null }
  if (customers.error || profiles.error) throw new Error('Não foi possível carregar os clientes habilitados.')
  const customerById = new Map(customers.data.map(customer => [customer.id, customer]))
  const profileById = new Map(profiles.data.map(profile => [profile.id, profile]))
  return partners.map(partner => {
    const customer = partner.customer_id ? customerById.get(partner.customer_id) : null
    const profile = partner.user_id ? profileById.get(partner.user_id) : null
    return {
      id: partner.id,
      customerId: partner.customer_id,
      userId: partner.user_id,
      name: customer?.name || profile?.full_name || profile?.email || 'Cliente cadastrado',
      email: customer?.email || profile?.email || '',
    }
  })
})

export const consignmentOrderPrices = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ orderId: id }).parse(input)).handler(async ({ context, data }) => {
  const { db } = await access(context)
  const items = await db.from('order_items').select('product_id,product_name,qty,unit_price').eq('order_id', data.orderId)
  if (items.error) throw new Error('Não foi possível consultar os itens do pedido.')
  const productIds = (items.data ?? []).map(item => item.product_id).filter((value): value is string => Boolean(value))
  const products = productIds.length ? await db.from('products').select('id,price').in('id', productIds) : { data: [], error: null }
  if (products.error) throw new Error('Não foi possível consultar os preços normais dos produtos.')
  const { orderExportLines } = await import('./consignment-order-export')
  return orderExportLines(items.data ?? [], products.data ?? [])
})

export const manageConsignment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => schema.parse(input)).handler(async ({ context, data }) => {
  const { db } = await access(context)
  if (data.action === 'export_order') {
    const { assertConsignmentPartnerFiscalCustomer } = await import('./customer-fiscal.server')
    await assertConsignmentPartnerFiscalCustomer(db, data.partnerId)
    const { data: result, error } = await db.rpc('export_order_to_consignment', {
      _order_id: data.orderId,
      _partner_id: data.partnerId,
      _notes: data.notes,
      _actor: context.userId,
      _prices: {},
    })
    if (error) throw new Error(error.message)
    return result
  }
  if (data.action === 'shipment') {
    const productRows = await db.from('products').select('id,slug,name,brand,brand_id,category,stock,price,active').in('id', data.items.map(item => item.productId)).eq('active', true)
    if (productRows.error) throw new Error(productRows.error.message)
    const { priceConsignmentShipmentItems } = await import('./consignment-pricing')
    const products = (productRows.data ?? []).map(product => ({ id: product.id, slug: product.slug, name: product.name, brand: product.brand, brandId: product.brand_id, category: product.category, stock: product.stock, price: Number(product.price) }))
    const payload = { ...data, items: priceConsignmentShipmentItems(data.items, products) }
    const { data: result, error } = await db.rpc('manage_consignment', { _action: data.action, _data: payload, _actor: context.userId })
    if (error) throw new Error(error.message)
    return result
  }
  if (data.action === 'partner' && data.key !== (data.userId ? `user:${data.userId}` : `customer:${data.customerId}`)) throw new Error('Vínculo de cliente inválido.')
  if (data.action === 'settle' && new Set(data.saleIds).size !== data.saleIds.length) throw new Error('Vendas repetidas no fechamento.')
  if (data.action === 'sale' || (data.action === 'inventory_resolve' && data.decision === 'perda_com_cobranca')) {
    const { assertConsignmentFiscalCustomer } = await import('./customer-fiscal.server')
    if (data.action === 'sale') await assertConsignmentFiscalCustomer(db, data.itemId)
    else {
      const { data: inventory, error } = await db.from('consignment_inventories').select('item_id').eq('id', data.id).single()
      if (error || !inventory) throw new Error('Inventário não encontrado.')
      await assertConsignmentFiscalCustomer(db, inventory.item_id)
    }
  }
  const { data: result, error } = await db.rpc('manage_consignment', { _action: data.action, _data: data, _actor: context.userId })
  if (error) throw new Error(error.message)
  return result
})
export const consignmentContract = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ key: z.string().regex(/^(user|customer):[a-f0-9-]{36}$/), path: z.string().max(300).optional(), filename: z.string().max(160).optional() }).parse(input)).handler(async ({ context, data }) => {
  const { db, roles } = await access(context)
  if (!roles.isAdmin) throw new Error('Apenas administradores acessam contratos.')
  const prefix = `${data.key.replace(':', '/')}/`
  if (data.path) {
    if (!data.path.startsWith(prefix) || data.path.includes('..')) throw new Error('Documento inválido.')
    const result = await db.storage.from('consignment-files').createSignedUrl(data.path, 300)
    if (result.error) throw new Error(result.error.message)
    return { url: result.data.signedUrl, path: data.path }
  }
  const filename = data.filename?.replace(/[^a-zA-Z0-9._-]/g, '_')
  if (!filename || !/\.(pdf|png|jpg|jpeg)$/i.test(filename)) throw new Error('Envie PDF, PNG ou JPG.')
  const path = `${prefix}${crypto.randomUUID()}-${filename}`
  const result = await db.storage.from('consignment-files').createSignedUploadUrl(path)
  if (result.error) throw new Error(result.error.message)
  return { url: result.data.signedUrl, path }
})

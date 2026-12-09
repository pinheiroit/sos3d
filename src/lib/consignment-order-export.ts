import { lineTotal } from './consignment'

export type ConsignmentOrderItem = {
  product_id: string | null
  product_name: string
  qty: number
  unit_price: number | string
}

export type ConsignmentOrderSource = {
  status: string
  consignment_shipment_id: string | null
  order_items: ConsignmentOrderItem[]
}

export type NegotiatedPrices = Record<string, { supply: number; suggested: number }>

export function orderExportBlockReason(order: ConsignmentOrderSource) {
  if (order.status === 'cancelado') return 'Pedidos cancelados não podem ser exportados.'
  if (order.consignment_shipment_id) return 'Este pedido já foi exportado para a consignação.'
  if (!order.order_items.length) return 'O pedido não possui itens para exportar.'
  return null
}

export function orderExportLines(items: ConsignmentOrderItem[], prices: NegotiatedPrices) {
  return items.map(item => {
    const negotiated = item.product_id ? Number(prices[item.product_id]?.supply ?? 0) : 0
    const supply = negotiated > 0 ? negotiated : null
    return {
      productId: item.product_id,
      name: item.product_name,
      qty: item.qty,
      retailUnit: Number(item.unit_price),
      supply,
      total: supply === null ? 0 : lineTotal(item.qty, supply),
    }
  })
}

export function missingOrderExportPrices(lines: ReturnType<typeof orderExportLines>) {
  return lines.filter(line => !line.productId || line.qty <= 0 || line.supply === null)
}

export function orderExportTotal(lines: ReturnType<typeof orderExportLines>) {
  return Math.round(lines.reduce((sum, line) => sum + line.total, 0) * 100) / 100
}

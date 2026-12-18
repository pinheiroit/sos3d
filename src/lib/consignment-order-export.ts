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

export function orderExportBlockReason(order: ConsignmentOrderSource) {
  if (order.status === 'cancelado') return 'Pedidos cancelados não podem ser exportados.'
  if (order.consignment_shipment_id) return 'Este pedido já foi exportado para a consignação.'
  if (!order.order_items.length) return 'O pedido não possui itens para exportar.'
  return null
}

/** A exportação preserva o preço realmente vendido, sem negociação ou digitação por produto. */
export function orderExportLines(items: ConsignmentOrderItem[]) {
  return items.map(item => {
    const salePrice = Number(item.unit_price)
    const supply = Number.isFinite(salePrice) && salePrice > 0 && salePrice <= 100000000 && Math.abs(salePrice * 100 - Math.round(salePrice * 100)) < 0.000001 ? salePrice : null
    return {
      productId: item.product_id,
      name: item.product_name,
      qty: item.qty,
      retailUnit: salePrice,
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

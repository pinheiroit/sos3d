import { describe, expect, it } from 'vitest'
import { missingOrderExportPrices, orderExportBlockReason, orderExportLines, orderExportTotal } from './consignment-order-export'

const items = [{ product_id: 'produto-1', product_name: 'PLA Preto', qty: 2, unit_price: 120 }]

describe('Exportação de pedido comum para consignação', () => {
  it('mantém o pedido vinculado e impede uma segunda exportação', () => {
    expect(orderExportBlockReason({ status: 'concluido', consignment_shipment_id: 'remessa-1', order_items: items }))
      .toBe('Este pedido já foi exportado para a consignação.')
  })

  it('bloqueia pedido cancelado', () => {
    expect(orderExportBlockReason({ status: 'cancelado', consignment_shipment_id: null, order_items: items }))
      .toBe('Pedidos cancelados não podem ser exportados.')
  })

  it('cobra duas unidades pelo preço real da venda, sem pedir fornecimento', () => {
    const lines = orderExportLines(items)
    expect(lines[0]?.supply).toBe(120)
    expect(missingOrderExportPrices(lines)).toHaveLength(0)
    expect(orderExportTotal(lines)).toBe(240)
  })

  it('preserva inclusive o preço promocional registrado no pedido original', () => {
    const lines = orderExportLines([{ ...items[0]!, unit_price: 108 }])
    expect(lines[0]?.retailUnit).toBe(108)
    expect(lines[0]?.supply).toBe(108)
    expect(orderExportTotal(lines)).toBe(216)
  })

  it('exige apenas produto vinculado, quantidade e preço original válidos', () => {
    const lines = orderExportLines([
      { product_id: null, product_name: 'Item antigo', qty: 1, unit_price: 50 },
      { product_id: 'produto-2', product_name: 'Item inválido', qty: 0, unit_price: 50 },
      { product_id: 'produto-3', product_name: 'Item sem preço', qty: 1, unit_price: 0 },
    ])
    expect(missingOrderExportPrices(lines).map(line => line.name)).toEqual(['Item antigo', 'Item inválido', 'Item sem preço'])
  })

  it('recusa preço original vazio, inválido ou não positivo', () => {
    for (const value of ['', '0', '-1', 'NaN', 'Infinity', '65.123']) {
      expect(missingOrderExportPrices(orderExportLines([{ ...items[0]!, unit_price: value }]))).toHaveLength(1)
    }
  })
})

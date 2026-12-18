import { describe, expect, it } from 'vitest'
import { missingOrderExportPrices, orderExportBlockReason, orderExportLines, orderExportTotal } from './consignment-order-export'

const products = [{ id: 'produto-1', price: 120 }]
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

  it('cobra duas unidades pelo preço normal do catálogo, sem pedir fornecimento', () => {
    const lines = orderExportLines(items, products)
    expect(lines[0]?.supply).toBe(120)
    expect(missingOrderExportPrices(lines)).toHaveLength(0)
    expect(orderExportTotal(lines)).toBe(240)
  })

  it('anula o preço promocional registrado no pedido original', () => {
    const lines = orderExportLines([{ ...items[0]!, unit_price: 108 }], products)
    expect(lines[0]?.retailUnit).toBe(120)
    expect(lines[0]?.supply).toBe(120)
    expect(orderExportTotal(lines)).toBe(240)
  })

  it('exige apenas produto vinculado, quantidade e preço normal válidos', () => {
    const lines = orderExportLines([
      { product_id: null, product_name: 'Item antigo', qty: 1, unit_price: 50 },
      { product_id: 'produto-2', product_name: 'Item inválido', qty: 0, unit_price: 50 },
      { product_id: 'produto-3', product_name: 'Item sem preço', qty: 1, unit_price: 0 },
    ], [{ id: 'produto-2', price: 50 }, { id: 'produto-3', price: 0 }])
    expect(missingOrderExportPrices(lines).map(line => line.name)).toEqual(['Item antigo', 'Item inválido', 'Item sem preço'])
  })

  it('recusa preço normal vazio, inválido ou não positivo', () => {
    for (const value of ['', '0', '-1', 'NaN', 'Infinity', '65.123']) {
      expect(missingOrderExportPrices(orderExportLines(items, [{ id: 'produto-1', price: value }]))).toHaveLength(1)
    }
  })
})

describe('Descontos não seguem para consignação', () => {
  it('não depende do preço líquido do pedido, mesmo zerado por descontos', () => {
    for (const discountedPrice of [0, 80, 108]) {
      expect(orderExportTotal(orderExportLines([{ ...items[0]!, unit_price: discountedPrice }], products))).toBe(240)
    }
  })
  it('usa o preço normal atual por produto, inclusive quando houve desconto manual', () => {
    expect(orderExportTotal(orderExportLines(items, [{ id: 'produto-1', price: 139.90 }]))).toBe(279.80)
  })
  it('não usa o preço do pedido como alternativa quando o produto não existe', () => {
    expect(missingOrderExportPrices(orderExportLines(items, []))).toHaveLength(1)
  })
})

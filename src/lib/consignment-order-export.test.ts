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

  it('cobra duas unidades a R$65 de fornecimento, sem usar o varejo de R$120', () => {
    const lines = orderExportLines(items, { 'produto-1': { supply: 65, suggested: 110 } })
    expect(lines[0]?.supply).toBe(65)
    expect(orderExportTotal(lines)).toBe(130)
  })

  it('exige produto vinculado e preço negociado para cada item', () => {
    const lines = orderExportLines([
      ...items,
      { product_id: null, product_name: 'Item antigo', qty: 1, unit_price: 50 },
    ], {})
    expect(missingOrderExportPrices(lines).map(line => line.name)).toEqual(['PLA Preto', 'Item antigo'])
  })

  it('permite fornecer qualquer produto vinculado sem cadastro prévio de preço', () => {
    const lines = orderExportLines(items, {}, { 'produto-1': '65' })
    expect(missingOrderExportPrices(lines)).toHaveLength(0)
    expect(orderExportTotal(lines)).toBe(130)
  })

  it('usa o preço informado em vez do fornecimento anterior ou varejo', () => {
    expect(orderExportLines(items, { 'produto-1': { supply: 80, suggested: 120 } }, { 'produto-1': '65,50' })[0]?.supply).toBe(65.5)
  })

  it('não presume preço de varejo quando não há fornecimento informado', () => {
    expect(orderExportLines(items, {})[0]?.supply).toBeNull()
  })

  it('recusa fornecimento vazio, inválido ou não positivo', () => {
    for (const value of ['', '0', '-1', 'NaN', 'Infinity', '65.123']) {
      expect(missingOrderExportPrices(orderExportLines(items, {}, { 'produto-1': value }))).toHaveLength(1)
    }
  })
})

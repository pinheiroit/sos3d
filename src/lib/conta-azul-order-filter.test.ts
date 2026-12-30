import { describe, expect, it } from 'vitest'
import { ordersNotSentToContaAzul } from './conta-azul-order-filter'

describe('orders not sent to Conta Azul', () => {
  it('keeps orders never sent, with error or still sending, and drops the sent ones', () => {
    const orders = [{ id: 'never' }, { id: 'error' }, { id: 'sending' }, { id: 'sent' }]
    const syncs = [{ order_id: 'error', status: 'erro' }, { order_id: 'sending', status: 'enviando' }, { order_id: 'sent', status: 'enviado' }]
    expect(ordersNotSentToContaAzul(orders, syncs).map((o) => o.id)).toEqual(['never', 'error', 'sending'])
    expect(ordersNotSentToContaAzul(orders, [])).toHaveLength(4)
  })
})

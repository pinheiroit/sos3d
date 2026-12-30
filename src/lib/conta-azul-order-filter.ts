/** Orders that still have no sale recorded in Conta Azul: never sent, failed, or still being sent. */
export function ordersNotSentToContaAzul<T extends { id: string }>(orders: readonly T[], syncs: readonly { order_id: string; status: string }[]) {
  const sent = new Set(syncs.filter((s) => s.status === 'enviado').map((s) => s.order_id))
  return orders.filter((o) => !sent.has(o.id))
}

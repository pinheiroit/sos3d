import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/integrations/supabase/types'
import { assertConsignmentFiscalCustomer, currentFiscalCustomer } from './customer-fiscal.server'

function mockDb(requiresInvoice: boolean) {
  const queries: { table: string; filters: [string, unknown][] }[] = []
  const db = { from(table: string) {
    const entry = { table, filters: [] as [string, unknown][] }
    queries.push(entry)
    const rows: Record<string, unknown> = {
      consignment_items: { shipment_id: 'shipment' },
      consignment_shipments: { partner_id: 'partner' },
      consignment_partners: { user_id: null, customer_id: 'customer' },
      customers: { requires_invoice: requiresInvoice, name: 'Cliente teste', phone: '', document: '', neighborhood: '' },
    }
    const result = async () => ({ data: rows[table], error: null })
    const chain = { select: () => chain, eq: (key: string, value: unknown) => { entry.filters.push([key, value]); return chain }, limit: () => chain, single: result, maybeSingle: result }
    return chain
  } } as unknown as SupabaseClient<Database>
  return { db, queries }
}
describe('consignment invoice requirement', () => {
  it('allows a name-only consignment customer when invoice is unchecked', async () => {
    const { db } = mockDb(false)
    await expect(assertConsignmentFiscalCustomer(db, 'item')).resolves.toBeUndefined()
  })
  it('blocks new consignment charges for incomplete flagged customers', async () => {
    const { db } = mockDb(true)
    await expect(assertConsignmentFiscalCustomer(db, 'item')).rejects.toThrow('Vá ao cadastro do cliente')
  })
  it('resolves the exact customer even without document or email', async () => {
    const { db, queries } = mockDb(true)
    const customer = await currentFiscalCustomer(db, null, null, null, 'customer')
    expect(customer?.requires_invoice).toBe(true)
    expect(queries).toEqual([{ table: 'customers', filters: [['id', 'customer']] }])
  })
})
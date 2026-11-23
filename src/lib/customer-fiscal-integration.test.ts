import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/integrations/supabase/types'
import { ensureCustomer } from './conta-azul-api.server'

describe('integration fiscal gate', () => {
  it('uses the selected customer flag even when that customer has no fiscal identifiers', async () => {
    const filters: [string, unknown][] = []
    const db = { from: () => {
      const chain = { select: () => chain, eq: (key: string, value: unknown) => { filters.push([key, value]); return chain }, limit: () => chain, maybeSingle: async () => ({ data: { requires_invoice: true, name: 'Cliente', phone: '', document: '' }, error: null }) }
      return chain
    } } as unknown as SupabaseClient<Database>
    await expect(ensureCustomer(db, { id: 'customer:123', customer_name: 'Cliente', customer_document: '', customer_email: '', customer_phone: '' })).rejects.toThrow('CPF / CNPJ')
    expect(filters).toEqual([['id', '123']])
  })
  it('can create a name-only customer without sending an empty address to the provider', async () => {
    const db = { from: (table: string) => {
      const data: Record<string, unknown> = {
        customers: { requires_invoice: false, name: 'Cliente sem NF', phone: '', document: '' },
        conta_azul_links: null,
        conta_azul_tokens: { access_token: 'test-token', expires_at: new Date(Date.now() + 3600000).toISOString() },
      }
      const chain = { select: () => chain, eq: () => chain, limit: () => chain, maybeSingle: async () => ({ data: data[table], error: null }), upsert: async () => ({ error: null }) }
      return chain
    } } as unknown as SupabaseClient<Database>
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ id: 'provider-customer' }), { status: 200 }))
    try {
      await expect(ensureCustomer(db, { id: 'customer:123', customer_name: 'Cliente sem NF', customer_document: '', customer_email: '', customer_phone: '' })).resolves.toBe('provider-customer')
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      const request = fetchSpy.mock.calls[0]?.[1]
      expect(JSON.parse(String(request?.body))).toEqual({ nome: 'Cliente sem NF', tipo_pessoa: 'Física', perfis: [{ tipo_perfil: 'Cliente' }], ativo: true })
    } finally { fetchSpy.mockRestore() }
  })
  it('blocks an incomplete stored customer before checking links or contacting Conta Azul', async () => {
    const queried: string[] = []
    const db = { from: (table: string) => {
      queried.push(table)
      const chain = { select: () => chain, eq: () => chain, limit: () => chain, maybeSingle: async () => ({ data: { requires_invoice: true, phone: '68999484082', document: '55891067000155', street: 'Travessa do Canal', number: '60', neighborhood: '', city: 'Rio Branco', state: 'AC', zip: '69920199' }, error: null }) }
      return chain
    } } as unknown as SupabaseClient<Database>
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    try {
      await expect(ensureCustomer(db, { id: 'test', customer_name: 'Teste', customer_document: '55891067000155', customer_email: 'teste@example.com', customer_phone: '68999484082' })).rejects.toThrow('Bairro')
      expect(queried).toEqual(['customers'])
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally { fetchSpy.mockRestore() }
  })
})
import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { z } from 'zod'

export const contaAzulConnection = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertAdmin, adminClient } = await import('./admin-guard.server')
  await assertAdmin(context.supabase, context.userId)
  const db = await adminClient()
  const { data, error } = await db.from('conta_azul_tokens').select('expires_at,updated_at').maybeSingle()
  if (error) throw new Error('Não foi possível consultar a conexão.')
  return { connected: Boolean(data), expiresAt: data?.expires_at ?? null, updatedAt: data?.updated_at ?? null }
})

export const contaAzulComparison = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertAdmin, adminClient } = await import('./admin-guard.server')
  await assertAdmin(context.supabase, context.userId)
  const { integrationPanel } = await import('./conta-azul-panel.server')
  return integrationPanel(await adminClient())
})

export const forceContaAzulIntegration = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ kind: z.enum(['products', 'customers', 'sales', 'services']), id: z.string().min(1).max(100), situation: z.enum(['EM_ANDAMENTO', 'APROVADO']).default('EM_ANDAMENTO') }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertAdmin, adminClient } = await import('./admin-guard.server')
    await assertAdmin(context.supabase, context.userId)
    const { forceIntegration } = await import('./conta-azul-panel.server')
    const { ContaAzulApiError } = await import('./conta-azul-api.server')
    try { return await forceIntegration(await adminClient(), data.kind, data.id, data.situation) }
    catch (e) { return { ok: false as const, error: e instanceof ContaAzulApiError ? e.message : 'Não foi possível integrar este registro.' } }
  })

export const beginContaAzulConnection = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertAdmin } = await import('./admin-guard.server')
  await assertAdmin(context.supabase, context.userId)
  const clientId = process.env['CONTA_AZUL_CLIENT_ID']
  if (!clientId || !process.env['CONTA_AZUL_CLIENT_SECRET']) throw new Error('Configure as credenciais da Conta Azul.')
  const { adminClient } = await import('./admin-guard.server')
  const { authorizationUrl, hashOAuthState, contaAzulStateTtlMs } = await import('./conta-azul-oauth')
  const state = crypto.randomUUID() + crypto.randomUUID()
  const db = await adminClient()
  await db.from('conta_azul_oauth_states').delete().or(`user_id.eq.${context.userId},expires_at.lt.${new Date().toISOString()}`)
  const { error } = await db.from('conta_azul_oauth_states').insert({ state_hash: await hashOAuthState(state), user_id: context.userId, expires_at: new Date(Date.now() + contaAzulStateTtlMs).toISOString() })
  if (error) throw new Error('Não foi possível iniciar a conexão.')
  return { url: authorizationUrl(clientId, state) }
})
export const contaAzulOrderSyncs = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertAdmin, adminClient } = await import('./admin-guard.server')
  await assertAdmin(context.supabase, context.userId)
  const db = await adminClient()
  // Read every page: the "not sent" filter in Pedidos needs the complete list.
  const rows: { order_id: string; status: string; external_number: number | null; situacao: string | null; error: string | null; updated_at: string }[] = []
  for (let from = 0; ; ) {
    const { data, error } = await db.from('conta_azul_order_sync').select('order_id,status,external_number,situacao,error,updated_at').order('order_id').range(from, from + 999)
    if (error) throw new Error('Não foi possível ler os envios da Conta Azul.')
    rows.push(...(data ?? []))
    if (!data?.length) break
    from += data.length
  }
  return rows
})

export const sendOrderToContaAzul = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { orderId: string; situacao: 'EM_ANDAMENTO' | 'APROVADO' }) => {
    if (!/^[0-9a-f-]{36}$/i.test(input?.orderId ?? '') || !['EM_ANDAMENTO', 'APROVADO'].includes(input?.situacao)) throw new Error('Dados inválidos.')
    return input
  })
  .handler(async ({ data, context }) => {
    const { assertAdmin, adminClient } = await import('./admin-guard.server')
    await assertAdmin(context.supabase, context.userId)
    const { syncOrderToContaAzul, ContaAzulApiError } = await import('./conta-azul-api.server')
    try {
      const row = await syncOrderToContaAzul(await adminClient(), data.orderId, data.situacao)
      return { ok: true as const, number: row.external_number ?? null }
    } catch (e) {
      return { ok: false as const, error: e instanceof ContaAzulApiError ? e.message : 'Falha ao enviar à Conta Azul.' }
    }
  })

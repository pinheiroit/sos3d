import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useServerFn } from '@tanstack/react-start'
import { Boxes } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatBRL } from '@/lib/catalog'
import { consignmentOrderPartners, manageConsignment } from '@/lib/consignment.functions'
import { missingOrderExportPrices, orderExportLines, orderExportTotal, type ConsignmentOrderItem } from '@/lib/consignment-order-export'

export type ExportableOrder = {
  id: string
  reference: string
  customer_name: string
  customer_email: string
  user_id: string | null
  status: string
  total: number | string
  consignment_shipment_id: string | null
  order_items: ConsignmentOrderItem[]
}

export function ExportOrderConsignmentDialog({ order, onClose, onChanged, onOpenConsignment }: {
  order: ExportableOrder | null
  onClose: () => void
  onChanged: () => void
  onOpenConsignment: () => void
}) {
  const [partnerId, setPartnerId] = useState('')
  const [notes, setNotes] = useState('')
  const [prices, setPrices] = useState<Record<string, string>>({})
  const partnersFn = useServerFn(consignmentOrderPartners)
  const manageFn = useServerFn(manageConsignment)
  const queryClient = useQueryClient()
  const partners = useQuery({ queryKey: ['consignment-order-partners'], queryFn: partnersFn, enabled: Boolean(order) })

  useEffect(() => {
    setPrices({})
    if (!order) {
      setPartnerId('')
      setNotes('')
      return
    }
    const match = partners.data?.find(partner =>
      (order.user_id && partner.userId === order.user_id) ||
      (order.customer_email && partner.email.toLowerCase() === order.customer_email.toLowerCase()),
    )
    setPartnerId(match?.id ?? '')
    setNotes('')
  }, [order, partners.data])

  const partner = partners.data?.find(item => item.id === partnerId)
  const lines = useMemo(() => orderExportLines(order?.order_items ?? [], partner?.prices ?? {}, prices), [order, partner, prices])
  const missing = missingOrderExportPrices(lines)
  const total = orderExportTotal(lines)

  const mutation = useMutation({
    mutationFn: async () => {
      if (!order || !partnerId) throw new Error('Selecione o cliente habilitado para consignação.')
      if (missing.length) throw new Error('Informe um preço de fornecimento válido para todos os produtos.')
      const exportPrices: Record<string, number> = {}
      for (const line of lines) if (line.productId && line.supply !== null) exportPrices[line.productId] = line.supply
      return await manageFn({ data: { action: 'export_order', orderId: order.id, partnerId, notes, prices: exportPrices } })
    },
    onSuccess: result => {
      const exported = result as { number?: number; total?: number }
      toast.success(`Pedido exportado para a remessa ${exported.number ?? ''}.`, {
        description: 'As vendas estão prontas para o fechamento e o estoque não foi baixado novamente.',
        action: { label: 'Abrir consignação', onClick: onOpenConsignment },
      })
      onClose()
      onChanged()
      void queryClient.invalidateQueries({ queryKey: ['consignment'] })
    },
    onError: error => toast.error('Não foi possível exportar o pedido', { description: error.message }),
  })

  return <Dialog open={Boolean(order)} onOpenChange={open => { if (!open && !mutation.isPending) onClose() }}>
    <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl flex-col overflow-hidden p-0">
      <DialogHeader className="shrink-0 border-b border-border p-5">
        <DialogTitle className="flex items-center gap-2"><Boxes className="size-5" />Exportar venda para consignação</DialogTitle>
        <DialogDescription>{order?.reference} · {order?.customer_name}</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 space-y-5 overflow-y-auto p-5">
        <div className="border-l-2 border-primary pl-3 text-sm text-muted-foreground">
          O pedido original será mantido e vinculado à remessa. A venda entra como recebida e aguardando fechamento, sem nova baixa de estoque.
        </div>
        <div className="space-y-2">
          <Label htmlFor="consignment-order-partner">Cliente habilitado para consignação</Label>
          <Select value={partnerId} onValueChange={value => { setPartnerId(value); setPrices({}) }} disabled={partners.isPending || mutation.isPending}>
            <SelectTrigger id="consignment-order-partner" aria-label="Cliente habilitado para consignação">
              <SelectValue placeholder={partners.isPending ? 'Carregando clientes…' : 'Selecione o parceiro'} />
            </SelectTrigger>
            <SelectContent>
              {(partners.data ?? []).map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {partners.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os clientes habilitados.</p>}
          {partners.data?.length === 0 && <p className="text-sm text-muted-foreground">Habilite um cliente em Consignação → Parceiros antes de exportar.</p>}
        </div>
        {partner && <div className="space-y-3">
          <h3 className="font-semibold">Conferência do fornecimento</h3>
          {lines.map((line, index) => <div key={`${line.productId}-${index}`} className="grid gap-1 border-b border-border pb-3 text-sm sm:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <p className="break-words font-medium">{line.qty} × {line.name}</p>
              <p className="text-muted-foreground">Venda original: {formatBRL(line.retailUnit)} / un.</p>
            </div>
            <div className="space-y-1 sm:w-44">
              <Label htmlFor={`supply-${index}`}>Fornecimento R$ / un.</Label>
              <Input id={`supply-${index}`} type="number" inputMode="decimal" min="0.01" max="100000000" step="0.01" disabled={!line.productId || mutation.isPending} value={line.productId ? prices[line.productId] ?? partner.prices[line.productId]?.supply ?? '' : ''} onChange={event => { const productId = line.productId; if (productId) setPrices(previous => ({ ...previous, [productId]: event.target.value })) }} />
              <p className="sm:text-right">Total: <strong>{formatBRL(line.total)}</strong></p>
              {!line.productId && <p className="text-destructive">Item sem vínculo com o catálogo.</p>}
            </div>
          </div>)}
          {missing.length > 0 && <p role="alert" className="text-sm text-destructive">Informe o preço de fornecimento dos itens acima; não é necessário cadastrá-lo previamente no parceiro.</p>}
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span>Total original do pedido: {formatBRL(Number(order?.total ?? 0))}</span>
            <strong>Total a receber pelo fornecimento: {formatBRL(total)}</strong>
          </div>
        </div>}
        <div className="space-y-2">
          <Label htmlFor="consignment-order-notes">Observações da remessa (opcional)</Label>
          <Textarea id="consignment-order-notes" disabled={mutation.isPending} value={notes} onChange={event => setNotes(event.target.value)} maxLength={4000} placeholder="Conferência, lote ou outra informação da operação" />
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-border p-4">
        <Button variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancelar</Button>
        <Button variant="tech" disabled={!partnerId || missing.length > 0 || !lines.length || mutation.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? 'Exportando…' : 'Exportar para fechamento'}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
}

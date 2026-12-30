import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { myFiscalProfile, saveMyFiscalProfile } from '@/lib/customer-profile.functions'
import { missingFiscalFields } from '@/lib/customer-fiscal'
import { stateCode } from '@/lib/brazil-locations'
import { CepStatusText, CitySelect, StateSelect, useCepLookup } from '@/components/AddressLocationFields'

const profileOptions = { queryKey: ['my-fiscal-profile'], queryFn: () => myFiscalProfile() }
export const Route = createFileRoute('/_authenticated/cadastro')({
  loader: ({ context }) => context.queryClient.ensureQueryData(profileOptions),
  head: () => ({ meta: [
    { title: 'Meu cadastro fiscal | SOS.3D' },
    { name: 'description', content: 'Atualize seus dados de contato e endereço para emissão de nota fiscal na SOS.3D.' },
    { property: 'og:title', content: 'Meu cadastro fiscal | SOS.3D' },
    { property: 'og:description', content: 'Dados fiscais e endereço do cliente SOS.3D.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: CustomerProfile,
})
function CustomerProfile() {
  const { data } = useSuspenseQuery(profileOptions)
  const [form, setForm] = useState({ requires_invoice: data?.requires_invoice ?? false, name: data?.name ?? '', phone: data?.phone ?? '', document: data?.document ?? '', street: data?.street ?? '', number: data?.number ?? '', neighborhood: data?.neighborhood ?? '', city: data?.city ?? '', state: data?.state ?? '', zip: data?.zip ?? '', complement: data?.complement ?? '' })
  const cep = useCepLookup((address) => setForm((prev) => ({ ...prev, state: address.state, city: address.city, street: address.street || prev.street, neighborhood: address.neighborhood || prev.neighborhood })))
  const save = useMutation({ mutationFn: () => saveMyFiscalProfile({ data: form }), onSuccess: () => toast.success('Cadastro fiscal atualizado'), onError: (e: Error) => toast.error(e.message) })
  return <main className="container-page max-w-3xl py-12">
    <h1 className="text-3xl font-bold">Meu cadastro</h1>
    <form className="mt-8 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const missing = missingFiscalFields(form); if (missing.length) { toast.error(`Preencha os dados fiscais: ${missing.join(', ')}`); return; } save.mutate(); }}>
      <div className="flex items-center gap-3 sm:col-span-2"><Checkbox id="my-requires-invoice" checked={form.requires_invoice} disabled /><Label htmlFor="my-requires-invoice">Cliente precisa de nota fiscal</Label></div>
      {([['name','Nome completo'],['phone','Telefone'],['document','CPF / CNPJ'],['zip','CEP'],['street','Endereço'],['number','Número'],['neighborhood','Bairro'],['complement','Complemento']] as const).map(([key,label]) => <div key={key}>
        <Label htmlFor={`fiscal-${key}`}>{label}{key === 'name' || (form.requires_invoice && key !== 'complement') ? ' *' : ''}</Label>
        <Input id={`fiscal-${key}`} className="mt-2" required={key === 'name' || (form.requires_invoice && key !== 'complement')} value={form[key]} {...(key === 'zip' ? { inputMode: 'numeric' as const, placeholder: '00000-000' } : {})} onChange={e => { const value = e.target.value; setForm(prev => ({ ...prev, [key]: value })); if (key === 'zip') cep.lookup(value) }} />
        {key === 'zip' && <CepStatusText status={cep.status} />}
      </div>)}
      <div>
        <Label htmlFor="fiscal-state">Estado{form.requires_invoice ? ' *' : ''}</Label>
        <StateSelect id="fiscal-state" className="mt-2" value={form.state} onChange={uf => setForm(prev => ({ ...prev, state: uf, city: stateCode(prev.state) === uf ? prev.city : '' }))} />
      </div>
      <div>
        <Label htmlFor="fiscal-city">Cidade{form.requires_invoice ? ' *' : ''}</Label>
        <CitySelect id="fiscal-city" className="mt-2" state={form.state} value={form.city} onChange={city => setForm(prev => ({ ...prev, city }))} />
      </div>
      <div className="flex flex-wrap gap-3 sm:col-span-2"><Button type="submit" variant="cta" disabled={save.isPending}>Salvar cadastro</Button><Button asChild variant="outline"><Link to="/checkout">Voltar ao pedido</Link></Button></div>
    </form>
  </main>
}
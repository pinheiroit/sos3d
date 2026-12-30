import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { missingFiscalFields } from "@/lib/customer-fiscal";
import { stateCode } from "@/lib/brazil-locations";
import { CepStatusText, CitySelect, StateSelect, useCepLookup } from "@/components/AddressLocationFields";
import { saveCustomer, type UnifiedCustomer } from "@/lib/admin.functions";

export type CustomerForm = {
  requires_invoice: boolean;
  id?: string | undefined;
  userId?: string | undefined;
  name: string;
  email: string;
  phone: string;
  document: string;
  zip: string;
  street: string;
  neighborhood: string;
  number: string;
  complement: string;
  city: string;
  state: string;
  notes: string;
};

export const emptyCustomer: CustomerForm = {
  requires_invoice: false,
  name: "",
  email: "",
  phone: "",
  document: "",
  zip: "",
  street: "",
  neighborhood: "",
  number: "",
  complement: "",
  city: "",
  state: "",
  notes: "",
};

export function customerToForm(c: UnifiedCustomer): CustomerForm {
    return {
      requires_invoice: c.requires_invoice,
      id: c.customerId ?? undefined,
      userId: c.userId ?? undefined,
      name: c.name,
      email: c.email,
      phone: c.phone,
      document: c.document,
      zip: c.zip,
      street: c.street,
      neighborhood: c.neighborhood,
      number: c.number,
      complement: c.complement,
      city: c.city,
      state: c.state,
      notes: c.notes,
    };
  }

export function CustomerRegistrationDialog({ form, setForm }: {
  form: CustomerForm | null;
  setForm: (form: CustomerForm | null) => void;
}) {
  const queryClient = useQueryClient();
  // Address lookups answer later than the keystroke: always merge into the newest form values.
  const formRef = useRef(form);
  formRef.current = form;
  const patch = (change: (current: CustomerForm) => Partial<CustomerForm>) => {
    const current = formRef.current;
    if (!current) return;
    const next = { ...current, ...change(current) };
    formRef.current = next;
    setForm(next);
  };
  const cep = useCepLookup((address) => patch((current) => ({
    state: address.state, city: address.city,
    street: address.street || current.street, neighborhood: address.neighborhood || current.neighborhood,
  })));
  const saveCustomerMutation = useMutation({
    mutationFn: (values: CustomerForm) => saveCustomer({ data: values } as never),
    onSuccess: () => {
      toast.success("Cliente salvo");
      setForm(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
      void queryClient.invalidateQueries({ queryKey: ["telesales-customers"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (e: Error) => toast.error("Erro ao salvar cliente", { description: e.message }),
  });

  return (
      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] flex-col overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="shrink-0 border-b border-border p-5 pr-10">
            <DialogTitle>
              {form?.id || form?.userId ? "Editar cliente" : "Novo cliente"}
            </DialogTitle>
          </DialogHeader>
          {form && (
            <div className="grid min-h-0 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-lg border border-border bg-muted p-4 sm:col-span-2">
                <Checkbox id="customer-requires-invoice" checked={form.requires_invoice} onCheckedChange={(checked) => setForm({ ...form, requires_invoice: checked === true })} />
                <Label className="cursor-pointer font-semibold" htmlFor="customer-requires-invoice">Cliente precisa de nota fiscal</Label>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="customer-name">Nome*</Label>
                <Input
                  id="customer-name"
                  className="mt-1"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <Label>E-mail</Label>
                <Input
                  className="mt-1"
                  value={form.email}
                  disabled={Boolean(form.userId)}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                {form.userId && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    E-mail de login da conta no site.
                  </p>
                )}
              </div>
              <div>
                <Label>Telefone{form.requires_invoice ? '*' : ''}</Label>
                <Input
                  className="mt-1"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <Label>CPF / CNPJ{form.requires_invoice ? '*' : ''}</Label>
                <Input
                  className="mt-1"
                  value={form.document}
                  onChange={(e) => setForm({ ...form, document: e.target.value })}
                />
              </div>
              <div>
                <Label>CEP{form.requires_invoice ? '*' : ''}</Label>
                <Input
                  className="mt-1"
                  value={form.zip}
                  inputMode="numeric"
                  placeholder="00000-000"
                  onChange={(e) => { setForm({ ...form, zip: e.target.value }); cep.lookup(e.target.value); }}
                />
                <CepStatusText status={cep.status} />
              </div>
              <div className="sm:col-span-2">
                <Label>Endereço{form.requires_invoice ? '*' : ''}</Label>
                <Input
                  className="mt-1"
                  value={form.street}
                  onChange={(e) => setForm({ ...form, street: e.target.value })}
                />
              </div>
              <div>
                <Label>Número{form.requires_invoice ? '*' : ''}</Label>
                <Input
                  className="mt-1"
                  value={form.number}
                  onChange={(e) => setForm({ ...form, number: e.target.value })}
                />
              </div>
              <div>
                <Label>Bairro{form.requires_invoice ? '*' : ''}</Label>
                <Input className="mt-1" required={form.requires_invoice} value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} />
              </div>
              <div>
                <Label>Complemento</Label>
                <Input
                  className="mt-1"
                  value={form.complement}
                  onChange={(e) => setForm({ ...form, complement: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="customer-state">Estado{form.requires_invoice ? '*' : ''}</Label>
                <StateSelect
                  id="customer-state"
                  className="mt-1"
                  value={form.state}
                  onChange={(uf) => patch((current) => ({ state: uf, city: stateCode(current.state) === uf ? current.city : "" }))}
                />
              </div>
              <div>
                <Label htmlFor="customer-city">Cidade{form.requires_invoice ? '*' : ''}</Label>
                <CitySelect
                  id="customer-city"
                  className="mt-1"
                  state={form.state}
                  value={form.city}
                  onChange={(city) => patch(() => ({ city }))}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Observações</Label>
                <Textarea
                  className="mt-1"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button variant="outline" onClick={() => setForm(null)}>
                  Cancelar
                </Button>
                <Button
                  variant="cta"
                  disabled={saveCustomerMutation.isPending}
                  onClick={() => {
                    const missing = missingFiscalFields(form);
                    if (missing.length) { toast.error("Dados obrigatórios para nota fiscal", { description: missing.join(", ") }); return; }
                    saveCustomerMutation.mutate(form);
                  }}
                >
                  Salvar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
  );
}

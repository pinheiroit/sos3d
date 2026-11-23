import { describe, expect, it } from 'vitest'
import { assertFiscalCustomer, checkoutFieldRequirements, missingFiscalFields } from './customer-fiscal'
const complete = { requires_invoice: true, phone: '(68) 99948-4082', document: '55.891.067/0001-55', street: 'Travessa do Canal', number: '60', neighborhood: 'Distrito Industrial', city: 'Rio Branco', state: 'AC', zip: '69920-199' }
describe('mandatory fiscal customer data', () => {
  it('does not require fiscal data for pickup without an invoice', () => {
    expect(checkoutFieldRequirements(false, 'coleta')).toEqual({ phone: false, document: false, address: false })
  })
  it('requires all fiscal data for pickup with an invoice', () => {
    expect(checkoutFieldRequirements(true, 'coleta')).toEqual({ phone: true, document: true, address: true })
  })
  it('keeps the delivery address required without demanding fiscal identification', () => {
    expect(checkoutFieldRequirements(false, 'entrega')).toEqual({ phone: false, document: false, address: true })
  })
  it('allows missing fiscal data when the invoice flag is unchecked', () => {
    expect(missingFiscalFields({ requires_invoice: false })).toEqual([])
    expect(() => assertFiscalCustomer({ requires_invoice: false })).not.toThrow()
  })
  it('requires fiscal data when the invoice flag is checked', () => {
    expect(missingFiscalFields({ requires_invoice: true })).toEqual(['Telefone', 'CPF / CNPJ', 'Endereço', 'Número', 'Bairro', 'Cidade', 'Estado', 'CEP'])
    expect(() => assertFiscalCustomer({ requires_invoice: true })).toThrow('Cadastro fiscal incompleto')
  })
  for (const [key,label] of [['phone','Telefone'],['document','CPF / CNPJ'],['street','Endereço'],['neighborhood','Bairro'],['city','Cidade'],['zip','CEP']] as const) {
    it(`blocks sales and integration without ${key}`, () => {
      expect(missingFiscalFields({ ...complete, [key]: '' })).toContain(label)
      expect(() => assertFiscalCustomer({ ...complete, [key]: '' })).toThrow('Vá ao cadastro do cliente')
    })
  }
  it('accepts complete CNPJ and CPF customers', () => {
    expect(missingFiscalFields(complete)).toEqual([])
    expect(missingFiscalFields({ ...complete, document: '529.982.247-25' })).toEqual([])
  })
  it('rejects malformed phone, document and CEP', () => {
    expect(missingFiscalFields({ ...complete, phone: '123', document: '11111111111', zip: '123' })).toEqual(['Telefone','CPF / CNPJ','CEP'])
  })
})
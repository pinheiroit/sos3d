import { describe, expect, it } from 'vitest'
import { cityName, filterCities, matchCity, parseCepResponse, stateCode } from './brazil-locations'

describe('Brazilian address helpers', () => {
  it('turns a state name or code into the two-letter code', () => {
    expect(stateCode('Acre')).toBe('AC')
    expect(stateCode(' acre ')).toBe('AC')
    expect(stateCode('PARAÍBA')).toBe('PB')
    expect(stateCode('sp')).toBe('SP')
    expect(stateCode('Acree')).toBeNull()
    expect(stateCode('')).toBeNull()
  })
  it('finds the official city for a stored spelling', () => {
    const cities = ['Acrelândia', 'Cruzeiro do Sul', 'Rio Branco']
    expect(matchCity(cities, 'RIO BRANCO')).toBe('Rio Branco')
    expect(matchCity(cities, 'acrelandia')).toBe('Acrelândia')
    expect(matchCity(cities, 'Cruzeiro do Sul - AC')).toBe('Cruzeiro do Sul')
    expect(matchCity(cities, 'Manaus')).toBeNull()
    expect(cityName('Acrelândia')).toBe('Acrelandia')
    expect(filterCities(cities, 'acrel')).toEqual(['Acrelândia'])
  })
  it('reads state and city from the CEP services', () => {
    expect(parseCepResponse({ cep: '69918-358', logradouro: 'Rua A', bairro: 'Centro', localidade: 'Rio Branco', uf: 'AC' }))
      .toEqual({ state: 'AC', city: 'Rio Branco', street: 'Rua A', neighborhood: 'Centro' })
    expect(parseCepResponse({ cep: '69980000', state: 'AC', city: 'Cruzeiro do Sul', neighborhood: null, street: null }))
      .toEqual({ state: 'AC', city: 'Cruzeiro do Sul', street: '', neighborhood: '' })
    expect(parseCepResponse({ erro: true })).toBeNull()
    expect(parseCepResponse(null)).toBeNull()
  })
})

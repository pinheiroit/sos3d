/** Brazilian states, city lists and CEP lookup shared by every address form. Client-safe. */
export const BRAZIL_STATES = [
  ['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'], ['AM', 'Amazonas'], ['BA', 'Bahia'], ['CE', 'Ceará'], ['DF', 'Distrito Federal'],
  ['ES', 'Espírito Santo'], ['GO', 'Goiás'], ['MA', 'Maranhão'], ['MT', 'Mato Grosso'], ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'],
  ['PA', 'Pará'], ['PB', 'Paraíba'], ['PR', 'Paraná'], ['PE', 'Pernambuco'], ['PI', 'Piauí'], ['RJ', 'Rio de Janeiro'],
  ['RN', 'Rio Grande do Norte'], ['RS', 'Rio Grande do Sul'], ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'],
  ['SP', 'São Paulo'], ['SE', 'Sergipe'], ['TO', 'Tocantins'],
] as const

export const plainText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
const UFS = new Set<string>(BRAZIL_STATES.map(([uf]) => uf))
const BY_NAME = new Map<string, string>(BRAZIL_STATES.map(([uf, name]) => [plainText(name).toUpperCase(), uf]))

/** Two-letter UF from a UF or a state name in any case/accent ("acre", "PARAÍBA"); null when unknown. */
export function stateCode(state: string | null | undefined) {
  const s = plainText(state ?? '').toUpperCase()
  if (UFS.has(s)) return s
  return BY_NAME.get(s) ?? null
}

/** City without accents and without a trailing UF ("Cruzeiro do Sul - AC" -> "Cruzeiro do Sul"). */
export function cityName(city: string | null | undefined) {
  const c = plainText(city ?? '')
  const m = /^(.*\S)\s*[-/,]\s*([A-Za-z]{2})$/.exec(c)
  return m?.[1] && UFS.has((m[2] ?? '').toUpperCase()) ? m[1].trim() : c
}

/** Official spelling of a stored city inside a state's city list, ignoring case, accents and UF suffix. */
export function matchCity(cities: readonly string[], value: string | null | undefined) {
  const wanted = cityName(value).toLowerCase()
  if (!wanted) return null
  return cities.find((c) => plainText(c).toLowerCase() === wanted) ?? null
}

export function filterCities(cities: readonly string[], search: string) {
  const q = plainText(search).toLowerCase()
  return q ? cities.filter((c) => plainText(c).toLowerCase().includes(q)) : [...cities]
}

export const cepDigits = (value: string | null | undefined) => (value ?? '').replace(/\D/g, '')

export type CepAddress = { state: string; city: string; street: string; neighborhood: string }

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Reads a ViaCEP or BrasilAPI answer; null when the CEP does not exist or the state is not a valid UF. */
export function parseCepResponse(body: unknown): CepAddress | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  if (b['erro']) return null
  const state = stateCode(text(b['uf']) || text(b['state']))
  const city = text(b['localidade']) || text(b['city'])
  if (!state || !city) return null
  return { state, city, street: text(b['logradouro']) || text(b['street']), neighborhood: text(b['bairro']) || text(b['neighborhood']) }
}

async function getJson(url: string) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (response.status === 404 || response.status === 400) return null
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as unknown
}

/** Looks the CEP up on ViaCEP, falling back to BrasilAPI. Returns null when the CEP is unknown; throws when both are unreachable. */
export async function lookupCep(zip: string): Promise<CepAddress | null> {
  const cep = cepDigits(zip)
  if (cep.length !== 8) return null
  try {
    return parseCepResponse(await getJson(`https://viacep.com.br/ws/${cep}/json/`))
  } catch {
    return parseCepResponse(await getJson(`https://brasilapi.com.br/api/cep/v1/${cep}`))
  }
}

/** Official IBGE city names of a state, alphabetical. */
export async function fetchCities(uf: string): Promise<string[]> {
  const body = await getJson(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`)
  if (!Array.isArray(body)) throw new Error('Lista de cidades indisponível')
  return body.map((c) => text((c as Record<string, unknown>)['nome'])).filter(Boolean)
}

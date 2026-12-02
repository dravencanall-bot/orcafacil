import { soDigitos } from './formato.js'

// Busca o endereço pelo CEP no ViaCEP (grátis, sem cadastro). Devolve null se não achar.
export async function buscarCep(cep) {
  const d = soDigitos(cep)
  if (d.length !== 8) return null
  const r = await fetch(`https://viacep.com.br/ws/${d}/json/`)
  if (!r.ok) throw new Error('falha')
  const j = await r.json()
  if (!j || j.erro) return null
  return { rua: j.logradouro || '', bairro: j.bairro || '', cidade: j.localidade || '', uf: j.uf || '' }
}

// "Rua das Flores, 120 - Centro, Canoas/RS"
export function montarEndereco(e, numero = '') {
  const ruaNum = [e.rua, String(numero).trim()].filter(Boolean).join(', ')
  const lugar = [e.bairro, [e.cidade, e.uf].filter(Boolean).join('/')].filter(Boolean).join(', ')
  return [ruaNum, lugar].filter(Boolean).join(' - ')
}

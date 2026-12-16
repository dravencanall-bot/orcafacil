import { listarDocs } from './dados.js'
import { soDigitos, formatarTelefone } from './formato.js'

// Clientes já usados em orçamentos e recibos (sem banco novo: sai dos documentos que já existem).
const chave = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export function clientesSalvos() {
  const vistos = new Map()
  for (const d of listarDocs()) { // do mais novo pro mais velho
    const c = d.cliente || {}
    const k = chave(c.nome)
    if (!k || k === 'cliente') continue
    const tel = soDigitos(c.telefone)
    const ja = vistos.get(k)
    if (!ja) vistos.set(k, { nome: c.nome.trim(), telefone: tel ? formatarTelefone(c.telefone) : '', endereco: (c.endereco || '').trim(), vezes: 1 })
    else {
      ja.vezes++
      if (!ja.telefone && tel) ja.telefone = formatarTelefone(c.telefone)
      if (!ja.endereco && c.endereco) ja.endereco = c.endereco.trim()
    }
  }
  return [...vistos.values()]
}

// "hir" acha "Hiram"; "silva" acha "João da Silva". Quem começa com o texto vem primeiro.
export function buscarClientes(texto, lista = clientesSalvos(), limite = 5) {
  const t = chave(texto)
  if (t.length < 2) return []
  const comeca = [], meio = []
  for (const c of lista) {
    const n = chave(c.nome)
    if (n === t) continue // já está escrito igualzinho
    if (n.startsWith(t)) comeca.push(c)
    else if (n.split(' ').some((p) => p.startsWith(t)) || n.includes(t)) meio.push(c)
  }
  return [...comeca, ...meio].slice(0, limite)
}

// Arruma número copiado de qualquer jeito: "+55 51 98888-7777", "051988887777", "5551988887777"...
export function arrumarTelefone(txt) {
  let d = soDigitos(txt)
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2)
  if (d.length >= 11 && d.startsWith('0')) d = d.slice(1) // 0 de longa distância
  if (d.length === 12 && d.startsWith('0')) d = d.slice(1)
  if (d.length === 10 || d.length === 11) return formatarTelefone(d)
  return null // não parece telefone
}

// Agenda do celular (Chrome no Android). iPhone e computador não deixam.
export const temAgenda = () => typeof navigator !== 'undefined' && 'contacts' in navigator && typeof window !== 'undefined' && 'ContactsManager' in window

export async function escolherDaAgenda() {
  const [c] = await navigator.contacts.select(['name', 'tel'], { multiple: false })
  if (!c) return null
  const tels = (c.tel || []).map(arrumarTelefone).filter(Boolean)
  const celular = tels.find((t) => soDigitos(t).length === 11) || tels[0] || ''
  return { nome: ((c.name || [])[0] || '').trim(), telefone: celular || ((c.tel || [])[0] || '').trim() }
}

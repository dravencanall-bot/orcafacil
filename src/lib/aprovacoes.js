// "O cliente aprovou seu orçamento": o cliente toca em "Aprovar" no link
// e o app do profissional confere de tempos em tempos (vale no plano grátis também).
import { useEffect, useState } from 'react'
import { supabase, nuvemAtiva } from './supabase.js'
import { pegarDoc, salvarDoc, comStatus } from './dados.js'
import { soltarConfete } from '../components/Confete.jsx'

const CHAVE_VISTAS = 'of_aprovacoes_vistas'
let estado = { mapa: {}, novas: [], versao: 0, pronto: false }
const ouvintes = new Set()
const mudar = (m) => { estado = { ...estado, ...m }; ouvintes.forEach((f) => f(estado)) }

const lerVistas = () => { try { return JSON.parse(localStorage.getItem(CHAVE_VISTAS)) || {} } catch { return {} } }
const gravarVistas = (v) => { try { localStorage.setItem(CHAVE_VISTAS, JSON.stringify(v)) } catch { /* sem espaço */ } }

export function useAprovacoes() {
  const [e, setE] = useState(estado)
  useEffect(() => { ouvintes.add(setE); return () => ouvintes.delete(setE) }, [])
  return e
}

// Página do cliente: grava a aprovação. Devolve a data, ou null se não deu
// (ex.: sem internet ou o SQL da aprovação ainda não foi rodado no Supabase).
export async function aprovarNoServidor(id, nome) {
  if (!nuvemAtiva || !id) return null
  const { data, error } = await supabase.rpc('aprovar_orcamento', { codigo: id, nome: nome || null })
  return error ? null : data
}

export async function aprovacaoPublica(id) {
  if (!nuvemAtiva || !id) return null
  const { data, error } = await supabase.rpc('aprovacao_publica', { codigo: id })
  return error ? null : data
}

// Coloca o orçamento como "Aprovado" na cópia do aparelho (se ainda não estava aprovado, pago ou recusado).
async function aplicarNoAparelho(a) {
  const d = pegarDoc(a.doc_id)
  if (!d || d.tipo === 'recibo') return false
  const jaTem = d.aprovadoCliente?.em
  const mudarSituacao = ['rascunho', 'enviado', undefined, null, ''].includes(d.status)
  if (jaTem && !mudarSituacao) return false
  const novo = { ...(mudarSituacao ? comStatus(d, 'aprovado') : d), aprovadoCliente: { em: a.em, nome: a.nome || '' } }
  if (mudarSituacao) novo.aprovadoEm = d.aprovadoEm || a.em
  await salvarDoc(novo).catch(() => {})
  return true
}

let buscando = false
export async function atualizarAprovacoes() {
  if (!nuvemAtiva || buscando) return
  buscando = true
  try {
    const desde = new Date(Date.now() - 120 * 86400000).toISOString()
    const { data, error } = await supabase.from('aprovacoes').select('doc_id, nome, em').gte('em', desde).order('em', { ascending: false })
    if (error || !data) return
    let mudou = false
    for (const a of data) if (await aplicarNoAparelho(a)) mudou = true

    const vistas = lerVistas()
    const primeiraVez = !vistas._iniciado
    const mapa = {}
    for (const a of data) mapa[a.doc_id] = a
    // Na primeira vez neste aparelho, não enche a tela de avisos antigos.
    const novas = primeiraVez ? [] : data.filter((a) => !vistas[a.doc_id] && pegarDoc(a.doc_id))
    if (primeiraVez) {
      const v = { _iniciado: true }
      for (const a of data) v[a.doc_id] = a.em
      gravarVistas(v)
    }
    const antes = new Set(estado.novas.map((a) => a.doc_id))
    if (novas.some((a) => !antes.has(a.doc_id))) soltarConfete()
    mudar({ mapa, novas, pronto: true, versao: mudou ? estado.versao + 1 : estado.versao })
  } finally {
    buscando = false
  }
}

// Tira o aviso da tela (o profissional já viu).
export function marcarAprovacaoVista(docId) {
  if (!estado.mapa[docId]) return
  const v = lerVistas()
  v[docId] = estado.mapa[docId].em
  gravarVistas(v)
  mudar({ novas: estado.novas.filter((a) => a.doc_id !== docId) })
}

export const limparAprovacoes = () => { try { localStorage.removeItem(CHAVE_VISTAS) } catch { /* */ } mudar({ mapa: {}, novas: [], pronto: false }) }

if (nuvemAtiva && typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && estado.pronto) atualizarAprovacoes() })
  setInterval(() => { if (document.visibilityState === 'visible' && estado.pronto) atualizarAprovacoes() }, 30000)
}

// Chat "Fala que eu monto": a pessoa conta o serviço do jeito dela e o app monta o orçamento.
// - Com a IA ligada (ANTHROPIC_API_KEY na Vercel + voz-ia.sql), a IA entende a conversa toda.
// - Sem IA, o próprio celular lê: itens e valores (lerFala), tempo ("2 dias"), km, idas e oficina.
import { supabase, nuvemAtiva } from './supabase.js'
import { lerFala } from './voz.js'
import { lerNumero } from './formato.js'

const CHAVE = 'of_rascunho'
export function guardarRascunho(r) { try { sessionStorage.setItem(CHAVE, JSON.stringify(r)) } catch { /* */ } }
export function lerRascunho() { try { return JSON.parse(sessionStorage.getItem(CHAVE)) } catch { return null } }

const PALAVRAS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, 'três': 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, meio: 0.5, meia: 0.5 }
const NUM = '(\\d+(?:[.,]\\d+)?|um|uma|dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|meio|meia)'
const numero = (t) => {
  const k = String(t || '').toLowerCase()
  return PALAVRAS[k] ?? PALAVRAS[k.normalize('NFD').replace(/[̀-ͯ]/g, '')] ?? lerNumero(k)
}

// Tira da fala o tempo, os km e as idas (pra não virarem item do orçamento) e devolve o que achou.
export function lerDetalhes(texto) {
  let t = ` ${String(texto || '')} `
  const achado = {}
  const tirar = (re, f) => { t = t.replace(re, (...m) => { f(m); return ' ' }) }

  tirar(new RegExp(`(?:\\b(?:uns|umas|em|leva|levo|vai levar|de)\\s+)?${NUM}\\s*(?:e\\s+meio\\s+)?(dias?|horas?|hs?\\b|semanas?)(?:\\s+de\\s+(?:servi[cç]o|trabalho))?`, 'gi'), (m) => {
    if (achado.tempo) return
    let v = numero(m[1])
    if (/e\s+meio/i.test(m[0])) v += 0.5
    const u = m[2].toLowerCase()
    if (/^semana/.test(u)) { achado.tempo = String(v * 5); achado.unidade = 'dias' } else if (/^dia/.test(u)) { achado.tempo = String(v).replace('.', ','); achado.unidade = 'dias' } else { achado.tempo = String(v).replace('.', ','); achado.unidade = 'horas' }
  })
  tirar(/\bmeio\s+dia\b/gi, () => { if (!achado.tempo) { achado.tempo = '4'; achado.unidade = 'horas' } })
  tirar(new RegExp(`(?:\\b(?:uns|umas|a|fica a|de)\\s+)?${NUM}\\s*(?:km|quil[oô]metros?)\\b(?:\\s+daqui)?`, 'gi'), (m) => { achado.km = String(numero(m[1])); achado.onde = 'cliente' })
  tirar(new RegExp(`${NUM}\\s+(?:idas|visitas|vezes)(?:\\s+(?:l[aá]|at[eé] l[aá]))?`, 'gi'), (m) => { achado.idas = String(numero(m[1])) })
  tirar(/\b(?:na|aqui na|l[aá] na)\s+(?:minha\s+)?(?:oficina|marcenaria|serralheria|garagem|loja)\b/gi, () => { achado.onde = 'oficina' })
  tirar(/\bna casa d[oa] cliente\b/gi, () => { if (!achado.onde) achado.onde = 'cliente' })
  tirar(/\b(?:com|levo|levar|vou levar)\s+(?:um\s+|o\s+meu\s+|meu\s+)?ajudante\b/gi, () => { achado.ajudante = true })
  // "cliente é o João", "pra dona Maria", "pro seu Pedro"
  tirar(/\b(?:o\s+|a\s+)?(?:nome\s+d[oa]\s+)?cliente\s+(?:[eé]|se chama|chama|:)\s+(?:o\s+|a\s+)?((?:dona|seu|sr\.?|sra\.?)\s+)?([A-Za-zÀ-ú]{3,})/gi, (m) => { achado.cliente = cap(`${m[1] || ''}${m[2]}`) })
  tirar(/\b(?:pr[ao]|para\s+[ao])\s+((?:dona|seu)\s+[A-ZÀ-Úa-zà-ú]{3,})/gi, (m) => { if (!achado.cliente) achado.cliente = cap(m[1]) })
  return { ...achado, resto: t.replace(/\s+/g, ' ').trim() }
}
const cap = (s) => s.trim().replace(/\s+/g, ' ').replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase())

// Junta o que a pessoa acabou de falar no rascunho (sem IA).
export function juntarLocal(rasc, texto, pergunta) {
  const r = { ...rasc, itens: [...(rasc.itens || [])] }
  const limpo = String(texto || '').trim()
  // Respondendo uma pergunta direta do app
  if (pergunta === 'cliente') {
    if (!/^(pular|n[aã]o sei|depois)$/i.test(limpo)) r.cliente = cap(limpo.replace(/^(o|a|é|e|cliente|nome)\s+/i, '').slice(0, 60))
    r.pulouCliente = true
    return r
  }
  if (pergunta === 'tempo' && /^\d+([.,]\d+)?$/.test(limpo)) { r.tempo = limpo; r.unidade = r.unidade || 'horas'; return r }
  if (pergunta === 'onde' && /^\d+([.,]\d+)?$/.test(limpo)) { r.km = limpo; r.onde = 'cliente'; return r }
  if (pergunta === 'onde' && /^(perto|aqui perto)$/i.test(limpo)) { r.km = '5'; r.onde = 'cliente'; return r }

  const d = lerDetalhes(limpo)
  for (const k of ['tempo', 'unidade', 'km', 'idas', 'onde', 'ajudante', 'cliente']) if (d[k] !== undefined) r[k] = d[k]
  if (pergunta === 'onde' && !d.onde && /n[aã]o|oficina|aqui/i.test(limpo)) r.onde = 'oficina'
  r.itens.push(...lerFala(d.resto))
  return r
}

// Próxima pergunta do app (só o que falta e faz diferença no preço). Tudo pode pular.
export function proximaPergunta(r, comVeiculo) {
  if (!r.itens?.length) return 'servico'
  if (!lerNumero(r.tempo) && !r.pulouTempo) return 'tempo'
  if (comVeiculo && !r.onde && !r.pulouOnde) return 'onde'
  if (!r.cliente && !r.pulouCliente) return 'cliente'
  return null
}

// Chat com IA: manda a conversa e o rascunho, recebe o rascunho completo e a próxima pergunta.
// Sem IA ligada (ou sem conta online), devolve null e o app usa o jeito simples.
export async function conversarComIA({ conversa, rascunho, profissao }) {
  if (!nuvemAtiva) return null
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return null
  let r
  try {
    r = await fetch('/api/orcar-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ conversa, rascunho, profissao }),
    })
  } catch {
    return null
  }
  const corpo = await r.json().catch(() => ({}))
  if (!r.ok) {
    if (corpo.codigo === 'SEM_CHAVE' || corpo.codigo === 'SEM_LOGIN' || r.status === 404) return null
    const e = new Error(corpo.erro || 'A IA não respondeu agora. Continuo do jeito simples.')
    e.codigo = corpo.codigo
    throw e
  }
  const txt = (n) => (Number.isInteger(n) ? String(n) : String(n).replace('.', ','))
  const rs = corpo.rascunho || {}
  return {
    rascunho: {
      cliente: rs.cliente || '',
      itens: (rs.itens || []).map((i) => ({ desc: i.desc, qtd: txt(i.qtd || 1), valor: i.valor ? txt(i.valor) : '', tipo: i.tipo })),
      tempo: rs.tempo ? txt(rs.tempo) : '', unidade: rs.unidade === 'dias' ? 'dias' : 'horas',
      onde: rs.onde || '', km: rs.km ? txt(rs.km) : '', idas: rs.idas ? txt(rs.idas) : '', ajudante: !!rs.ajudante,
    },
    resposta: corpo.resposta || '',
    pronto: !!corpo.pronto,
  }
}

// Indique e ganhe: cada pessoa tem um código (ex.: K7M2QX) e um link orcafechou.vercel.app/?i=K7M2QX.
// Quem cria a conta pelo link ganha 7 dias de Pro; quem indicou ganha 30 dias quando a pessoa paga o Pro.
// As regras ficam no banco (supabase/indicacao.sql).
import { supabase, nuvemAtiva } from './supabase.js'

const CHAVE = 'of_indicado_por'
export const DIAS_QUEM_CHEGA = 7
export const DIAS_QUEM_INDICA = 30
const FORMATO = /^[A-Z0-9]{6}$/

const site = () => (typeof location !== 'undefined' ? location.origin : 'https://orcafechou.vercel.app')

// Link de convite. Sem código (SQL ainda não rodado ou modo local), vai só para o site.
export const linkConvite = (codigo) => (codigo ? `${site()}/?i=${codigo}` : `${site()}/`)

// Guarda o código que veio no link (?i=K7M2QX) para usar quando a pessoa criar a conta.
export function capturarIndicacao() {
  try {
    const c = (new URLSearchParams(location.search).get('i') || '').trim().toUpperCase()
    if (!FORMATO.test(c)) return
    localStorage.setItem(CHAVE, c)
    // Limpa o endereço para a pessoa não compartilhar o código de outro sem querer.
    history.replaceState(null, '', location.pathname + location.hash)
  } catch { /* navegador sem localStorage */ }
}

export function codigoGuardado() {
  try { return localStorage.getItem(CHAVE) || '' } catch { return '' }
}
const esquecer = () => { try { localStorage.removeItem(CHAVE) } catch { /* */ } }

// Nome de quem convidou, para a tela de cadastro ("João te convidou").
export async function quemConvidou(codigo) {
  if (!nuvemAtiva || !codigo) return null
  const { data, error } = await supabase.rpc('indicacao_info', { p_codigo: codigo })
  if (error || !data) return null
  return data
}

// Logo depois de criar a conta: registra quem indicou e libera os 7 dias.
// Devolve true quando os dias de Pro foram dados agora.
export async function registrarIndicacao() {
  const codigo = codigoGuardado()
  if (!nuvemAtiva || !codigo) return false
  const { data, error } = await supabase.rpc('registrar_indicacao', { p_codigo: codigo })
  if (error) return false // SQL ainda não rodado: tenta de novo no próximo login
  esquecer()
  return data?.status === 'ok'
}

export async function minhasIndicacoes() {
  if (!nuvemAtiva) return null
  const { data, error } = await supabase.rpc('minhas_indicacoes')
  if (error || !data) return null
  return data
}

export const mensagemConvite = (link) =>
  `Oi! Tô usando o OrçaFechou pra fazer orçamento e recibo pelo celular, com Pix e o cliente aprovando pelo link. Fica com cara de empresa. Cria sua conta grátis por este link que você ganha ${DIAS_QUEM_CHEGA} dias de Pro: ${link}`

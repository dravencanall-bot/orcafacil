// Cobranças avulsas (sem orçamento no app): ficam salvas pra marcar como pago e fazer o recibo depois.
// Ficam no aparelho e, com login, na tabela "cobrancas" (só o dono vê; NUNCA no perfil, que é público).
import { supabase, nuvemAtiva } from './supabase.js'
import { novoId } from './dados.js'

const CHAVE = 'of_cobrancas'

export function lerCobrancas() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || [] } catch { return [] }
}
const gravarLocal = (l) => { try { localStorage.setItem(CHAVE, JSON.stringify(l)) } catch { /* */ } }

async function subir(lista) {
  if (!nuvemAtiva) return
  const { data } = await supabase.auth.getSession()
  const user = data.session?.user
  if (!user) return
  // Se a tabela ainda não existe (cobrancas.sql não rodado), fica só no aparelho.
  await supabase.from('cobrancas').upsert({ user_id: user.id, dados: { lista }, atualizado_em: new Date().toISOString() })
}

export async function salvarCobrancas(lista) {
  gravarLocal(lista)
  await subir(lista).catch(() => {})
}

// Cria (ou atualiza, se já tem id) e devolve a cobrança salva.
export async function guardarCobranca(c) {
  const lista = lerCobrancas()
  const nova = { ...c, id: c.id || novoId(), criadoEm: c.criadoEm || new Date().toISOString() }
  const i = lista.findIndex((x) => x.id === nova.id)
  if (i >= 0) lista[i] = nova
  else lista.unshift(nova)
  await salvarCobrancas(lista)
  return nova
}

export async function mudarCobranca(id, mudanca) {
  await salvarCobrancas(lerCobrancas().map((c) => (c.id === id ? { ...c, ...mudanca } : c)))
}

export async function apagarCobranca(id) {
  await salvarCobrancas(lerCobrancas().filter((c) => c.id !== id))
}

// Chamado ao entrar na conta: traz as cobranças salvas (ou sobe as que estavam só no aparelho).
export async function baixarCobrancas(user) {
  const { data, error } = await supabase.from('cobrancas').select('dados').eq('user_id', user.id).maybeSingle()
  if (error) return
  if (Array.isArray(data?.dados?.lista)) gravarLocal(data.dados.lista)
  else if (lerCobrancas().length) subir(lerCobrancas()).catch(() => {})
}

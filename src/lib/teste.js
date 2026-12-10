// Teste do Pro: quem manda o 1º orçamento pro cliente ganha 7 dias de Pro (uma vez por conta).
// A regra fica no banco (supabase/funil.sql); aqui só pedimos e comemoramos.
import { supabase, nuvemAtiva } from './supabase.js'
import { contaAtual, atualizarConta, mostrarPresenteTeste } from './conta.js'

export const DIAS_TESTE = 7

// Ainda pode ganhar? (sem Pro, nunca pagou, nunca ganhou teste)
export function podeGanharTeste(conta) {
  if (!nuvemAtiva || !conta) return false
  return !conta.pro && !conta.ja_pagou && !conta.ganhou_teste
}

let pedindo = false
// Chamar logo depois de mandar (ou marcar como enviado/aprovado/pago) um orçamento.
export async function ganharTesteNoEnvio() {
  const { conta, admin } = contaAtual()
  if (admin || pedindo || !podeGanharTeste(conta)) return false
  pedindo = true
  try {
    const { data, error } = await supabase.rpc('ganhar_teste_envio')
    if (error || data?.status !== 'ok') return false // SQL não rodado ou já ganhou
    await atualizarConta()
    mostrarPresenteTeste(data.ate)
    return true
  } finally {
    pedindo = false
  }
}

// Avisos de fim de teste: cada um aparece uma vez só (guardado no aparelho).
const chave = (etapa, ate) => `of_teste_aviso_${etapa}_${String(ate || '').slice(0, 10)}`
export const jaViuAviso = (etapa, ate) => { try { return localStorage.getItem(chave(etapa, ate)) === '1' } catch { return true } }
export const marcarAvisoVisto = (etapa, ate) => { try { localStorage.setItem(chave(etapa, ate), '1') } catch { /* */ } }

// Em que ponto do teste a pessoa está: 'fim-perto' (faltam 2 dias, ~5º dia),
// 'ultimo' (último dia, ~7º dia) ou 'acabou' (até 10 dias depois de acabar). null = nada a avisar.
export function etapaTeste(conta) {
  if (!conta?.pro_ate || conta.ja_pagou !== false) return null
  const ms = new Date(conta.pro_ate) - Date.now()
  const dias = ms / 86400000
  if (conta.pro) {
    if (dias <= 1) return 'ultimo'
    if (dias <= 2) return 'fim-perto'
    return null
  }
  if (conta.ganhou_teste && dias > -10) return 'acabou'
  return null
}

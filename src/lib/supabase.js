import { createClient } from '@supabase/supabase-js'

// Endereço e chave pública do Supabase (configurados na Vercel).
// Sem eles o app funciona no "modo local" (tudo só no aparelho, sem login e sem plano pago).
const url = import.meta.env.VITE_SUPABASE_URL
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

export const nuvemAtiva = Boolean(url && chave)
export const supabase = nuvemAtiva
  ? createClient(url, chave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

export const PLANOS = {
  mensal: { nome: 'Mensal', valor: 14.9, dias: 30, rotulo: 'R$ 14,90 por mês' },
  anual: { nome: 'Anual', valor: 119, dias: 365, rotulo: 'R$ 119 por ano (sai R$ 9,92 por mês)' },
}

// Preço de lançamento: PLANOS vale para os primeiros assinantes; depois entra o preço cheio daqui.
// Ao chegar no total de vagas (contar só quem PAGOU, sem os testes grátis):
//  1. suba os valores em PLANOS, em api/_comum.js e no admin_dar_pro (supabase/schema.sql) e ponha ativo: false;
//  2. quem já era assinante continua pagando o preço de lançamento na renovação (cláusula 3 do contrato do Pro).
export const LANCAMENTO = { ativo: true, vagas: 30, depois: { mensal: 19.9, anual: 159 }, diasParaRenovar: 30 }

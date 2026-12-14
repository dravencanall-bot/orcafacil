// Entrada + restante em parcelas, combinado no orçamento (ex.: 40% de entrada e o resto em 2x).
// doc.plano = { entrada: '400', parcelas: '2' }. Sem plano, tudo funciona como antes (cobra o total).
import { totais, lerNumero } from './formato.js'

const c = (v) => Math.round(v * 100) / 100

export function planoDe(doc) {
  if (!doc || doc.tipo === 'recibo' || !doc.plano) return null
  const { total } = totais(doc)
  const entrada = Math.min(Math.max(lerNumero(doc.plano.entrada), 0), total)
  if (!(entrada > 0)) return null
  const vezes = Math.max(Math.round(lerNumero(doc.plano.parcelas) || 1), 1)
  const resto = c(total - entrada)
  return { total, entrada: c(entrada), vezes, resto, parcela: resto > 0 ? c(resto / vezes) : 0 }
}

// Texto curto: "Entrada R$ 400,00 + 2x de R$ 300,00"
export function textoPlano(p, dinheiro) {
  if (!p) return ''
  if (!(p.resto > 0)) return `Pagamento: ${dinheiro(p.entrada)}`
  return `Entrada ${dinheiro(p.entrada)} + ${p.vezes}x de ${dinheiro(p.parcela)}`
}

// O que o cliente paga AGORA pelo Pix do link: a entrada (se ainda não pagou), senão o que falta.
export function pagarAgora(doc, recebido, falta) {
  const p = planoDe(doc)
  if (p && recebido < p.entrada - 0.005) return { valor: c(p.entrada - recebido), entrada: true, plano: p }
  return { valor: falta, entrada: false, plano: p }
}

// Próxima parte a cobrar, pelo que já foi recebido: Entrada, 1ª parcela, ..., Última parcela.
export function proximaParte(doc, recebido) {
  const p = planoDe(doc)
  if (!p) return null
  if (recebido < p.entrada - 0.005) return { rotulo: 'Entrada', valor: c(p.entrada - recebido) }
  const falta = c(p.total - recebido)
  if (!(falta > 0) || !(p.parcela > 0)) return null
  const pagas = Math.round((recebido - p.entrada) / p.parcela)
  const n = Math.min(pagas + 1, p.vezes)
  const ultima = n >= p.vezes || falta <= p.parcela + 0.005
  return { rotulo: ultima ? 'Última parcela' : `${n}ª parcela`, valor: ultima ? falta : p.parcela }
}

// Recibo de parcela (ex.: marceneiro que cobra 50% de entrada e 50% na entrega).
// Os itens do recibo continuam com o valor TOTAL do serviço; a parcela diz quanto foi pago agora.
// doc.parcela = { ligada: true, valor: '810,00', antes: '0', rotulo: 'Entrada' }
import { totais, lerNumero } from './formato.js'

const centavos = (v) => Math.round(v * 100) / 100

export const RAPIDO_PARCELA = ['Entrada', '1ª parcela', '2ª parcela', '3ª parcela', 'Última parcela']

// null = recibo normal (do valor todo).
export function parcelaDe(doc) {
  if (doc?.tipo !== 'recibo' || !doc.parcela?.ligada) return null
  const { total } = totais(doc)
  const agora = Math.min(Math.max(lerNumero(doc.parcela.valor), 0), total)
  const antes = Math.min(Math.max(lerNumero(doc.parcela.antes), 0), Math.max(total - agora, 0))
  return {
    total, agora, antes,
    pagoAteAgora: centavos(antes + agora),
    falta: centavos(Math.max(total - antes - agora, 0)),
    rotulo: (doc.parcela.rotulo || '').trim(),
  }
}

// Quanto o recibo comprova que entrou no bolso (a parcela, ou o total se for recibo normal).
export function valorRecibo(doc) {
  const p = parcelaDe(doc)
  return p ? p.agora : totais(doc).total
}

// Texto da referência: "à entrada", "à 1ª parcela", ou "a uma parcela".
export function referenciaParcela(rotulo) {
  const r = (rotulo || '').trim()
  if (!r) return 'a uma parcela'
  const artigo = /^(entrada|\d+ª|última|primeira|segunda|terceira|parcela)/i.test(r) ? 'à'
    : /^(sinal|pagamento|adiantamento|\d+º|último|primeiro|segundo|terceiro)/i.test(r) ? 'ao' : 'a'
  return `${artigo} ${r.charAt(0).toLowerCase()}${r.slice(1)}`
}

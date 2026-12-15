// Cobrança e lembrete pelo WhatsApp: quem precisa ser lembrado, quando, e a mensagem pronta.
import { dinheiro, totais, somarDias, hojeISO, dataBR, lerNumero } from './formato.js'
import { gerarPix } from './pix.js'
import { proximaParte } from './entrada.js'

const DIA = 86400000
const dias = (iso) => (iso ? Math.floor((Date.now() - new Date(iso.length === 10 ? iso + 'T12:00:00' : iso)) / DIA) : 0)
// Diferença em dias entre duas datas "AAAA-MM-DD" (positivo = b depois de a).
const entre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DIA)

// Depois de cobrar, espera esse tanto antes de sugerir cobrar de novo.
export const ESPERA_ENTRE_LEMBRETES = 2

// Quanto o cliente já pagou (entrada) e quanto falta.
export function saldo(doc) {
  const { total } = totais(doc)
  const recebido = Math.min(Math.max(lerNumero(doc.recebido), 0), total)
  return { total, recebido, falta: Math.max(total - recebido, 0) }
}

// Situação do vencimento: { atraso, texto, classe }
// atraso > 0 = atrasado; 0 = vence hoje; < 0 = ainda não venceu; null = sem data combinada.
export function situacaoVencimento(doc, hoje = hojeISO()) {
  if (!doc.venceEm) return { atraso: null, texto: 'sem data combinada', classe: '' }
  const atraso = entre(doc.venceEm, hoje)
  if (atraso > 0) return { atraso, texto: atraso === 1 ? 'atrasado 1 dia' : `atrasado ${atraso} dias`, classe: 'atrasado' }
  if (atraso === 0) return { atraso, texto: 'vence hoje', classe: 'hoje' }
  if (atraso === -1) return { atraso, texto: 'vence amanhã', classe: 'perto' }
  return { atraso, texto: `vence ${dataBR(doc.venceEm).slice(0, 5)}`, classe: '' }
}

// Precisa de ação hoje? Atrasado ou vencendo hoje e sem lembrete recente.
// Sem data combinada: aprovado há 1+ dia e sem lembrete recente.
function precisaHoje(doc, diasAprovado) {
  const recente = doc.cobradoEm && dias(doc.cobradoEm) < ESPERA_ENTRE_LEMBRETES
  if (recente) return false
  const { atraso } = situacaoVencimento(doc)
  if (atraso === null) return diasAprovado >= 1
  return atraso >= 0
}

// Tom sugerido: 1º lembrete gentil, 2º direto, a partir do 3º (já atrasado) último aviso.
export function tomSugerido(doc) {
  const n = doc.cobrancas || 0
  const { atraso } = situacaoVencimento(doc)
  if (n >= 2 && (atraso === null || atraso > 0)) return 'firme'
  if (n >= 1) return 'direto'
  return 'gentil'
}

// Aprovados que ainda não foram pagos (cobrar) e enviados sem resposta há 2+ dias (lembrar).
// "hoje" = quantos pedem ação hoje (é o número da bolinha no menu).
export function paraCobrar(docs) {
  const hoje = hojeISO()
  const cobrar = [], lembrar = []
  for (const d of docs) {
    if (d.tipo === 'recibo') continue
    if (d.status === 'aprovado') {
      const dA = dias(d.aprovadoEm || d.data)
      cobrar.push({ doc: d, dias: dA, hoje: precisaHoje(d, dA), venc: situacaoVencimento(d, hoje) })
    } else if (d.status === 'enviado') {
      const venceu = d.validadeDias && somarDias(d.data, d.validadeDias) < hoje
      const espera = dias(d.enviadoEm || d.data)
      const recente = d.cobradoEm && dias(d.cobradoEm) < ESPERA_ENTRE_LEMBRETES
      if (!venceu && espera >= 2) lembrar.push({ doc: d, dias: espera, hoje: !recente })
    }
  }
  // Primeiro quem pede ação hoje; depois o mais atrasado; depois o mais antigo.
  const peso = (c) => (c.venc?.atraso ?? -999)
  const ordem = (a, b) => (b.hoje - a.hoje) || (peso(b) - peso(a)) || (b.dias - a.dias)
  cobrar.sort(ordem); lembrar.sort(ordem)
  return {
    cobrar, lembrar,
    totalCobrar: cobrar.reduce((s, c) => s + saldo(c.doc).falta, 0),
    atrasados: cobrar.filter((c) => c.venc.atraso > 0).length,
    vencemHoje: cobrar.filter((c) => c.venc.atraso === 0).length,
    hoje: cobrar.filter((c) => c.hoje).length + lembrar.filter((c) => c.hoje).length,
  }
}

// Pix copia e cola com o valor que falta (ou null se a chave Pix não estiver certa).
export function pixDaCobranca(doc, perfil) {
  return gerarPix({
    chave: perfil.pixChave, tipo: perfil.pixEscolha, nome: perfil.pixNome || perfil.nome,
    cidade: perfil.cidade, valor: saldo(doc).falta, identificador: `ORC${doc.numero}`,
  })
}

export const TONS = {
  gentil: 'Gentil',
  direto: 'Direto',
  firme: 'Último aviso',
}

export function mensagemCobranca(doc, perfil, link, tom = 'gentil') {
  const nome = (doc.cliente?.nome || '').split(' ')[0]
  const oi = `Olá${nome ? ', ' + nome : ''}!`
  const num = String(doc.numero).padStart(4, '0')
  const { recebido, falta } = saldo(doc)
  const valor = recebido > 0 ? `${dinheiro(falta)} (o restante, já descontando os ${dinheiro(recebido)} que você pagou)` : dinheiro(falta)
  const { atraso } = situacaoVencimento(doc)
  const quando = atraso === null ? '' : atraso > 0 ? `, que venceu em ${dataBR(doc.venceEm)}` : atraso === 0 ? ', que vence hoje' : `, que vence em ${dataBR(doc.venceEm)}`
  const pix = perfil.pixChave ? `\n\nChave Pix: ${perfil.pixChave}${perfil.pixNome ? ` (${perfil.pixNome})` : ''}` : ''
  const pagar = `\n\nVocê paga pelo link, com QR Code Pix e o valor já preenchido:\n${link}${pix}`
  const fim = `\n\n${perfil.nome}`
  if (tom === 'direto') return `${oi} O pagamento do serviço (orçamento nº ${num}) no valor de ${valor}${quando} ainda está em aberto.${pagar}\n\nMe avisa quando fizer, por favor.${fim}`
  if (tom === 'firme') return `${oi} Ainda não identifiquei o pagamento do orçamento nº ${num}, de ${valor}${quando}. Peço que regularize até amanhã, por favor.${pagar}\n\nSe já pagou, me mande o comprovante e desconsidere esta mensagem.${fim}`
  return `${oi} Tudo bem? Passando só para lembrar do pagamento do orçamento nº ${num}, no valor de ${valor}${quando}. 😊${pagar}\n\nObrigado!${fim}`
}

export function mensagemLembrete(doc, perfil, link) {
  const nome = (doc.cliente?.nome || '').split(' ')[0]
  const num = String(doc.numero).padStart(4, '0')
  return `Olá${nome ? ', ' + nome : ''}! Tudo bem? Conseguiu ver o orçamento nº ${num} que te mandei (${dinheiro(totais(doc).total)})?\n\n${link}\n\nSe quiser, posso ajustar alguma coisa ou já combinar a data. 😉\n\n${perfil.nome}`
}

// ── Orçamentos esquecidos ──
// Enviados há 3+ dias, sem resposta, ainda na validade. "hoje" = não foi lembrado faz pouco.
export const DIAS_ESQUECIDO = 3
export function esquecidos(docs) {
  const lista = paraCobrar(docs).lembrar.filter((c) => c.dias >= DIAS_ESQUECIDO)
  return { lista, total: lista.reduce((s, c) => s + totais(c.doc).total, 0) }
}

// No grátis: 1 lembrete por mês na tela inicial. No Pro: quantos quiser.
const CHAVE_LEMBRETE_GRATIS = 'of_lembrete_gratis'
const mesAgora = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}` }
export function lembreteGratisDisponivel() {
  try { return localStorage.getItem(CHAVE_LEMBRETE_GRATIS) !== mesAgora() } catch { return true }
}
export function usarLembreteGratis() {
  try { localStorage.setItem(CHAVE_LEMBRETE_GRATIS, mesAgora()) } catch { /* sem espaço */ }
}

// ── Lembrete de pagamento de uma parte (entrada, 1ª parcela...) ──
// Ex.: marceneiro que cobra 50% de entrada. Valor e chave Pix vão escritos na mensagem.
export const PARTES = ['Entrada', '1ª parcela', '2ª parcela', '3ª parcela', 'Última parcela']

// Sugestão: se ainda não pagou nada e o combinado fala em entrada/%, metade; senão, o que falta.
export function parteSugerida(doc) {
  const { total, recebido, falta } = saldo(doc)
  const prox = proximaParte(doc, recebido) // entrada/parcelas combinadas no orçamento
  if (prox) return prox
  if (recebido <= 0 && /%|entrada|parcel|sinal/i.test(doc.pagamento || '') && total > 0) return { rotulo: 'Entrada', valor: Math.round((total / 2) * 100) / 100 }
  return { rotulo: recebido > 0 ? 'Última parcela' : '', valor: falta }
}

const referencia = (rotulo) => {
  const r = (rotulo || '').trim()
  if (!r) return ''
  const artigo = /^(entrada|\d+ª|última|parcela)/i.test(r) ? 'à' : /^(sinal|pagamento|adiantamento)/i.test(r) ? 'ao' : 'a'
  return `${artigo} ${r.charAt(0).toLowerCase()}${r.slice(1)}`
}

// Serviço do orçamento numa linha (ex.: "Móvel sacada"); se ficar comprido, corta.
export function servicoDoDoc(doc) {
  const descs = (doc.itens || []).map((i) => (i.desc || '').trim()).filter(Boolean)
  const t = descs.join(', ')
  if (!t) return `orçamento nº ${String(doc.numero).padStart(4, '0')}`
  return t.length > 70 ? t.slice(0, 67).trimEnd() + '…' : t
}

const dataCurta = (iso) => {
  if (!iso) return ''
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a.slice(2)}`
}

// Mensagem do lembrete de pagamento, no formato que os clientes da Teti recebem.
// O Pix copia e cola NÃO vai aqui: vai numa 2ª mensagem sozinha, pra ficar fácil de copiar.
export function mensagemPagamento(perfil, { nome, descricao, valor, rotulo, data }) {
  const primeiro = (nome || '').trim().split(' ')[0]
  const ref = referencia(rotulo)
  const sobre = (descricao || '').trim()
  const linhaRef = ref || sobre ? `\nReferente ${ref ? ref + ' do serviço' : 'ao serviço'}${sobre ? ': ' + sobre : ''}` : ''
  const linhaData = data ? `\nData: *${dataCurta(data)}*` : ''
  const titular = perfil.pixNome || perfil.nome || ''
  const banco = (perfil.pixBanco || '').trim()
  const pix = perfil.pixChave
    ? `\n\nChave Pix: ${perfil.pixChave}${titular ? `\nEm nome de: ${titular}${banco ? ' - ' + banco : ''}` : ''}`
    : ''
  const copia = perfil.pixChave && valor > 0 ? '\n*Segue abaixo o Pix copia e cola já com o valor* 👇🏻' : ''
  return `Olá${primeiro ? ', ' + primeiro : ''}! Tudo bem? 😊\n\n*Lembrete de pagamento*\nValor: *${dinheiro(valor)}*${linhaData}${linhaRef}${pix}\n\nQuando fizer, me manda o comprovante, por favor.${copia}\n\nObrigado! ${titular}`.trim()
}

export function mensagemParte(doc, perfil, { valor, rotulo, data }) {
  return mensagemPagamento(perfil, { nome: doc.cliente?.nome, descricao: servicoDoDoc(doc), valor, rotulo, data })
}

// Pix copia e cola com o valor da parte.
export function pixDaParte(doc, perfil, valor) {
  return gerarPix({
    chave: perfil.pixChave, tipo: perfil.pixEscolha, nome: perfil.pixNome || perfil.nome,
    cidade: perfil.cidade, valor, identificador: `ORC${doc.numero}`,
  })
}

// ── Cobrança avulsa (sem orçamento no app) ──
// Pra quem faz orçamento/contrato fora do app e só quer cobrar a entrada pelo WhatsApp com o Pix.
export const mensagemAvulsa = (perfil, c) => mensagemPagamento(perfil, c)

export function pixAvulso(perfil, valor) {
  return gerarPix({
    chave: perfil.pixChave, tipo: perfil.pixEscolha, nome: perfil.pixNome || perfil.nome,
    cidade: perfil.cidade, valor, identificador: 'COBRANCA',
  })
}

// Rascunho pra abrir o recibo já preenchido depois da cobrança avulsa.
export const CHAVE_RECIBO_RASCUNHO = 'of_recibo_rascunho'

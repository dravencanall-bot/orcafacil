// Orçamento por voz: transforma o que a pessoa falou em itens do orçamento.
// Ex.: "troca de 3 tomadas 150 reais, mais material 40"
//   -> [{ desc: 'Troca de 3 tomadas', qtd: '1', valor: '150', tipo: 'servico' },
//       { desc: 'Material', qtd: '1', valor: '40', tipo: 'material' }]
// Roda tudo no aparelho, sem IA e sem custo. (Com a IA ligada, resumirComIA() faz o mesmo bem melhor.)
import { supabase, nuvemAtiva } from './supabase.js'

const UNIDADES = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17,
  dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70,
  oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300,
  quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600,
  setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
}
const MOEDA = new Set(['reais', 'real', 'conto', 'contos', 'pila', 'pilas', 'pau', 'paus', 'mango', 'mangos', 'reau'])
const CADA = new Set(['cada', 'unidade', 'unitario', 'peca'])
// Palavras que separam um item do outro.
const LIGA = new Set(['mais', 'e', 'tambem', 'depois', 'outro', 'outra', 'com'])
// Palavras de "enchimento" que sobram no fim da descrição ("... por 150", "... fica 150").
const SOBRA_FIM = new Set(['por', 'a', 'de', 'no', 'na', 'valor', 'fica', 'ficou', 'sai', 'saiu', 'custa', 'custo', 'e', 'o', 'é', 'total', 'preco', 'preço', 'cobro', 'cobrar', 'vou', 'sendo', 'que', 'em', 'pra', 'para', 'dá', 'da', 'deu', 'cada', 'uma', 'um', 'unidade', 'r$', 'uns', 'umas', 'deu', 'ficou', 'tipo', 'né', 'ne', 'aí', 'ai', 'vai', 'ficar', 'ser', 'sair', 'mesmo', 'mais', 'menos', 'ou', 'pela', 'pelo'])
const SOBRA_INICIO = new Set(['vai', 'vão', 'vao', 'uns', 'umas', 'tipo', 'mais', 'e', 'tambem', 'também', 'depois', 'com', 'o', 'a', 'outro', 'outra', 'ai', 'aí', 'então', 'entao', 'né', 'ne'])
const MATERIAL = /\b(materia(l|is)|pe[çc]as?|produtos?)\b/
// Material comum falado sozinho no começo do item ("tinta 200", "madeira 150").
const MATERIAL_INICIO = /^(tintas?|madeiras?|fios?|cabos?|canos?|cimento|areia|brita|tijolos?|blocos?|pisos?|azulejos?|porcelanato|argamassa|rejunte|parafusos?|pregos?|cola|verniz|lixas?|massa corrida|selador|gesso|telhas?|disjuntor(es)?|lampadas?|conexoes|registro)\b/

const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

// "1.500,50" / "1500.5" / "150" -> número; senão null
function numeroDigitado(t) {
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) return parseFloat(t.replace(/\./g, '').replace(',', '.'))
  if (/^\d+,\d{1,2}$/.test(t)) return parseFloat(t.replace(',', '.'))
  if (/^\d+(\.\d{1,2})?$/.test(t)) return parseFloat(t)
  return null
}

// Junta números falados por extenso ("cento e cinquenta", "2 mil e 500") num só número.
function juntarNumeros(palavras) {
  const saida = []
  let i = 0
  const valorDe = (p, seguinte) => {
    const n = numeroDigitado(p.txt)
    if (n !== null) return n
    const s = semAcento(p.txt)
    if (s === 'mil') return 1000
    if (s in UNIDADES) {
      // "um/uma" só vira número quando é claramente valor ("um mil", "uma reais" não existe, então só antes de "mil")
      if ((s === 'um' || s === 'uma') && semAcento(seguinte?.txt || '') !== 'mil') return null
      return UNIDADES[s]
    }
    return null
  }
  while (i < palavras.length) {
    const v = valorDe(palavras[i], palavras[i + 1])
    if (v === null) { saida.push(palavras[i]); i++; continue }
    let total = 0, parte = v === 1000 ? 1000 : v, j = i + 1
    if (v === 1000) { total = 1000; parte = 0 }
    while (j < palavras.length) {
      let k = j
      const temE = semAcento(palavras[k].txt) === 'e'
      if (temE) k++
      if (k >= palavras.length) break
      const w = valorDe(palavras[k], palavras[k + 1])
      if (w === null) break
      // "200 e 4 metros" são coisas diferentes; só junta digitado com digitado depois de "mil"
      if (w === 1000) { total += (parte || 1) * 1000; parte = 0; j = k + 1; continue }
      // "200 e 4 metros" / "1500 e duas tomadas" são coisas diferentes
      if (numeroDigitado(palavras[j - 1].txt) !== null && parte !== 0) break
      // só soma se a parte nova "cabe" (cento E cinquenta, vinte E cinco, 2 mil E 500)
      const casa = parte === 0 ? Infinity : parte % 100 === 0 ? 100 : parte % 10 === 0 ? 10 : 1
      if (w >= casa || (!temE && parte !== 0 && w >= 10)) break
      parte += w; j = k + 1
    }
    saida.push({ txt: String(total + parte), num: total + parte, corte: palavras[j - 1].corte })
    i = j
  }
  return saida
}

function quebrar(texto) {
  let t = ` ${String(texto || '')} `
    .replace(/r\$\s*/gi, ' R$ ')
    .replace(/(\d)\s*x\b/gi, '$1 x ')
    .replace(/\n/g, ' , ')
  // Separa vírgulas e pontos finais de palavras, mas mantém "1.500,00".
  t = t.replace(/([^\d\s])([,;.!?])/g, '$1 $2 ').replace(/([,;.!?])(\s)/g, ' $1$2').replace(/([,;!?])([^\d\s])/g, '$1 $2')
  const brutas = t.split(/\s+/).filter(Boolean)
  const palavras = []
  for (const b of brutas) {
    if (/^[,;.!?]+$/.test(b)) { if (palavras.length) palavras[palavras.length - 1].corte = true; continue }
    palavras.push({ txt: b.replace(/[,;.!?]+$/, '') || b, corte: /[,;!?]$/.test(b) || /[^\d]\.$/.test(b) })
  }
  return juntarNumeros(palavras).map((p) => ({ ...p, num: p.num ?? numeroDigitado(p.txt), chave: semAcento(p.txt.toLowerCase()) }))
}

// Conversa do começo da fala que não vai pro orçamento ("eu quero", "vou ter que", "o cliente quer"...).
const CONVERSA = new Set(['eu', 'quero', 'queria', 'vou', 'vamos', 'preciso', 'precisa', 'tenho', 'tem', 'ter', 'que', 'de', 'pra', 'para',
  'cliente', 'ele', 'ela', 'gente', 'dele', 'dela', 'é', 'e', 'o', 'a', 'ai', 'aí', 'então', 'entao', 'tipo', 'bom', 'bem', 'olha', 'seguinte',
  'agora', 'primeiro', 'também', 'tambem', 'mais', 'né', 'ne', 'daí', 'dai', 'aqui', 'lá', 'la', 'vai', 'quer', 'pediu', 'pede',
  'ser', 'ficar', 'fica', 'cobrar', 'cobro', 'cobra', 'pela', 'pelo', 'na', 'no', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'meu', 'minha',
  'serviço', 'servico', 'orçamento', 'orcamento', 'seria', 'sera', 'será', 'vou', 'fazer', 'faço', 'faco', 'só', 'so', 'mesmo', 'fiz', 'falar', 'falei'])
// Serviço que já vem com nome ("vou fazer a troca da fiação"): o verbo sai e fica o nome.
const JA_E_NOME = /(cao|coes|gem|ura|uras|eza|mento|mentos|ia|troca|trocas|reforma|limpeza|poda|solda|visita|revisao|manutencao)$/
// Nomes que ficam sempre iguais no orçamento.
const NOME_PADRAO = [
  [/^m[aã]o de obra$/i, 'Mão de obra'],
  [/^(o |a )?materia(l|is)( usados?)?$/i, 'Material'],
  [/^visitas?$/i, 'Visita técnica'],
  [/^(o )?deslocamento$/i, 'Deslocamento'],
  [/^(o )?frete$/i, 'Frete'],
]
// Verbo falado -> nome do serviço ("trocar a tomada" -> "Troca de tomada").
const VERBO = {
  fazer: 'Produção de', faco: 'Produção de', construir: 'Construção de', trocar: 'Troca de', troca: 'Troca de', instalar: 'Instalação de',
  pintar: 'Pintura de', consertar: 'Conserto de', arrumar: 'Conserto de', montar: 'Montagem de', desmontar: 'Desmontagem de',
  limpar: 'Limpeza de', lavar: 'Lavagem de', colocar: 'Colocação de', assentar: 'Assentamento de', rebocar: 'Reboco de',
  reformar: 'Reforma de', cortar: 'Corte de', podar: 'Poda de', ligar: 'Ligação de', passar: 'Passagem de', substituir: 'Substituição de',
  desentupir: 'Desentupimento de', impermeabilizar: 'Impermeabilização de', demolir: 'Demolição de', retirar: 'Retirada de',
  tirar: 'Retirada de', aplicar: 'Aplicação de', revisar: 'Revisão de', verificar: 'Verificação de', restaurar: 'Restauração de',
  instale: 'Instalação de', instalo: 'Instalação de', troque: 'Troca de', troco: 'Troca de', pinte: 'Pintura de', pinto: 'Pintura de',
  faca: 'Produção de', faz: 'Produção de', arrume: 'Conserto de', conserte: 'Conserto de', monte: 'Montagem de', limpe: 'Limpeza de', coloque: 'Colocação de',
  envernizar: 'Envernizamento de', lixar: 'Lixamento de', soldar: 'Solda de', furar: 'Furação de', fixar: 'Fixação de', trocamos: 'Troca de',
}
const ARTIGO = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas'])

function limparDesc(ps) {
  let lista = [...ps]
  while (lista.length && (SOBRA_INICIO.has(lista[0].chave) || SOBRA_INICIO.has(lista[0].txt.toLowerCase()))) lista.shift()
  while (lista.length && (SOBRA_FIM.has(lista.at(-1).chave) || SOBRA_FIM.has(lista.at(-1).txt.toLowerCase()) || MOEDA.has(lista.at(-1).chave))) lista.pop()
  // "eu quero fazer uma cadeira" -> "Produção de cadeira": tira a conversa e troca o verbo pelo nome do serviço.
  const k = lista.findIndex((p) => VERBO[p.chave])
  // "troca do disjuntor": a palavra já é o nome do serviço, só tira a conversa antes.
  if (k >= 0 && JA_E_NOME.test(lista[k].chave) && lista.slice(0, k).every((p) => CONVERSA.has(p.chave) || ARTIGO.has(p.chave))) lista = lista.slice(k)
  else if (k >= 0 && lista.slice(0, k).every((p) => CONVERSA.has(p.chave) || ARTIGO.has(p.chave)) && k + 1 < lista.length) {
    let resto = lista.slice(k + 1)
    while (resto.length > 1 && (ARTIGO.has(resto[0].chave) || resto[0].chave === 'de')) resto = resto.slice(1)
    if (JA_E_NOME.test(resto[0].chave) && resto.length > 1) lista = resto
    else lista = [...VERBO[lista[k].chave].split(' ').map((txt) => ({ txt, chave: semAcento(txt.toLowerCase()), num: null })), ...resto]
  } else {
    // Sem verbo: tira só a conversa do começo ("o cliente quer pintura da fachada" -> "Pintura da fachada").
    while (lista.length > 1 && (CONVERSA.has(lista[0].chave) || CONVERSA.has(lista[0].txt.toLowerCase()))) lista.shift()
  }
  while (lista.length && (SOBRA_FIM.has(lista.at(-1).chave) || SOBRA_FIM.has(lista.at(-1).txt.toLowerCase()))) lista.pop()
  let txt = lista.map((p) => p.txt).join(' ').replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').replace(/^[,.\s]+|[,.\s]+$/g, '').trim()
  txt = juntarServicos(txt)
  // Palavras soltas com letra maiúscula no meio ("Troca De Tomada") ficam normais; siglas (LED, PVC) ficam.
  txt = txt.replace(/(\s)([A-ZÀ-Ú])([a-zà-ú]+)/g, (m, e, a, b) => `${e}${a.toLowerCase()}${b}`)
  for (const [re, nome] of NOME_PADRAO) if (re.test(txt)) return nome
  return txt ? txt[0].toUpperCase() + txt.slice(1) : ''
}

// Dois serviços falados como um só: "retirada de porta para ver o lixamento" -> "retirada de porta e lixamento",
// "retirada de porta pra lixar a porta" -> "retirada de porta e lixamento de porta". "Pintura para a sala" fica igual.
const LIGA_SERVICO = /\s+(para|pra|e)\s+(?:(ver|fazer|dar|realizar|executar)\s+)?(?:(?:o|a|os|as|um|uma)\s+)?([a-zà-úç]+)(\s+(?:o|a|os|as|um|uma)(?=\s))?/gi
const VERBO_FAZER = new Set(['fazer', 'faco', 'faca', 'faz'])
function juntarServicos(txt) {
  return txt.replace(LIGA_SERVICO, (m, liga, verbo, palavra, artigo, pos, tudo) => {
    const ch = semAcento(palavra.toLowerCase())
    const fimDaFrase = !tudo.slice(pos + m.length).trim()
    if (VERBO[ch] && !VERBO_FAZER.has(ch) && !(liga.toLowerCase() === 'e' && verbo)) {
      const nome = VERBO[ch].toLowerCase()
      return ` e ${fimDaFrase ? nome.replace(/ de$/, '') : nome}`
    }
    if (verbo && liga.toLowerCase() !== 'e' && JA_E_NOME.test(ch)) return ` e ${palavra}${artigo || ''}`
    return m
  })
}

const valorTxt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','))

// Arruma jeitos comuns de falar antes de ler:
// "cobro 350 a mão de obra" -> "mão de obra 350"; tira "né", "tipo assim" do meio da frase.
// Palavras de enchimento que somem da fala ("tipo", "né", "hum"...).
const ENCHIMENTO = /(^|[\s,])(tipo assim|é o seguinte|o seguinte|n[eé]|tipo|hum+|hmm+|ahn?|eh+|é{2,}|ó|olha só|olha|cara|mano|sabe|entendeu|beleza|blz|show|certo|ok|tá|ta bom|tá bom|assim)(?=[\s,.!?]|$)/gi
// Palavras que, na fala, funcionam como uma vírgula entre itens ("..., aí o material 600").
const VIRA_VIRGULA = /(^|\s)(a[ií]|da[ií]|ent[aã]o|depois|agora)(?=\s|$)/gi

function prepararFala(texto) {
  let t = String(texto || '')
    // Jeitos comuns do celular escrever "mão de obra" errado.
    .replace(/\bm[aã]o[\s-]+d[eo]?[\s-]*obras?\b|\bm[aã]e de obra\b|\bmao de obra\b/gi, 'mão de obra')
    .replace(/(^|\s)é(?=\s|$)/gi, '$1')
  // Repete o enchimento algumas vezes: "aí tipo assim né" tem um grudado no outro.
  for (let k = 0; k < 3; k++) t = t.replace(ENCHIMENTO, '$1')
  t = t.replace(VIRA_VIRGULA, '$1, ')
  // "do do ventilador", "a a troca": palavra repetida quando a pessoa engasga.
  t = t.replace(/\b([a-zà-ú]+)(\s+\1\b)+/gi, '$1')
  return t
    .replace(/\b(?:eu\s+)?(?:cobro|cobrar|vou cobrar|fica|sai)\s+((?:r\$\s*)?[\d.,]+(?:\s+(?:reais|real|conto|pila))?)\s+(?:a|de|na|pela|pra|da)\s+(m[aã]o de obra)/gi, '$2 $1')
    .replace(/(^|[\s,])(n[eé]|tipo assim)(?=[\s,.!?]|$)/gi, '$1')
}

// Medidas e quantidades: "10 metros", "3 tomadas" -> o número faz parte do item, não é o preço.
const UNIDADE_MEDIDA = /^(m|m2|m²|m3|metros?|metro|cm|mm|km|kg|quilos?|litros?|l|sacos?|latas?|galoes|galao|baldes?|horas?|h|dias?|semanas?|meses|mes|vezes|pontos?|unidades?|pecas?|rolos?|caixas?|barras?|pacotes?|x|por|%|porcento|andares?|comodos?|portas?|janelas?|tomadas?|lampadas?)$/
// Começo de um item novo logo depois de um número ("2500 tinta 800", "3600 mão de obra 6200").
const COMECA_ITEM = /^(mao|material|materiais|tinta|tintas|visita|deslocamento|frete|instalacao|troca|pintura|conserto|limpeza|montagem|reforma|servico|taxa|ajudante|pecas?|produtos?)$/
// Número sem "reais" depois do nome do item: é o preço quando é um valor de dinheiro (30 pra cima)
// ou quando logo depois já começa outro item. Ex.: "pintura da sala 2500 tinta 800".
function valorSemMoeda(p, prox) {
  if (!prox) return false
  if (UNIDADE_MEDIDA.test(prox.chave) || prox.num !== null) return false
  if (COMECA_ITEM.test(prox.chave) || MATERIAL_INICIO.test(prox.chave)) return true
  // "40 lâmpadas", "50 pisos": palavra no plural logo depois é o que está sendo contado.
  if (/[^s]s$/.test(prox.chave) && prox.chave.length > 3) return false
  return p.num >= 30
}

export function lerFala(texto) {
  const ps = quebrar(prepararFala(texto))
  const itens = []
  let atual = []

  const fechar = (valor, cadaUm) => {
    const falado = semAcento(atual.map((p) => p.txt.toLowerCase()).join(' '))
    const temMat = MATERIAL.test(falado) || MATERIAL_INICIO.test(falado.replace(/^(e |mais |a |o |as |os |tambem |com )+/, ''))
    let qtd = 1
    let desc = atual
    if (cadaUm) {
      // "3 tomadas a 50 cada": a primeira quantidade vira Qtd e sai da descrição
      const k = atual.findIndex((p) => p.num !== null && p.num > 0)
      if (k >= 0) { qtd = atual[k].num; desc = atual.filter((_, j) => j !== k) }
    }
    let d = limparDesc(desc.filter((p) => !CADA.has(p.chave) && !(p.chave === 'uma' && cadaUm)))
    if (!d && temMat) d = 'Material'
    if (d || valor !== null) {
      itens.push({ desc: d || 'Serviço', qtd: valorTxt(qtd), valor: valor === null ? '' : valorTxt(valor), tipo: temMat ? 'material' : 'servico' })
    }
    atual = []
  }

  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]
    if (p.txt === 'R$') continue
    const prox = ps[i + 1]
    const ehValor = p.num !== null && (
      ps[i - 1]?.txt === 'R$' ||
      (prox && MOEDA.has(prox.chave)) ||
      (prox && CADA.has(prox.chave)) ||
      p.corte || !prox ||
      (prox && LIGA.has(prox.chave) && prox.chave !== 'com') ||
      valorSemMoeda(p, prox)
    ) && (atual.some((a) => a.num === null && !SOBRA_INICIO.has(a.chave)) ||
      // valor sozinho ("150 reais") sem item antes sem preço
      (!atual.length && (ps[i - 1]?.txt === 'R$' || MOEDA.has(prox?.chave)) && !(itens.length && itens.at(-1).valor === '')))

    if (!ehValor) {
      // Um valor solto ("150 reais") logo depois de um item que ficou sem preço: completa o anterior.
      if (p.num !== null && (ps[i - 1]?.txt === 'R$' || (prox && MOEDA.has(prox.chave))) && !atual.length && itens.length && itens.at(-1).valor === '') {
        itens.at(-1).valor = valorTxt(p.num)
        if (prox && MOEDA.has(prox.chave)) i++
        continue
      }
      atual.push(p)
      if (p.corte && atual.some((a) => a.num === null && !SOBRA_INICIO.has(a.chave))) {
        // vírgula sem valor: talvez o valor venha no próximo pedaço ("troca de tomada, 150 reais")
        const resto = ps.slice(i + 1)
        const k = resto.findIndex((r) => r.txt !== 'R$')
        const r = resto[k]
        const valorLogo = r && r.num !== null && (resto[k - 1]?.txt === 'R$' || MOEDA.has(resto[k + 1]?.chave) || resto[k].corte || k + 1 >= resto.length)
        if (!valorLogo) fechar(null, false)
      }
      continue
    }

    let valor = p.num
    let j = i + 1
    if (ps[j] && MOEDA.has(ps[j].chave)) j++
    // "150 reais e 50 centavos"
    if (ps[j]?.chave === 'e' && ps[j + 1]?.num !== null && ps[j + 1] && /^centavos?$/.test(ps[j + 2]?.chave || '')) { valor += ps[j + 1].num / 100; j += 3 }
    let cadaUm = atual.some((a) => CADA.has(a.chave))
    if (ps[j] && CADA.has(ps[j].chave)) { cadaUm = true; j++; if (ps[j] && /^(um|uma)$/.test(ps[j].chave)) j++ }
    fechar(valor, cadaUm)
    i = j - 1
  }
  if (atual.some((a) => a.num === null && !SOBRA_INICIO.has(a.chave))) fechar(null, false)
  return itens.filter((it) => it.desc !== 'Serviço' || it.valor)
}

// Reconhecimento de voz do navegador (Chrome/Android e Safari/iPhone). Grátis.
export function vozDisponivel() {
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}

export function ouvir({ aoTexto, aoFim, aoErro }) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition
  const rec = new R()
  rec.lang = 'pt-BR'
  rec.continuous = true
  rec.interimResults = true
  let final = ''
  rec.onresult = (e) => {
    let parcial = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]
      if (r.isFinal) final += (final ? ' ' : '') + r[0].transcript.trim()
      else parcial += r[0].transcript
    }
    aoTexto(final, parcial.trim())
  }
  rec.onerror = (e) => aoErro?.(e.error)
  rec.onend = () => aoFim?.(final)
  rec.start()
  return () => { try { rec.stop() } catch { /* já parou */ } }
}

// Orçamento por áudio COM IA: manda o texto falado pro servidor e recebe os itens já resumidos.
// Se a IA não estiver ligada (ou a pessoa não tiver conta online), devolve null e o app usa lerFala().
export async function resumirComIA({ texto, profissao }) {
  if (!nuvemAtiva) return null
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return null
  let r
  try {
    r = await fetch('/api/orcar-voz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ texto, profissao }),
    })
  } catch {
    throw new Error('Sem internet para a IA. Usei o jeito simples.')
  }
  const corpo = await r.json().catch(() => ({}))
  if (!r.ok) {
    if (corpo.codigo === 'SEM_CHAVE' || corpo.codigo === 'SEM_LOGIN' || r.status === 404) return null
    const e = new Error(corpo.erro || 'A IA não respondeu agora. Usei o jeito simples.')
    e.codigo = corpo.codigo
    throw e
  }
  const txt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','))
  return {
    itens: (corpo.itens || []).map((i) => ({ desc: i.desc, qtd: txt(i.qtd), valor: i.valor ? txt(i.valor) : '', tipo: i.tipo })),
    falta: corpo.falta || '',
    usados: corpo.usados,
    limite: corpo.limite,
    pro: corpo.pro,
  }
}

// Calculadora de preço e lucro.
// Fica SÓ no aparelho do profissional (localStorage): nunca vai pro link, PDF ou servidor,
// então o cliente não tem como ver quanto você gasta ou quanto lucra.
import { lerNumero } from './formato.js'

const CHAVE = 'of_calc' // { [idDoOrcamento]: { material, horas, valorHora, ajudante, deslocamento, outros, lucro, reserva } }
const CHAVE_PADRAO = 'of_calc_padrao' // últimos % e valor da hora, viram o padrão do próximo

const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) || p } catch { return p } }
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* sem espaço ou modo anônimo */ } }

export const calcVazia = () => {
  const p = ler(CHAVE_PADRAO, {})
  return { material: '', horas: '', valorHora: p.valorHora || '', ajudante: '', deslocamento: '', outros: '', lucro: p.lucro ?? '20', reserva: p.reserva ?? '10' }
}

export const lerCalc = (id) => ler(CHAVE, {})[id] || null

export function guardarCalc(id, c) {
  const todas = ler(CHAVE, {})
  todas[id] = c
  gravar(CHAVE, todas)
  gravar(CHAVE_PADRAO, { valorHora: c.valorHora, lucro: c.lucro, reserva: c.reserva })
}

// Conta tudo. O lucro e a reserva são % do valor que o cliente paga:
// preço = gastos ÷ (1 − lucro% − reserva%). Assim "20% de lucro" é 20% do preço mesmo.
export function calcular(c, precoAtual = 0) {
  const n = (k) => Math.max(lerNumero(c[k]), 0)
  const trabalho = n('horas') * n('valorHora')
  const gastos = n('material') + n('ajudante') + n('deslocamento') + n('outros')
  const custo = gastos + trabalho
  const pl = Math.min(n('lucro'), 90) / 100
  const pr = Math.min(n('reserva'), 90) / 100
  const fatia = Math.min(pl + pr, 0.9)
  const preco = custo > 0 ? Math.ceil(custo / (1 - fatia)) : 0 // arredonda pra cima, em reais inteiros
  const sobra = preco - custo
  const reserva = fatia > 0 ? sobra * (pr / (pl + pr)) : 0
  const lucro = sobra - reserva
  // Com o preço que já está no orçamento: quanto sobra de verdade
  const atual = precoAtual > 0 && custo > 0
    ? { preco: precoAtual, sobra: precoAtual - custo, pct: ((precoAtual - custo) / precoAtual) * 100 }
    : null
  return { gastos, trabalho, custo, preco, lucro, reserva, atual, maisDe90: pl + pr > 0.9 }
}

// Coloca o preço no orçamento sem mexer nos materiais (eles aparecem pro cliente):
// os serviços com valor são ajustados na mesma proporção; se não houver, entra uma linha "Mão de obra".
const fmt = (v) => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',')
export function aplicarPreco(doc, preco) {
  const sub = (i) => lerNumero(i.qtd) * lerNumero(i.valor)
  const materiais = doc.itens.filter((i) => i.tipo === 'material').reduce((s, i) => s + sub(i), 0)
  const alvo = preco + Math.max(lerNumero(doc.desconto), 0) - materiais
  if (alvo <= 0) throw new Error('Os materiais do orçamento já passam desse preço. Confira os valores dos materiais.')
  const servicos = doc.itens.filter((i) => i.tipo !== 'material' && sub(i) > 0)
  const somaServ = servicos.reduce((s, i) => s + sub(i), 0)
  if (somaServ > 0) {
    const f = alvo / somaServ
    return { ...doc, itens: doc.itens.map((i) => (i.tipo !== 'material' && sub(i) > 0 ? { ...i, valor: fmt(lerNumero(i.valor) * f) } : i)) }
  }
  const k = doc.itens.findIndex((i) => i.tipo !== 'material' && !String(i.valor).trim())
  const linha = { desc: (k >= 0 && doc.itens[k].desc.trim()) || 'Mão de obra', qtd: '1', valor: fmt(alvo), tipo: 'servico' }
  return { ...doc, itens: k >= 0 ? doc.itens.map((i, j) => (j === k ? linha : i)) : [...doc.itens, linha] }
}

// Calculadora de preço e lucro.
// Fica SÓ no aparelho do profissional (localStorage): nunca vai pro link, PDF ou servidor,
// então o cliente não tem como ver quanto você gasta ou quanto lucra.
import { lerNumero } from './formato.js'
import { calcularServico, lerCustos } from './custos.js'

const CHAVE = 'of_calc' // { [idDoOrcamento]: dados do serviço (material, tempo, km...) }

const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) || p } catch { return p } }
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* sem espaço ou modo anônimo */ } }

export const lerCalc = (id) => ler(CHAVE, {})[id] || null

export function guardarCalc(id, s) {
  const todas = ler(CHAVE, {})
  todas[id] = s
  gravar(CHAVE, todas)
}

// Conta do serviço com os "Meus custos" da pessoa: mínimo (sem lucro), bom e máximo.
export const calcular = (s, precoAtual = 0) => calcularServico(lerCustos(), s, precoAtual)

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

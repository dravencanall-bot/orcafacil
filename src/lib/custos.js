// "Meus custos": o profissional preenche UMA vez (salário que quer tirar, aluguel, luz, carro...)
// e o app passa a saber quanto custa cada hora de trabalho e cada km rodado.
// Fica no aparelho e, com login, também na conta (tabela "custos"), pra não perder ao trocar de celular.
// Nunca vai pro link, PDF ou vitrine: o cliente não vê.
import { supabase, nuvemAtiva } from './supabase.js'
import { lerNumero } from './formato.js'

const CHAVE = 'of_custos'

// Preço médio da gasolina no Brasil no fim de 2026 (ANP, ~R$ 6,40). A pessoa pode mudar.
export const COMBUSTIVEL_PADRAO = '6,40'

export const TIPOS_VEICULO = [
  { id: 'carro', nome: 'Carro', consumo: '10' },
  { id: 'moto', nome: 'Moto', consumo: '30' },
  { id: 'utilitario', nome: 'Caminhonete', consumo: '8' },
]
export const veiculoVazio = (tipo = 'carro') => {
  const t = TIPOS_VEICULO.find((v) => v.id === tipo) || TIPOS_VEICULO[0]
  return { tipo: t.id, consumo: t.consumo, valor: '', ipvaSeguro: '', manutencao: '' }
}

export const custosVazios = () => ({
  retirada: '', dias: '22', horasDia: '8', horaDireta: '',
  aluguel: '', energia: '', contas: '',
  funcionario: '', diaria: '', alimentacao: '', mei: '', outrosFixos: '',
  temVeiculo: null, combustivel: COMBUSTIVEL_PADRAO, veiculos: [],
  lucroBom: '20', lucroMax: '30',
  feito: false,
})

export function lerCustos() {
  try { return { ...custosVazios(), ...(JSON.parse(localStorage.getItem(CHAVE)) || {}) } } catch { return custosVazios() }
}
const gravarLocal = (c) => { try { localStorage.setItem(CHAVE, JSON.stringify(c)) } catch { /* sem espaço */ } }
export const limparCustos = () => localStorage.removeItem(CHAVE)

// Guarda no aparelho na hora; na conta, quando der (sem travar a pessoa se faltar internet ou o SQL).
export async function salvarCustos(c, { nuvem = true } = {}) {
  gravarLocal(c)
  if (!nuvem || !nuvemAtiva) return
  const { data } = await supabase.auth.getSession()
  const user = data.session?.user
  if (!user) return
  const { error } = await supabase.from('custos').upsert({ user_id: user.id, dados: c, atualizado_em: new Date().toISOString() })
  if (error && !/custos|schema cache|does not exist/i.test(error.message || '')) throw new Error('Guardei neste celular, mas não deu pra salvar na conta. Confira a internet.')
}

// Chamado ao entrar na conta: traz os custos salvos (ou sobe os que estavam só no aparelho).
export async function baixarCustos(user) {
  const { data, error } = await supabase.from('custos').select('dados').eq('user_id', user.id).maybeSingle()
  if (error) return // tabela ainda não existe: fica o que tem no aparelho
  if (data?.dados) gravarLocal({ ...custosVazios(), ...data.dados })
  else if (lerCustos().feito) salvarCustos(lerCustos()).catch(() => {})
}

// ---------- contas ----------
const n = (v) => Math.max(lerNumero(v), 0)

export function horasNoMes(c) {
  return Math.max(n(c.dias) || 22, 1) * Math.max(n(c.horasDia) || 8, 1)
}

// Quanto o veículo custa por mês, mesmo parado: IPVA + seguro, desgaste (perde ~10% do valor por ano) e manutenção.
export const veiculoPorMes = (v) => n(v.ipvaSeguro) / 12 + (n(v.valor) * 0.10) / 12 + n(v.manutencao)
// Quanto custa cada km rodado (só combustível).
export const custoKm = (c, v) => (v && n(v.consumo) > 0 ? n(c.combustivel || COMBUSTIVEL_PADRAO) / n(v.consumo) : 0)

export const usaVeiculo = (c) => c.temVeiculo === true && (c.veiculos || []).length > 0

export function resumoCustos(c) {
  const horasMes = horasNoMes(c)
  const horaTrabalho = n(c.horaDireta) || n(c.retirada) / horasMes
  const veiculos = usaVeiculo(c) ? c.veiculos : []
  const veiculosMes = veiculos.reduce((s, v) => s + veiculoPorMes(v), 0)
  const fixosMes = n(c.aluguel) + n(c.energia) + n(c.contas) + n(c.funcionario) + n(c.alimentacao) * (n(c.dias) || 22) +
    n(c.mei) + n(c.outrosFixos) + veiculosMes
  const fixoHora = fixosMes / horasMes
  return {
    horasMes, horaTrabalho, fixosMes, veiculosMes, fixoHora,
    horaCheia: horaTrabalho + fixoHora,
    km: veiculos.map((v) => custoKm(c, v)),
    lucroBom: Math.min(n(c.lucroBom) || 20, 80),
    lucroMax: Math.min(n(c.lucroMax) || 30, 85),
  }
}

// Preço "bonito": arredonda pra cima de 5 em 5 (ou de 10 em 10 acima de R$ 300).
const bonito = (v) => { const p = v >= 300 ? 10 : 5; return Math.ceil(v / p) * p }

// Um serviço: material, tempo, onde é, km, idas, ajudante, outros.
export const servicoVazio = () => ({ material: '', tempo: '', unidade: 'horas', onde: '', km: '', idas: '1', veiculo: 0, ajudante: false, deslocamento: '', valorHora: '', outros: '' })

// A calculadora antiga guardava {horas, valorHora, ajudante, deslocamento, outros, lucro, reserva}: aproveita.
export function normalizarServico(s) {
  if (!s) return servicoVazio()
  if (s.tempo === undefined && (s.horas !== undefined || s.valorHora !== undefined)) {
    const extra = n(s.ajudante) + n(s.outros)
    return { ...servicoVazio(), material: s.material || '', tempo: s.horas || '', valorHora: s.valorHora || '',
      deslocamento: s.deslocamento || '', outros: extra ? String(extra).replace('.', ',') : '' }
  }
  return { ...servicoVazio(), ...s }
}

export function calcularServico(c, s0, precoAtual = 0) {
  const s = normalizarServico(s0)
  const r = resumoCustos(c)
  const horasDia = Math.max(n(c.horasDia) || 8, 1)
  const horas = s.unidade === 'dias' ? n(s.tempo) * horasDia : n(s.tempo)
  const dias = s.unidade === 'dias' ? Math.max(Math.ceil(n(s.tempo)), 1) : Math.max(Math.ceil(horas / horasDia), 1)
  // Sem "Meus custos", vale a hora digitada no próprio serviço.
  const horaTrab = c.feito ? r.horaTrabalho : n(s.valorHora)
  const fixoHora = c.feito ? r.fixoHora : 0
  const trabalho = horas * horaTrab
  const fixos = horas * fixoHora
  const veic = usaVeiculo(c) ? c.veiculos[Math.min(s.veiculo || 0, c.veiculos.length - 1)] : null
  const kmTotal = s.onde === 'cliente' ? n(s.km) * 2 * Math.max(n(s.idas) || 1, 1) : 0
  const deslocamento = s.onde === 'oficina' ? 0 : veic ? kmTotal * custoKm(c, veic) : n(s.deslocamento)
  const ajudante = s.ajudante && n(c.diaria) ? dias * n(c.diaria) : 0
  const material = n(s.material)
  const outros = n(s.outros)
  const custo = material + trabalho + fixos + deslocamento + ajudante + outros
  const minimo = Math.ceil(custo)
  const bom = custo > 0 ? bonito(custo / (1 - r.lucroBom / 100)) : 0
  const maximo = custo > 0 ? Math.max(bonito(custo / (1 - r.lucroMax / 100)), bom) : 0
  const atual = precoAtual > 0 && custo > 0
    ? { preco: precoAtual, sobra: precoAtual - custo, pct: ((precoAtual - custo) / precoAtual) * 100 }
    : null
  return {
    horas, dias, kmTotal, material, trabalho, fixos, deslocamento, ajudante, outros, custo,
    minimo, bom, maximo, lucroBom: r.lucroBom, lucroMax: r.lucroMax, horaTrab, atual,
  }
}

// Texto curto de prazo a partir do tempo ("2 dias", "6 horas").
export function prazoDoTempo(s) {
  const t = n(s?.tempo)
  if (!t) return ''
  const num = Number.isInteger(t) ? t : String(t).replace('.', ',')
  if (s.unidade === 'dias') return `${num} ${t === 1 ? 'dia' : 'dias'}`
  return t <= 10 ? '1 dia' : `${Math.ceil(t / 8)} dias`
}

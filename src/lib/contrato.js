// Contrato simples de prestação de serviço, montado com os dados do orçamento.
// Não usa IA: é um modelo pronto, preenchido na hora. É genérico e não substitui um advogado.
// O cliente aceita pelo link (junto com "Aprovar orçamento"); com o contrato.sql rodado,
// o servidor guarda nome, CPF, data/hora e uma cópia do orçamento do jeito que foi aceito.
import { supabase, nuvemAtiva } from './supabase.js'
import { dinheiro, totais, lerNumero, porExtenso, formatarTelefone, dataBR, soDigitos } from './formato.js'
import { textoAceito } from './pagamento.js'

// O que acontece se o cliente desistir depois de aprovar.
export const CANCELAMENTOS = [
  { id: 'feito', nome: 'Paga só o que já foi feito', texto: 'Se o CONTRATANTE desistir depois de aprovar, paga apenas pelo serviço já feito e pelos materiais já comprados para a obra. O restante do que já tiver pago é devolvido em até 7 dias.' },
  { id: 'sinal', nome: 'Perde a entrada', texto: 'Se o CONTRATANTE desistir depois de aprovar, o valor pago de entrada (sinal) não é devolvido, pois serve para cobrir a reserva da agenda e os materiais comprados. Se já tiver pago mais que a entrada, paga também pelo serviço já feito e o restante é devolvido em até 7 dias.' },
  { id: 'multa', nome: 'Multa de 10%', texto: 'Se o CONTRATANTE desistir depois de aprovar, paga pelo serviço já feito, pelos materiais já comprados e uma multa de 10% do valor total. O restante do que já tiver pago é devolvido em até 7 dias.' },
]

export const contratoLigado = (doc) => doc?.tipo !== 'recibo' && Boolean(doc?.contrato?.ligado)

const cpfValido = (c) => {
  const d = soDigitos(c)
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}
// CPF (11 dígitos) ou CNPJ (14). Vazio é aceito (o CPF é opcional).
export function conferirDocumento(c) {
  const d = soDigitos(c)
  if (!d) return true
  if (d.length === 14) return true
  return cpfValido(d)
}
export function formatarDocumento(c) {
  const d = soDigitos(c).slice(0, 14)
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
}
// Pra página do cliente (que qualquer um com o link abre): esconde o meio do CPF.
export const esconderDocumento = (c) => {
  if (String(c || '').includes('*')) return c // já veio escondido do servidor
  const d = soDigitos(c)
  if (d.length === 11) return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`
  return d ? formatarDocumento(d) : ''
}

// 13/12/2026: saiu a cláusula "Dos materiais" (pedido do Vitor). Contrato aceito antes disso
// continua mostrando o texto do jeito que o cliente aceitou, com ela.
const SEM_MATERIAIS_DESDE = Date.parse('2026-12-13T17:00:00Z')

// O texto pronto das cláusulas, em português simples. Cada uma: [id, título, texto].
// aceitoEm: data do aceite do cliente (pra mostrar o texto que valia naquele dia).
function clausulasProntas(doc, perfil, aceitoEm) {
  const { total } = totais(doc)
  const itens = (doc.itens || []).filter((i) => i.desc || lerNumero(i.valor))
  const servicos = itens.filter((i) => i.tipo !== 'material')
  const materiais = itens.filter((i) => i.tipo === 'material')
  const lista = (l) => l.map((i) => `${lerNumero(i.qtd) !== 1 ? `${lerNumero(i.qtd).toLocaleString('pt-BR')} × ` : ''}${i.desc || 'item'}${i.detalhe?.trim() ? ` (${i.detalhe.trim().replace(/\s*\n\s*/g, ', ')})` : ''}`).join('; ')
  const num = String(doc.numero || 1).padStart(4, '0')
  const local = doc.cliente?.endereco ? ` no endereço ${doc.cliente.endereco}` : ' no local combinado com o CONTRATANTE'
  const aceito = textoAceito(perfil)
  const comMateriais = Boolean(aceitoEm) && Date.parse(aceitoEm) < SEM_MATERIAIS_DESDE
  const cancel = (CANCELAMENTOS.find((c) => c.id === doc.contrato?.cancelamento) || CANCELAMENTOS[0]).texto

  return [
    ['servico', 'Do serviço', `O CONTRATADO vai fazer${local} o seguinte: ${lista(servicos.length ? servicos : itens) || 'o serviço descrito no orçamento'}. O orçamento nº ${num}, de ${dataBR(doc.data)}, faz parte deste contrato.`],
    comMateriais && ['materiais', 'Dos materiais', materiais.length
      ? `Estão incluídos no valor os materiais listados no orçamento (${lista(materiais)}). Qualquer material a mais só entra com o "de acordo" do CONTRATANTE.`
      : 'Os materiais não estão incluídos no valor, a não ser que o orçamento diga o contrário. Quando precisar de material, o CONTRATADO avisa antes o que comprar ou quanto custa.'],
    ['valor', 'Do valor e do pagamento', `O valor total é ${dinheiro(total)} (${porExtenso(total)}). Forma de pagamento: ${doc.pagamento || 'a combinar entre as partes'}.${aceito ? ` Formas aceitas: ${aceito}.` : ''}`],
    ['prazo', 'Do prazo', doc.prazo
      ? `Prazo para fazer o serviço: ${doc.prazo}, contado a partir do dia combinado para começar. Atrasos por chuva, falta de acesso ao local, falta de material por conta do CONTRATANTE ou mudanças pedidas por ele não contam no prazo.`
      : 'O dia de começar e o prazo para terminar serão combinados entre as partes (vale a conversa por WhatsApp). Atrasos por chuva, falta de acesso ao local ou mudanças pedidas pelo CONTRATANTE não contam no prazo.'],
    ['garantia', 'Da garantia', `${doc.garantia ? `O CONTRATADO dá garantia de ${doc.garantia} sobre o serviço feito` : 'O serviço tem a garantia de 90 dias prevista no Código de Defesa do Consumidor'}, contada a partir da entrega. A garantia não cobre mau uso, desgaste natural, problemas na estrutura que já existiam ou serviço mexido por outra pessoa. A garantia dos materiais é a do fabricante.`],
    ['mudancas', 'De mudanças no serviço', 'Qualquer serviço a mais, que não está no orçamento, só é feito depois que as partes combinarem o novo valor por escrito (vale mensagem de WhatsApp).'],
    ['contratante', 'Do CONTRATANTE', 'O CONTRATANTE deixa o CONTRATADO entrar no local nos dias combinados, com água e luz quando o serviço precisar, e paga nas datas combinadas.'],
    ['contratado', 'Do CONTRATADO', 'O CONTRATADO faz o serviço com cuidado e capricho, deixa o local limpo ao terminar e responde pelos danos que causar por erro dele durante o serviço.'],
    ['desistencia', 'Da desistência', `${cancel} Se o CONTRATADO desistir ou não puder fazer o serviço, devolve em até 7 dias tudo o que recebeu pelo que não foi feito.`],
    ['aceite', 'Do aceite', 'Este contrato vale a partir do aceite do CONTRATANTE pelo link do orçamento, onde ficam registrados nome, CPF (quando informado), data e hora. As partes concordam que esse aceite eletrônico vale como assinatura (Medida Provisória 2.200-2/2001, art. 10, § 2º). Também pode ser impresso e assinado à mão.'],
    ['foro', 'Do foro', 'Se houver problema que não se resolva na conversa, fica escolhido o foro da cidade onde o serviço é feito.'],
  ].filter(Boolean)
}

// ---------- contrato editado pelo profissional ----------
// Só o que a pessoa mudou fica guardado, dentro de doc.contrato (o resto continua automático):
//   textos:  { [id da cláusula]: { texto, base } }  base = o texto pronto na hora da edição
//   tirados: [id da cláusula]
//   extras:  [{ id, titulo, texto }]  cláusulas escritas por ela
// Como vai dentro do orçamento, a cópia guardada no aceite já leva as mudanças junto.

// Fica sempre no contrato: é a cláusula que diz que o aceite pelo link vale como assinatura.
export const CLAUSULA_FIXA = 'aceite'
export const MAX_TEXTO = 3000
export const MAX_EXTRAS = 15

// Todas as cláusulas, com o que foi mudado em cada uma (pra tela de editar).
// velha: o orçamento mudou (preço, prazo...) depois que a pessoa escreveu o texto dela.
export function clausulasEditaveis(doc, perfil, aceitoEm) {
  const { textos = {}, tirados = [], extras = [] } = doc.contrato || {}
  const lista = clausulasProntas(doc, perfil, aceitoEm).map(([id, titulo, pronto]) => {
    if (id === CLAUSULA_FIXA) return { id, titulo, texto: pronto, pronto, fixa: true }
    const meu = textos[id]
    const tirada = tirados.includes(id)
    return { id, titulo, texto: meu ? meu.texto : pronto, pronto, editada: Boolean(meu), tirada, velha: Boolean(meu) && !tirada && meu.base !== pronto }
  })
  const k = lista.findIndex((c) => c.fixa)
  lista.splice(k, 0, ...extras.map((e) => ({ ...e, extra: true })))
  return lista
}

// As cláusulas que valem (o que o cliente lê e aceita).
export const clausulas = (doc, perfil, aceitoEm) => clausulasEditaveis(doc, perfil, aceitoEm).filter((c) => !c.tirada)

export const clausulasVelhas = (doc, perfil) => clausulas(doc, perfil).filter((c) => c.velha)

export const contratoMudado = (doc) => {
  const c = doc?.contrato || {}
  return Boolean(Object.keys(c.textos || {}).length || c.tirados?.length || c.extras?.length)
}

// Antes de guardar: tira espaços e cláusulas minhas vazias. Cláusula pronta que ficou em branco conta como tirada.
export function arrumarContrato(contrato) {
  const { textos = {}, tirados = [], extras = [], ...resto } = contrato || {}
  const cheios = Object.entries(textos).map(([id, t]) => [id, { ...t, texto: t.texto.trim() }])
  const brancos = cheios.filter(([, t]) => !t.texto).map(([id]) => id)
  const t = Object.fromEntries(cheios.filter(([, x]) => x.texto && x.texto !== x.base))
  const fora = [...new Set([...tirados, ...brancos])]
  const e = extras.map((x) => ({ ...x, titulo: x.titulo.trim().replace(/[.:]+$/, '') || 'Combinado entre as partes', texto: x.texto.trim() })).filter((x) => x.texto)
  return { ...resto, ...(Object.keys(t).length ? { textos: t } : {}), ...(fora.length ? { tirados: fora } : {}), ...(e.length ? { extras: e } : {}) }
}

export const partes = (doc, perfil) => ({
  contratado: [perfil.nome || 'Profissional', perfil.profissao, perfil.documento && `CPF/CNPJ ${perfil.documento}`, formatarTelefone(perfil.telefone), perfil.cidade].filter(Boolean).join(' · '),
  contratante: [doc.cliente?.nome || 'Cliente', formatarTelefone(doc.cliente?.telefone), doc.cliente?.endereco].filter(Boolean).join(' · '),
})

// ---------- aceite pelo link ----------

// Página do cliente: aprova o orçamento e aceita o contrato. Devolve a data ou null.
// Sem o contrato.sql, cai na aprovação simples (sem CPF e sem cópia guardada).
export async function aceitarContrato(id, nome, cpf) {
  if (!nuvemAtiva || !id) return null
  const r = await supabase.rpc('aceitar_contrato', { codigo: id, nome: nome || null, cpf: soDigitos(cpf) || null })
  if (!r.error) return r.data
  const s = await supabase.rpc('aprovar_orcamento', { codigo: id, nome: nome || null })
  return s.error ? null : s.data
}

// Página do cliente: já foi aceito? (nome e CPF escondido). null se não.
export async function aceitePublico(id) {
  if (!nuvemAtiva || !id) return null
  const r = await supabase.rpc('aceite_publico', { codigo: id })
  if (!r.error) return r.data || null
  const s = await supabase.rpc('aprovacao_publica', { codigo: id })
  return s.data ? { em: s.data } : null
}

// App do profissional: o aceite completo, com a cópia do orçamento do jeito que o cliente aceitou.
export async function meuAceite(id) {
  if (!nuvemAtiva || !id) return null
  const r = await supabase.from('aprovacoes').select('nome, em, cpf, contrato').eq('doc_id', id).maybeSingle()
  if (!r.error) return r.data
  const s = await supabase.from('aprovacoes').select('nome, em').eq('doc_id', id).maybeSingle()
  return s.data || null
}

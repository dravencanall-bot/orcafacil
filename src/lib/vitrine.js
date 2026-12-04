// Vitrine da empresa: a página pública do profissional (orcafechou.vercel.app/joao-pintor).
// Dados na tabela "vitrines" e fotos na pasta pública "vitrine" do Supabase (supabase/vitrine.sql).
import { supabase, nuvemAtiva } from './supabase.js'
import { reduzirFoto } from './foto.js'
import { novoId } from './dados.js'

export const FOTOS_GRATIS = 3
export const FOTOS_PRO = 20
const CHAVE = 'of_vitrine'

// Mesmas regras do banco (supabase/vitrine.sql).
const RESERVADOS = new Set(['api', 'admin', 'app', 'assets', 'public', 'index', 'exemplo', 'vitrine', 'orcafechou', 'orcafacil',
  'entrar', 'sair', 'plano', 'perfil', 'novo', 'ver', 'login', 'cadastro', 'termos', 'privacidade', 'ajuda', 'suporte', 'contato', 'sobre', 'blog', 'pro',
  'icon', 'og', 'sw', 'manifest'])
export const FORMATO_ENDERECO = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/
export const enderecoValido = (e) => FORMATO_ENDERECO.test(e) && !RESERVADOS.has(e)

// "João Elétrica Ltda." -> "joao-eletrica-ltda"
export const limparEndereco = (txt = '') => txt
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 40)

export const linkVitrine = (endereco) => `${location.origin}/${endereco}`
export const enderecoCurto = (endereco) => `${location.host}/${endereco}`

export const DIFERENCIAIS = [
  'Orçamento sem compromisso', 'Garantia no serviço', 'Material de qualidade', 'Pontualidade',
  'Limpeza depois do serviço', 'Aceita Pix', 'Parcela no cartão', 'Atende fim de semana',
  'Emite nota fiscal', 'Atendimento de urgência',
]

export const vitrineVazia = {
  titulo: '', sobre: '', anos: '', capa: null, fotos: [], servicos: [], diferenciais: [],
  atende: '', horario: '', instagram: '',
}

// Cópia no aparelho, para a tela inicial saber se a pessoa já tem vitrine sem esperar a internet.
export const vitrineLocal = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) } catch { return null } }
const guardarLocal = (v) => { try { localStorage.setItem(CHAVE, JSON.stringify(v)) } catch { /* sem espaço */ } }

const semSQL = (error) => /vitrine|schema cache|does not exist|not find/i.test(error?.message || '')
const ERRO_SQL = 'A vitrine ainda não foi ligada no servidor. Falta rodar o arquivo vitrine.sql no Supabase.'

async function usuario() {
  if (!nuvemAtiva) throw new Error('A vitrine precisa de conta online.')
  const { data } = await supabase.auth.getSession()
  if (!data.session?.user) throw new Error('Entre na sua conta de novo.')
  return data.session.user
}

export async function minhaVitrine() {
  const user = await usuario()
  const { data, error } = await supabase.from('vitrines').select('endereco, dados, publicada, visitas, pedidos').eq('user_id', user.id).maybeSingle()
  if (error) throw new Error(semSQL(error) ? ERRO_SQL : 'Sem internet. Confira a conexão e tente de novo.')
  const v = data ? { ...data, dados: { ...vitrineVazia, ...data.dados } } : null
  guardarLocal(v && { endereco: v.endereco, visitas: v.visitas, pedidos: v.pedidos, publicada: v.publicada })
  return v
}

export async function enderecoLivre(endereco) {
  if (!enderecoValido(endereco)) return false
  const { data, error } = await supabase.rpc('vitrine_livre', { p_endereco: endereco })
  if (error) throw new Error(semSQL(error) ? ERRO_SQL : 'Sem internet. Confira a conexão e tente de novo.')
  return data === true
}

export async function salvarVitrine({ endereco, dados, publicada }) {
  const user = await usuario()
  const { data, error } = await supabase.from('vitrines')
    .upsert({ user_id: user.id, endereco, dados, publicada })
    .select('endereco, dados, publicada, visitas, pedidos').single()
  if (error) {
    if (error.code === '23505') throw new Error('Esse endereço já é de outra pessoa. Escolha outro.')
    if (error.code === '23514') throw new Error(/dados/.test(error.message) ? 'Textos grandes demais. Diminua um pouco a descrição.' : 'Esse endereço não pode ser usado. Escolha outro.')
    throw new Error(semSQL(error) ? ERRO_SQL : 'Não deu para salvar. Confira a internet e tente de novo.')
  }
  guardarLocal({ endereco: data.endereco, visitas: data.visitas, pedidos: data.pedidos, publicada: data.publicada })
  return data
}

// Foto do celular -> JPEG leve -> pasta pública. Devolve o endereço da foto.
export async function enviarFoto(arquivo) {
  const user = await usuario()
  const dataUrl = await reduzirFoto(arquivo)
  const blob = await (await fetch(dataUrl)).blob()
  const caminho = `${user.id}/${Date.now().toString(36)}-${novoId()}.jpg`
  const { error } = await supabase.storage.from('vitrine').upload(caminho, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(/bucket|not found|policy|security/i.test(error.message || '') ? ERRO_SQL : 'Não deu para enviar a foto. Confira a internet.')
  const { data } = supabase.storage.from('vitrine').getPublicUrl(caminho)
  return { url: data.publicUrl, caminho }
}

export async function apagarFotos(caminhos) {
  const lista = caminhos.filter(Boolean)
  if (!lista.length || !nuvemAtiva) return
  await supabase.storage.from('vitrine').remove(lista).catch(() => {})
}

// ---------- página pública ----------
export async function vitrinePublica(endereco) {
  if (!nuvemAtiva) return null
  const { data, error } = await supabase.rpc('vitrine_publica', { p_endereco: endereco })
  if (error || !data) return null
  return { ...data, dados: { ...vitrineVazia, ...data.dados } }
}

export function contarNaVitrine(endereco, oQue) {
  if (!nuvemAtiva || !endereco) return
  supabase.rpc('vitrine_contar', { p_endereco: endereco, o_que: oQue }).then(() => {}, () => {})
}

// ---------- textos prontos ("Escrever pra mim") ----------
// Sem IA: frases simples montadas com a profissão e a cidade da pessoa. Cada toque traz outra.
const minus = (t = '') => t.charAt(0).toLowerCase() + t.slice(1)
export function sugestaoTitulo(perfil, n = 0) {
  const prof = perfil.profissao?.trim()
  const cidade = perfil.cidade?.split(' - ')[0]?.trim()
  const lista = [
    prof ? `Serviço de ${minus(prof)} caprichado, no prazo e com garantia.` : 'Serviço caprichado, no prazo e com garantia.',
    cidade ? `Atendo ${cidade} e região com pontualidade e capricho.` : 'Pontualidade, capricho e preço justo.',
    'Orçamento rápido pelo WhatsApp. Trabalho limpo e bem feito.',
    prof ? `Precisa de ${minus(prof)}? Chame que eu resolvo.` : 'Precisa de um profissional de confiança? Chame que eu resolvo.',
  ]
  return lista[n % lista.length]
}
export function sugestaoSobre(perfil, anos, n = 0) {
  const nome = perfil.nome?.trim() || 'Eu'
  const prof = perfil.profissao?.trim() ? minus(perfil.profissao.trim()) : 'serviços'
  const cidade = perfil.cidade?.split(' - ')[0]?.trim()
  const tempo = anos ? `Há ${anos} anos` : 'Há anos'
  const lista = [
    `${tempo} trabalho com ${prof}${cidade ? ` em ${cidade} e região` : ''}. Cuido de cada serviço como se fosse na minha casa: chego no horário combinado, deixo tudo limpo e explico o que foi feito. Mande uma mensagem e receba seu orçamento sem compromisso.`,
    `Sou ${nome}, ${prof}${cidade ? ` em ${cidade}` : ''}. Trabalho com material de qualidade, preço justo e garantia no serviço. Meu orçamento é por escrito, com tudo explicado, pra você não ter surpresa.`,
    `Atendimento direto comigo, sem intermediário. ${tempo} resolvendo problemas de ${prof}${cidade ? ` em ${cidade}` : ''}, com capricho e respeito pela sua casa. Peça seu orçamento pelo WhatsApp.`,
  ]
  return lista[n % lista.length]
}
export function vitrineInicial(perfil) {
  return {
    titulo: sugestaoTitulo(perfil),
    sobre: sugestaoSobre(perfil, ''),
    atende: perfil.cidade?.split(' - ')[0]?.trim() ? `${perfil.cidade.split(' - ')[0].trim()} e região` : '',
    diferenciais: ['Orçamento sem compromisso', 'Garantia no serviço', ...(perfil.pixChave ? ['Aceita Pix'] : [])],
  }
}

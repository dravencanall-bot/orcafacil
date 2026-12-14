// Orçamento por áudio com IA.
// A pessoa fala do jeito dela ("quero fazer uma cadeira, a madeira deu 200, cobro 350 a mão de obra")
// e a IA (Claude, da Anthropic) entende e devolve os itens limpos ("Produção de cadeira", "Madeira").
// A chave da IA (ANTHROPIC_API_KEY) fica só aqui no servidor, nunca no app do celular.
// Sem chave, o app continua usando o leitor simples (sem IA) que roda no próprio celular.
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { lerCorpo } from './_comum.js'
import { custoEmDolar, comReserva } from './_ia.js'

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SUPABASE_CHAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY
// Dá pra trocar o modelo sem mexer no código, pela variável IA_MODELO_VOZ na Vercel.
// Padrão: Haiku 5.5, o mais barato (~R$0,002 por áudio), que dá conta de arrumar a fala em itens.
const MODELO = process.env.IA_MODELO_VOZ || 'claude-haiku-5-5'

const FORMATO = {
  type: 'object',
  additionalProperties: false,
  required: ['itens', 'falta'],
  properties: {
    itens: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['desc', 'qtd', 'valor', 'tipo'],
        properties: {
          desc: { type: 'string', description: 'Nome curto e profissional do item, como vai no orçamento' },
          qtd: { type: 'number' },
          valor: { type: 'number', description: 'Valor UNITÁRIO em reais que a pessoa falou. 0 se ela não falou valor' },
          tipo: { type: 'string', enum: ['servico', 'material'] },
        },
      },
    },
    falta: { type: 'string', description: 'Uma frase curta dizendo o que ficou faltando (ex.: "Faltou o valor da madeira."). Vazio se não faltou nada' },
  },
}

const INSTRUCOES = `Você ajuda profissionais autônomos do Brasil (eletricista, pintor, marceneiro, encanador, pedreiro, técnico de ar-condicionado, diarista e outros) a montar orçamentos.

O profissional FALA o orçamento do jeito dele, como num áudio de WhatsApp, e o texto chega transcrito pelo celular (pode ter erro de transcrição, repetição, "né", "tipo", "aí", números por extenso). Você entende o que ele quis dizer e devolve os itens do orçamento já arrumados, como um orçamento profissional que vai pro cliente.

Como escrever cada item:
- Transforme a fala em um nome curto de serviço ou material, sem conversa. Exemplos:
  "quero fazer uma cadeira" -> "Produção de cadeira"
  "vou trocar três tomadas da sala" -> "Troca de tomadas da sala" (qtd 3)
  "tem que pintar o quarto, umas duas demãos" -> "Pintura do quarto (2 demãos)"
  "o cliente quer que eu instale um chuveiro" -> "Instalação de chuveiro"
  "aí vai a tinta, uns dois galão" -> "Tinta" (qtd 2, material)
- Primeira letra maiúscula, sem ponto final, sem "eu", "quero", "vou", "o cliente quer".
- Mão de obra / serviço = tipo "servico". Coisas compradas (madeira, tinta, fio, cano, peça, cimento) = tipo "material".
- Junte em um item só o que é a mesma coisa falada mais de uma vez. Não separe um serviço em pedaços que o profissional não separou.
- Quantidade: use a que ele falou ("3 tomadas" = qtd 3). Se não falou, qtd 1.
- Valor: use SÓ os valores que ele falou. NUNCA invente preço. Se ele não disse o valor de um item, valor 0.
- Se ele falou o valor total de vários iguais ("3 tomadas por 150"), coloque qtd 3 e valor 50. Se falou "cada", o valor já é unitário.
- Se ele falou um valor geral de mão de obra e listou várias tarefas, faça UM item de serviço que resume as tarefas, com esse valor.
- Ignore o que não é item do orçamento (cumprimentos, nome do cliente, endereço, prazo, forma de pagamento).
- Se a fala não tiver nada de orçamento, devolva itens vazio e explique em "falta".

Responda em português do Brasil.`

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST' })
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ erro: 'A IA ainda não foi ligada.', codigo: 'SEM_CHAVE' })
  if (!SUPABASE_URL || !SUPABASE_CHAVE) return res.status(503).json({ erro: 'Servidor sem configuração do Supabase.', codigo: 'SEM_CHAVE' })

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ erro: 'Entre na sua conta para usar a IA.', codigo: 'SEM_LOGIN' })

  const corpo = lerCorpo(req)
  const texto = String(corpo.texto || '').slice(0, 3000).trim()
  const profissao = String(corpo.profissao || '').slice(0, 80).trim()
  if (texto.split(/\s+/).length < 2) return res.status(400).json({ erro: 'Fale um pouco mais sobre o serviço.' })

  // Fala com o Supabase "como a pessoa": ele mesmo confere quem é e quanto já usou.
  const banco = createClient(SUPABASE_URL, SUPABASE_CHAVE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const reserva = await banco.rpc('ia_voz_reservar')
  if (reserva.error) {
    const msg = reserva.error.message || ''
    if (/LIMITE_VOZ/.test(msg)) return res.status(429).json({ erro: 'Você já usou o áudio com IA todas as vezes deste mês. Volta no dia 1º (no Pro é bem mais).', codigo: 'LIMITE_VOZ' })
    if (/ia_voz_reservar/.test(msg)) return res.status(503).json({ erro: 'Falta rodar o arquivo voz-ia.sql no Supabase.', codigo: 'SEM_CHAVE' })
    return res.status(401).json({ erro: 'Entre na sua conta de novo.', codigo: 'SEM_LOGIN' })
  }
  const { chave, usados, limite, pro } = reserva.data
  const devolver = () => banco.rpc('ia_devolver', { p_chave: chave }).then(() => {}, () => {})

  const ia = new Anthropic()
  let resposta
  try {
    resposta = await ia.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      system: INSTRUCOES,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: FORMATO } },
      ...comReserva(MODELO),
      messages: [{
        role: 'user',
        content: `${profissao ? `Profissão: ${profissao}.\n` : ''}O que o profissional falou:\n"""${texto}"""`,
      }],
    })
  } catch (e) {
    await devolver() // deu erro: não conta como uso
    console.error('orcar-voz IA', e.status, e.message)
    if (e instanceof Anthropic.AuthenticationError) return res.status(503).json({ erro: 'A chave da IA está errada. O dono do app precisa conferir na Vercel.' })
    if (e instanceof Anthropic.RateLimitError) return res.status(503).json({ erro: 'A IA está ocupada agora. Tente de novo em 1 minuto.' })
    if (e.status === 402 || /credit|billing|balance/i.test(e.message || '')) return res.status(503).json({ erro: 'A IA está sem crédito. O dono do app precisa colocar crédito na Anthropic.' })
    return res.status(502).json({ erro: 'Não consegui falar com a IA agora. Tente de novo.' })
  }

  if (resposta.stop_reason === 'refusal') { await devolver(); return res.status(422).json({ erro: 'A IA não conseguiu entender essa fala. Tente falar de outro jeito.' }) }
  const bloco = resposta.content.find((b) => b.type === 'text')
  let dados
  try { dados = JSON.parse(bloco?.text || '') } catch { await devolver(); return res.status(502).json({ erro: 'A IA respondeu de um jeito estranho. Tente de novo.' }) }

  const custo = custoEmDolar(MODELO, resposta.usage)
  const reg = await banco.rpc('ia_concluir', { p_chave: chave, custo })
  if (reg.error) console.error('orcar-voz concluir', reg.error.message)

  const num = (n) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.round(Number(n) * 100) / 100 : 0)
  const itens = (dados.itens || []).map((i) => ({
    desc: String(i.desc || '').slice(0, 120).trim(),
    qtd: num(i.qtd) || 1,
    valor: num(i.valor),
    tipo: i.tipo === 'material' ? 'material' : 'servico',
  })).filter((i) => i.desc).slice(0, 30)

  return res.status(200).json({ itens, falta: String(dados.falta || '').slice(0, 200), usados, limite, pro, custo_usd: Math.round(custo * 10000) / 10000 })
}

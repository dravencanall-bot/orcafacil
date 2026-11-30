// Orçamento por foto com IA (recurso do Pro).
// O app manda as fotos (e um texto opcional); a IA da Anthropic (Claude) olha e sugere os itens e valores.
// A chave da IA (ANTHROPIC_API_KEY) fica só aqui no servidor, nunca no app do celular.
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { lerCorpo } from './_comum.js'

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SUPABASE_CHAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY
const MODELO = process.env.IA_MODELO || 'claude-opus-5-5'
const MAX_FOTOS = 6

// Preço da IA em dólar por 1 milhão de "pedaços de texto" (tokens): [entrada, saída].
const PRECOS = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
}

// Formato exato da resposta que pedimos para a IA.
const FORMATO = {
  type: 'object',
  additionalProperties: false,
  required: ['entendeu', 'servico', 'itens', 'avisos', 'prazo'],
  properties: {
    entendeu: { type: 'boolean', description: 'false se as fotos não mostram um serviço que dá para orçar' },
    servico: { type: 'string', description: 'Resumo curto do que viu e do serviço, em 1 ou 2 frases' },
    itens: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['desc', 'qtd', 'valor', 'tipo'],
        properties: {
          desc: { type: 'string', description: 'Descrição curta do item, com a unidade quando fizer sentido (m², metro, ponto, unidade)' },
          qtd: { type: 'number' },
          valor: { type: 'number', description: 'Valor unitário em reais' },
          tipo: { type: 'string', enum: ['servico', 'material'] },
        },
      },
    },
    avisos: { type: 'array', items: { type: 'string' }, description: 'O que o profissional precisa conferir no local antes de fechar' },
    prazo: { type: 'string', description: 'Prazo de execução estimado, ex.: "1 dia"' },
  },
}

const INSTRUCOES = `Você é um orçamentista experiente que ajuda profissionais autônomos do Brasil (eletricista, pintor, encanador, pedreiro, técnico de ar-condicionado, marceneiro, diarista, jardineiro, gesseiro, vidraceiro e outros) a montar orçamentos.

O profissional manda fotos (ou quadros de um vídeo) do local e, às vezes, uma explicação. Você:
1. Entende qual é o serviço e estima medidas e quantidades pelo que aparece (portas têm ~2,10 m de altura, tomadas ficam a ~30 cm do chão, pisos costumam ter 60x60 cm, pé-direito ~2,60 m).
2. Lista os itens separando mão de obra (tipo "servico") de material (tipo "material"). Poucos itens e claros, do jeito que o cliente entende. Normalmente de 2 a 8 itens.
3. Sugere o valor unitário em reais com preços realistas de mercado no Brasil em 2026, para a cidade informada (se não tiver cidade, use o Rio Grande do Sul como referência). Prefira um valor justo e médio, nem o mais barato nem o mais caro.
4. Em "avisos", coloque de 1 a 3 coisas que o profissional deve conferir no local, porque foto engana (medida real, estado da fiação, se o material é do cliente etc.).

Regras:
- A explicação escrita pelo profissional vale mais que a foto. Se ele disser medidas, quantidades ou valores, use os dele.
- Se ele disser que o material é por conta do cliente, não coloque material.
- Escreva em português do Brasil simples, sem termos técnicos difíceis.
- Se as fotos não mostrarem um serviço que dá para orçar, responda entendeu=false, itens vazios e explique em "servico" o que faltou (ex.: "Não deu para ver a parede inteira. Tire uma foto mais de longe.").`

const custoEmDolar = (usage) => {
  const [e, s] = PRECOS[MODELO] || PRECOS['claude-opus-5-5']
  const entrada = (usage?.input_tokens || 0) + (usage?.cache_creation_input_tokens || 0) * 1.25 + (usage?.cache_read_input_tokens || 0) * 0.1
  return (entrada * e + (usage?.output_tokens || 0) * s) / 1e6
}

// "data:image/jpeg;base64,AAAA" -> { media_type, data }
function lerFoto(txt) {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(txt || ''))
  return m ? { media_type: m[1], data: m[2] } : null
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST' })
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ erro: 'A IA ainda não foi ligada pelo dono do app.', codigo: 'SEM_CHAVE' })
  if (!SUPABASE_URL || !SUPABASE_CHAVE) return res.status(503).json({ erro: 'Servidor sem configuração do Supabase.' })

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ erro: 'Entre na sua conta de novo.' })
  // Fala com o Supabase "como a pessoa", então ele mesmo confere quem é e se é Pro.
  const banco = createClient(SUPABASE_URL, SUPABASE_CHAVE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })

  const uso = await banco.rpc('ia_uso')
  if (uso.error) {
    if (/ia_uso/.test(uso.error.message)) return res.status(503).json({ erro: 'Falta rodar o arquivo foto-ia.sql no Supabase.' })
    return res.status(401).json({ erro: 'Entre na sua conta de novo.' })
  }
  if (!uso.data?.pro) return res.status(403).json({ erro: 'O orçamento por foto é do plano Pro.', codigo: 'SEM_PRO' })
  if (uso.data.usados >= uso.data.limite) {
    return res.status(429).json({ erro: `Você já usou os ${uso.data.limite} orçamentos com IA deste mês. Volta a liberar no dia 1º.`, codigo: 'LIMITE_IA' })
  }

  const corpo = lerCorpo(req)
  const fotos = (Array.isArray(corpo.fotos) ? corpo.fotos : []).slice(0, MAX_FOTOS).map(lerFoto).filter(Boolean)
  const texto = String(corpo.texto || '').slice(0, 1500).trim()
  const cidade = String(corpo.cidade || '').slice(0, 80).trim()
  const profissao = String(corpo.profissao || '').slice(0, 80).trim()
  if (!fotos.length) return res.status(400).json({ erro: 'Mande pelo menos uma foto.' })

  const pedido = [
    profissao && `Profissão de quem vai fazer o serviço: ${profissao}.`,
    `Cidade: ${cidade || 'não informada (use Rio Grande do Sul como referência)'}.`,
    texto ? `Explicação do profissional: "${texto}"` : 'O profissional não escreveu nada, só mandou as fotos.',
    'Monte a sugestão de orçamento.',
  ].filter(Boolean).join('\n')

  // Reserva o uso antes de chamar a IA (o banco confere o limite um pedido por vez, sem furar).
  const reserva = await banco.rpc('ia_reservar', { qtd_fotos: fotos.length })
  if (reserva.error) {
    const msg = reserva.error.message || ''
    if (/LIMITE_IA/.test(msg)) return res.status(429).json({ erro: `Você já usou os ${uso.data.limite} orçamentos com IA deste mês. Volta a liberar no dia 1º.`, codigo: 'LIMITE_IA' })
    if (/SEM_PRO/.test(msg)) return res.status(403).json({ erro: 'O orçamento por foto é do plano Pro.', codigo: 'SEM_PRO' })
    if (/ia_reservar/.test(msg)) return res.status(503).json({ erro: 'Falta rodar o arquivo seguranca.sql no Supabase.' })
    return res.status(401).json({ erro: 'Entre na sua conta de novo.' })
  }
  const chave = reserva.data.chave
  const devolver = () => banco.rpc('ia_devolver', { p_chave: chave }).then(() => {}, () => {})

  const ia = new Anthropic()
  const usaReserva = /^claude-(opus-5|sonnet-5-5|fable)/.test(MODELO)
  let resposta
  try {
    resposta = await ia.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      system: INSTRUCOES,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: FORMATO } },
      // Se o modelo principal recusar por engano, a própria Anthropic tenta de novo em outro modelo.
      ...(usaReserva ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
      messages: [{
        role: 'user',
        content: [
          ...fotos.map((f) => ({ type: 'image', source: { type: 'base64', media_type: f.media_type, data: f.data } })),
          { type: 'text', text: pedido },
        ],
      }],
    })
  } catch (e) {
    await devolver() // deu erro: não conta como uso
    console.error('orcar-foto IA', e.status, e.message)
    if (e instanceof Anthropic.AuthenticationError) return res.status(503).json({ erro: 'A chave da IA está errada. O dono do app precisa conferir na Vercel.' })
    if (e instanceof Anthropic.RateLimitError) return res.status(503).json({ erro: 'A IA está ocupada agora. Tente de novo em 1 minuto.' })
    if (e.status === 402 || /credit|billing|balance/i.test(e.message || '')) return res.status(503).json({ erro: 'A IA está sem crédito. O dono do app precisa colocar crédito na Anthropic.' })
    return res.status(502).json({ erro: 'Não consegui falar com a IA agora. Tente de novo.' })
  }

  if (resposta.stop_reason === 'refusal') { await devolver(); return res.status(422).json({ erro: 'A IA não conseguiu analisar essas fotos. Tente outras fotos.' }) }
  const bloco = resposta.content.find((b) => b.type === 'text')
  let dados
  try { dados = JSON.parse(bloco?.text || '') } catch { await devolver(); return res.status(502).json({ erro: 'A IA respondeu de um jeito estranho. Tente de novo.' }) }

  const custo = custoEmDolar(resposta.usage)
  const reg = await banco.rpc('ia_concluir', { p_chave: chave, custo })
  if (reg.error) console.error('orcar-foto concluir', reg.error.message)

  const num = (n) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.round(Number(n) * 100) / 100 : 0)
  const itens = (dados.itens || []).map((i) => ({
    desc: String(i.desc || '').slice(0, 120),
    qtd: num(i.qtd) || 1,
    valor: num(i.valor),
    tipo: i.tipo === 'material' ? 'material' : 'servico',
  })).filter((i) => i.desc)

  return res.status(200).json({
    entendeu: dados.entendeu !== false && itens.length > 0,
    servico: String(dados.servico || ''),
    itens,
    avisos: (dados.avisos || []).map(String).slice(0, 4),
    prazo: String(dados.prazo || ''),
    usados: reserva.data.usados ?? uso.data.usados + 1,
    limite: uso.data.limite,
    custo_usd: Math.round(custo * 10000) / 10000,
  })
}

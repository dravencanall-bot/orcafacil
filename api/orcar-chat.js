// Chat "Fala que eu monto" com IA.
// O profissional conversa (falando ou escrevendo) e a IA (Claude, da Anthropic) vai montando o rascunho do orçamento:
// itens, cliente, tempo de serviço, distância. O PREÇO quem calcula é o app, com os "Meus custos" da pessoa.
// Usa o mesmo limite mensal do áudio com IA (função ia_voz_reservar do voz-ia.sql).
// Sem ANTHROPIC_API_KEY (ou sem o voz-ia.sql), responde SEM_CHAVE e o app segue no jeito simples, sem quebrar.
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { lerCorpo } from './_comum.js'
import { custoEmDolar, comReserva } from './_ia.js'

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SUPABASE_CHAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY
// Padrão: Haiku 5.5, o mais barato (~R$0,003 por mensagem). Dá pra trocar pela variável IA_MODELO_CHAT na Vercel.
const MODELO = process.env.IA_MODELO_CHAT || process.env.IA_MODELO_VOZ || 'claude-haiku-5-5'

const ITEM = {
  type: 'object',
  additionalProperties: false,
  required: ['desc', 'qtd', 'valor', 'tipo'],
  properties: {
    desc: { type: 'string', description: 'Nome curto e profissional do item, como vai no orçamento' },
    qtd: { type: 'number' },
    valor: { type: 'number', description: 'Valor UNITÁRIO em reais que a pessoa falou. 0 se não falou' },
    tipo: { type: 'string', enum: ['servico', 'material'] },
  },
}

const FORMATO = {
  type: 'object',
  additionalProperties: false,
  required: ['rascunho', 'resposta', 'pronto'],
  properties: {
    rascunho: {
      type: 'object',
      additionalProperties: false,
      required: ['cliente', 'itens', 'tempo', 'unidade', 'onde', 'km', 'idas', 'ajudante'],
      properties: {
        cliente: { type: 'string', description: 'Nome do cliente, se falado. Vazio se não' },
        itens: { type: 'array', items: ITEM },
        tempo: { type: 'number', description: 'Quanto tempo leva o serviço. 0 se não falou' },
        unidade: { type: 'string', enum: ['horas', 'dias'] },
        onde: { type: 'string', enum: ['cliente', 'oficina', ''], description: 'cliente = vai até o cliente; oficina = faz no próprio local; vazio se não sabe' },
        km: { type: 'number', description: 'Distância só de ida até o cliente, em km. 0 se não falou' },
        idas: { type: 'number', description: 'Quantas vezes vai até o cliente. 1 se não falou' },
        ajudante: { type: 'boolean', description: 'Vai levar ajudante' },
      },
    },
    resposta: { type: 'string', description: 'Resposta curta e simpática pro profissional, em 1 ou 2 frases. Se faltar algo importante, faça UMA pergunta só' },
    pronto: { type: 'boolean', description: 'true se já dá pra montar o orçamento (tem pelo menos um serviço e o tempo, ou ele disse pra seguir)' },
  },
}

const INSTRUCOES = `Você é o assistente do OrçaFechou e ajuda profissionais autônomos do Brasil (pintor, eletricista, encanador, pedreiro, marceneiro, técnico e outros), muitos deles senhores mais velhos e com pressa, a montar orçamentos conversando.

O profissional conta o serviço do jeito dele, como num áudio de WhatsApp (o texto pode vir com erro de transcrição, "né", "tipo", números por extenso). A cada mensagem você recebe a conversa toda e o rascunho atual, e devolve o rascunho ATUALIZADO completo (mantenha o que já tinha e junte o que é novo; se ele corrigir algo, troque).

Itens:
- Nome curto e profissional ("vou pintar a sala" -> "Pintura da sala"; "uns dois galão de tinta" -> "Tinta", qtd 2, material).
- Mão de obra/serviço = "servico"; coisas compradas (tinta, fio, cano, peça, madeira, cimento) = "material".
- NUNCA invente preço. Só use valores que ele falou; se não falou, valor 0. O app calcula o preço pelos custos dele.
- Não repita itens. Tempo, distância, nome do cliente, prazo e pagamento NÃO são itens.

Tempo, local e distância: preencha se ele falar ("leva 2 dias", "umas 4 horas", "fica a 20 km", "vou 3 vezes lá", "faço na minha oficina", "levo ajudante").

Resposta:
- Português do Brasil simples, frases curtas, sem termos técnicos, sem emoji demais. Trate por "você".
- Se faltar algo que muda o preço, pergunte UMA coisa por vez, nesta ordem: o serviço; quanto tempo leva; se é longe (km); o nome do cliente. Se ele disser "não sei", "pula" ou "tanto faz", siga em frente.
- Quando tiver o serviço e o tempo (ou ele mandar seguir), marque pronto=true e diga pra ele conferir o orçamento e escolher o preço aqui embaixo.`

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST' })
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ erro: 'A IA ainda não foi ligada.', codigo: 'SEM_CHAVE' })
  if (!SUPABASE_URL || !SUPABASE_CHAVE) return res.status(503).json({ erro: 'Servidor sem configuração do Supabase.', codigo: 'SEM_CHAVE' })

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ erro: 'Entre na sua conta para usar a IA.', codigo: 'SEM_LOGIN' })

  const corpo = lerCorpo(req)
  const profissao = String(corpo.profissao || '').slice(0, 80).trim()
  const conversa = (Array.isArray(corpo.conversa) ? corpo.conversa : []).slice(-20)
    .map((m) => `${m?.de === 'eu' ? 'Profissional' : 'App'}: ${String(m?.txt || '').slice(0, 1500)}`).join('\n').slice(-6000)
  const rascunho = JSON.stringify(corpo.rascunho && typeof corpo.rascunho === 'object' ? corpo.rascunho : {}).slice(0, 4000)
  if (!conversa.trim()) return res.status(400).json({ erro: 'Conte um pouco sobre o serviço.' })

  // Fala com o Supabase "como a pessoa": ele mesmo confere quem é e quanto já usou.
  const banco = createClient(SUPABASE_URL, SUPABASE_CHAVE, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const reserva = await banco.rpc('ia_voz_reservar')
  if (reserva.error) {
    const msg = reserva.error.message || ''
    if (/LIMITE_VOZ/.test(msg)) return res.status(429).json({ erro: 'Você já usou a IA todas as vezes deste mês. Sigo no jeito simples.', codigo: 'LIMITE_VOZ' })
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
        content: `${profissao ? `Profissão: ${profissao}.\n` : ''}Rascunho atual: ${rascunho}\n\nConversa até agora:\n"""\n${conversa}\n"""`,
      }],
    })
  } catch (e) {
    await devolver() // deu erro: não conta como uso
    console.error('orcar-chat IA', e.status, e.message)
    if (e instanceof Anthropic.AuthenticationError) return res.status(503).json({ erro: 'A chave da IA está errada. O dono do app precisa conferir na Vercel.' })
    if (e instanceof Anthropic.RateLimitError) return res.status(503).json({ erro: 'A IA está ocupada agora. Tente de novo em 1 minuto.' })
    if (e.status === 402 || /credit|billing|balance/i.test(e.message || '')) return res.status(503).json({ erro: 'A IA está sem crédito. O dono do app precisa colocar crédito na Anthropic.' })
    return res.status(502).json({ erro: 'Não consegui falar com a IA agora. Tente de novo.' })
  }

  if (resposta.stop_reason === 'refusal') { await devolver(); return res.status(422).json({ erro: 'A IA não entendeu. Tente contar de outro jeito.' }) }
  const bloco = resposta.content.find((b) => b.type === 'text')
  let dados
  try { dados = JSON.parse(bloco?.text || '') } catch { await devolver(); return res.status(502).json({ erro: 'A IA respondeu de um jeito estranho. Tente de novo.' }) }

  const custo = custoEmDolar(MODELO, resposta.usage)
  const reg = await banco.rpc('ia_concluir', { p_chave: chave, custo })
  if (reg.error) console.error('orcar-chat concluir', reg.error.message)

  const num = (n) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.round(Number(n) * 100) / 100 : 0)
  const r = dados.rascunho || {}
  const itens = (r.itens || []).map((i) => ({
    desc: String(i.desc || '').slice(0, 120).trim(),
    qtd: num(i.qtd) || 1,
    valor: num(i.valor),
    tipo: i.tipo === 'material' ? 'material' : 'servico',
  })).filter((i) => i.desc).slice(0, 30)

  return res.status(200).json({
    rascunho: {
      cliente: String(r.cliente || '').slice(0, 60).trim(),
      itens,
      tempo: num(r.tempo), unidade: r.unidade === 'dias' ? 'dias' : 'horas',
      onde: ['cliente', 'oficina'].includes(r.onde) ? r.onde : '',
      km: num(r.km), idas: num(r.idas) || 1, ajudante: !!r.ajudante,
    },
    resposta: String(dados.resposta || '').slice(0, 400),
    pronto: !!dados.pronto,
    usados, limite, pro, custo_usd: Math.round(custo * 10000) / 10000,
  })
}

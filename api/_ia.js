// Coisas da IA (Anthropic/Claude) usadas pelo orçamento por foto e pelo orçamento por áudio.

// Preço da IA em dólar por 1 milhão de "pedaços de texto" (tokens): [entrada, saída].
export const PRECOS = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
}

// Quanto custou um pedido, em dólar.
export function custoEmDolar(modelo, usage) {
  const [e, s] = PRECOS[modelo] || PRECOS['claude-opus-5-5']
  const entrada = (usage?.input_tokens || 0) + (usage?.cache_creation_input_tokens || 0) * 1.25 + (usage?.cache_read_input_tokens || 0) * 0.1
  return (entrada * e + (usage?.output_tokens || 0) * s) / 1e6
}

// Se o modelo principal recusar por engano, a própria Anthropic tenta de novo em outro modelo.
export const comReserva = (modelo) => (/^claude-(opus-5|sonnet-5-5|fable)/.test(modelo)
  ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }
  : {})

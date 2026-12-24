// Quem tem acesso aos recursos do Pro.
// No "modo local" (sem Supabase configurado) não existe plano pago, então tudo fica liberado.
import { nuvemAtiva } from './supabase.js'
import { useConta } from './conta.js'

export function usePro() {
  const { conta } = useConta()
  return !nuvemAtiva || Boolean(conta?.pro)
}

// Os recursos exclusivos, usados na página do plano, nos cadeados e na comemoração.
export const RECURSOS_PRO = [
  { id: 'vitrine', icone: '🏪', titulo: 'Vitrine completa da sua empresa', texto: 'Sua página com até 20 trabalhos (com antes e depois), sua logo, sem a marca OrçaFechou e com o botão "Ver meus trabalhos" em todo orçamento que você manda.' },
  { id: 'foto', icone: '📸', titulo: 'Orçamento por foto com IA', texto: 'Tire uma foto do serviço e a inteligência artificial sugere os itens, as quantidades e os valores. Você confere e manda.' },
  { id: 'esquecidos', icone: '😴', titulo: 'Nenhum orçamento esquecido', texto: 'O app mostra quem não respondeu há 3 dias e quanto dinheiro está parado. Um toque e o lembrete educado vai no WhatsApp. No grátis é 1 lembrete por mês; no Pro, todos.' },
  { id: 'contrato', icone: '📝', titulo: 'Contrato junto com o orçamento', texto: 'O app monta um contrato simples com prazo, garantia, pagamento e o que acontece se alguém desistir, e você pode mudar o texto como quiser. O cliente aceita pelo link ao aprovar, com nome, CPF, data e hora guardados.' },
  { id: 'cobrar', icone: '💰', titulo: 'Cobrança pronta no WhatsApp', texto: 'O app separa quem ainda não pagou e monta a mensagem com o seu Pix. Um toque e o cliente é lembrado.' },
  { id: 'visto', icone: '👀', titulo: 'Saiba quando o cliente abriu', texto: '"Dona Maria abriu seu orçamento agora." Você chama na hora certa e fecha mais.' },
  { id: 'catalogo', icone: '📋', titulo: 'Catálogo de serviços', texto: 'Seus serviços e preços salvos. Monta o orçamento em 3 toques, sem digitar tudo de novo.' },
  { id: 'marca', icone: '🎨', titulo: 'Sua marca no orçamento', texto: 'Sua logo, a cor que quiser, 3 modelos de folha a mais (Moderno, Elegante e Destaque) e sem a marca OrçaFechou.' },
  { id: 'resumo', icone: '📊', titulo: 'Resumo do mês', texto: 'Quanto você orçou, fechou e recebeu. Compare com os meses anteriores.' },
]

// "breve: true" = ainda desligado (hoje nenhum: a IA da foto foi ligada com o 1º assinante).
// Fica fora da página do plano e da comemoração para não prometer o que ainda não funciona.
export const RECURSOS_PRO_ATIVOS = RECURSOS_PRO.filter((r) => !r.breve)

// Quanto o anual economiza em relação a 12 meses do mensal.
export function economiaAnual(planos) {
  const cheio = planos.mensal.valor * 12
  const economia = cheio - planos.anual.valor
  return { cheio, economia, meses: Math.floor(economia / planos.mensal.valor), porMes: planos.anual.valor / 12, porDia: planos.anual.valor / 365 }
}

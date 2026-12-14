// Contrato de assinatura do OrçaFechou Pro (texto em src/pages/ContratoPro.jsx).
// Mudou algo importante no contrato? Troque a VERSAO: quem for pagar de novo aceita a versão nova.
export const VERSAO_CONTRATO_PRO = '2026-12-14'

// Horário de atendimento no WhatsApp (aparece no contrato e na tela do Pix).
export const SUPORTE = {
  horario: 'das 13h30 às 20h (horário de Brasília)',
  // Prazo para liberar o Pro depois que o comprovante chega.
  liberacao: 'até 24 horas',
}

export const aceitouContratoPro = (user) => user?.user_metadata?.contrato_pro_versao === VERSAO_CONTRATO_PRO

export const registroAceiteContratoPro = () => ({
  contrato_pro_versao: VERSAO_CONTRATO_PRO,
  contrato_pro_aceito_em: new Date().toISOString(),
})

// "14/12/2026 às 15:32"
export function dataHoraBR(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const data = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
  return `${data} às ${hora}`
}

export const aceiteContratoPro = (user) =>
  aceitouContratoPro(user) ? user.user_metadata.contrato_pro_aceito_em : null

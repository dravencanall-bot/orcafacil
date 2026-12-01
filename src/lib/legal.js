// Termos de Uso e Política de Privacidade: versão atual e quem é o responsável.
// Quando mudar algo importante nos textos (src/pages/Legal.jsx), troque a VERSAO:
// todo mundo que já tem conta vai ver a tela "Atualizamos os termos" e aceitar de novo.
export const VERSAO_TERMOS = '2026-12-01'

// Quem responde pelo app (aparece nos termos). Preencha o nome completo e o e-mail.
export const RESPONSAVEL = {
  nome: 'Vitor', // nome completo da pessoa responsável (ou razão social, quando tiver CNPJ)
  documento: '', // CPF/CNPJ (opcional; deixe vazio para não mostrar)
  local: 'Rio Grande do Sul, Brasil',
  email: '', // e-mail de contato para dúvidas e pedidos sobre dados (ex.: contato@orcafechou.com.br)
}

export const aceitouTermosAtuais = (user) => user?.user_metadata?.termos_versao === VERSAO_TERMOS

// Dados gravados na conta quando a pessoa marca "Li e aceito".
export const registroAceite = () => ({ termos_versao: VERSAO_TERMOS, termos_aceitos_em: new Date().toISOString() })

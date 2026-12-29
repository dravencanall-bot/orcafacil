import { useState } from 'react'
import { PLANOS, LANCAMENTO, nuvemAtiva } from '../lib/supabase.js'
import { dinheiro } from '../lib/formato.js'
import { RESPONSAVEL } from '../lib/legal.js'
import { VERSAO_CONTRATO_PRO, SUPORTE, aceiteContratoPro, registroAceiteContratoPro, dataHoraBR } from '../lib/contratoPro.js'
import { useConta, aceitarContratoPro } from '../lib/conta.js'
import { Contato } from './Legal.jsx'

// Contrato de assinatura do Pro. Abre sem conta em #/contrato-pro (link para mandar no WhatsApp).
// Quem está logado pode marcar "Li e aceito": a data e a hora ficam gravadas na conta.

const dataVersao = VERSAO_CONTRATO_PRO.split('-').reverse().join('/')

// O texto do contrato (usado na página e no passo antes do Pix).
export function TextoContratoPro({ email }) {
  const m = PLANOS.mensal, a = PLANOS.anual
  return (
    <>
      <h2>1. Quem faz este contrato</h2>
      <ul>
        <li><strong>Responsável pelo OrçaFechou:</strong> {RESPONSAVEL.nome}{RESPONSAVEL.documento ? `, ${RESPONSAVEL.documento}` : ''}, pessoa física, {RESPONSAVEL.local}. E-mail: {RESPONSAVEL.email}.</li>
        <li><strong>Assinante:</strong> a pessoa dona da conta do OrçaFechou{email ? ` com o e-mail ${email}` : ''}, que paga o plano Pro.</li>
      </ul>

      <h2>2. O que o Pro inclui</h2>
      <p>Enquanto o Pro estiver ativo, a conta tem:</p>
      <ul>
        <li>Orçamentos ilimitados (o plano grátis tem limite por mês).</li>
        <li>Contrato junto com o orçamento, aceito pelo cliente no link.</li>
        <li>Aviso de quando o cliente abriu o orçamento e lembrete de orçamentos esquecidos sem limite.</li>
        <li>Cobrança pronta no WhatsApp com o seu Pix e resumo do mês.</li>
        <li>Sua logo, cor e modelos de folha extras, sem a marca &quot;Feito com OrçaFechou&quot;.</li>
        <li>Catálogo de serviços ilimitado e vitrine da empresa com até 20 trabalhos.</li>
      </ul>
      <p>A lista completa e atualizada fica na tela &quot;Seja Pro&quot; do app. Recursos novos podem entrar sem custo a mais.</p>

      <h2>3. Valores e período</h2>
      <ul>
        <li><strong>Pro Mensal:</strong> {dinheiro(m.valor)}, vale {m.dias} dias a partir da liberação.</li>
        <li><strong>Pro Anual:</strong> {dinheiro(a.valor)}, pago uma vez, vale {a.dias} dias (12 meses) a partir da liberação.</li>
        <li><strong>Não tem débito automático nem fidelidade.</strong> No fim do período a conta volta para o plano grátis, a menos que você renove. Nenhum orçamento, recibo ou cliente é apagado.</li>
        <li>Renovou antes de vencer? Os dias que faltavam são somados ao novo período.</li>
        <li>Se o preço mudar um dia, a mudança não vale para o período que você já pagou.</li>
        <li><strong>Preço de lançamento:</strong> os valores acima são de lançamento, para os {LANCAMENTO.vagas} primeiros assinantes. Quem assinou por esse preço, inclusive antes desta versão do contrato, continua pagando o mesmo valor do seu plano em cada renovação, desde que renove em até {LANCAMENTO.diasParaRenovar} dias depois do vencimento. Passado esse prazo, vale o preço do dia.</li>
      </ul>

      <h2>4. Como funciona o pagamento</h2>
      <ul>
        <li>O pagamento é feito por <strong>Pix</strong>, na chave mostrada no app, em nome do responsável pelo OrçaFechou.</li>
        <li>Depois de pagar, você toca em &quot;Já paguei&quot; e manda o comprovante no WhatsApp do suporte.</li>
        <li>O pagamento é conferido por uma pessoa. O Pro é liberado em <strong>{SUPORTE.liberacao}</strong> depois que o comprovante chega, normalmente no mesmo dia, dentro do horário de atendimento. Quando liberar, aparece um aviso no app.</li>
        <li>Se passar desse prazo sem liberar, fale com o suporte. Se o pagamento não for localizado, ele é devolvido.</li>
      </ul>

      <h2>5. Suporte</h2>
      <ul>
        <li>Atendimento pelo <strong>WhatsApp, {SUPORTE.horario}</strong>, para dúvidas de uso, problemas no app e liberação do Pro.</li>
        <li>Mensagens fora desse horário são respondidas no próximo horário de atendimento.</li>
        <li>O suporte é feito pelo próprio responsável pelo app. Se você quiser, ele também ajuda a montar o seu primeiro orçamento.</li>
      </ul>

      <h2>6. Desistência e devolução do dinheiro</h2>
      <ul>
        <li><strong>7 dias de arrependimento:</strong> como a compra é pela internet, você pode desistir em até 7 dias depois do pagamento e recebe <strong>o valor inteiro de volta pelo Pix</strong>, sem precisar explicar o motivo (Código de Defesa do Consumidor, art. 49). É só pedir no WhatsApp ou no e-mail.</li>
        <li>A devolução é feita em até 7 dias depois do pedido, na mesma conta que pagou (ou em outra chave Pix sua que você informar).</li>
        <li>Depois dos 7 dias, você pode parar de usar quando quiser, sem multa: o Pro continua até o fim do período pago e não é renovado. Nesse caso não há devolução de parte do valor.</li>
        <li>Se o app ficar fora do ar por mais de 3 dias seguidos por falha nossa, os dias parados são devolvidos em dias de Pro.</li>
        <li>Se o OrçaFechou for encerrado, você é avisado com pelo menos 30 dias de antecedência para baixar seus dados, e recebe de volta o valor proporcional ao tempo pago e não usado.</li>
      </ul>

      <h2>7. Compromissos de cada lado</h2>
      <ul>
        <li><strong>Do OrçaFechou:</strong> manter o app funcionando da melhor forma possível, cuidar dos seus dados como diz a Política de Privacidade, liberar o Pro no prazo e responder no horário de suporte.</li>
        <li><strong>Do assinante:</strong> usar o app de forma honesta, conferir os valores dos próprios orçamentos e cuidar da senha da conta. O que você combina com os seus clientes é responsabilidade sua.</li>
        <li>A conta Pro é de uma pessoa ou de um negócio. Não é permitido revender o acesso.</li>
      </ul>

      <h2>8. Termos de Uso e Privacidade</h2>
      <p>
        Este contrato faz parte dos <a href="#/termos">Termos de Uso</a> e da <a href="#/privacidade">Política de Privacidade</a> do
        OrçaFechou, que continuam valendo. Se algo for diferente entre eles, vale o que for melhor para você neste contrato.
      </p>

      <h2>9. Aceite</h2>
      <p>
        Ao marcar &quot;Li e aceito&quot; no app, você concorda com este contrato. O app guarda a data, a hora e a versão do contrato
        aceito na sua conta. Este aceite vale como assinatura. As leis do Brasil se aplicam, e qualquer disputa pode ser resolvida no foro da sua cidade.
      </p>

      <h2>10. Contato</h2>
      <Contato />
    </>
  )
}

// Assinatura do responsável (nome escrito + identificação).
export function AssinaturaResponsavel() {
  return (
    <div className="assinatura-contrato">
      <span className="assinatura-nome">{RESPONSAVEL.nome}</span>
      <span className="assinatura-linha" />
      <strong>{RESPONSAVEL.nome}</strong>
      <span>Responsável pelo OrçaFechou · {RESPONSAVEL.local}</span>
      <span>{RESPONSAVEL.email} · orcafechou.vercel.app</span>
      <span>Assinado eletronicamente em {dataVersao}</span>
    </div>
  )
}

// Caixa "Li e aceito" (usada aqui e no passo antes do Pix).
export function AceiteContratoPro({ textoBotao = 'Aceitar o contrato', aoAceitar }) {
  const [marcado, setMarcado] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const aceitar = async () => {
    if (!marcado) return setErro('Marque a caixa "Li e aceito" para continuar.')
    setErro(''); setEnviando(true)
    try {
      const user = await aceitarContratoPro(registroAceiteContratoPro())
      aoAceitar?.(user)
    } catch {
      setErro('Não deu para salvar agora. Confira a internet e tente de novo.')
      setEnviando(false)
    }
  }
  return (
    <div className="aceite-contrato">
      <label className="aceite">
        <input type="checkbox" checked={marcado} onChange={(e) => { setMarcado(e.target.checked); setErro('') }} />
        <span>Li e aceito o Contrato de Assinatura do OrçaFechou Pro, os <a href="/#/termos" target="_blank" rel="noreferrer">Termos de Uso</a> e a <a href="/#/privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a>.</span>
      </label>
      {erro && <p className="erro">{erro}</p>}
      <button type="button" className="botao principal grande" onClick={aceitar} disabled={enviando}>{enviando ? 'Salvando...' : textoBotao}</button>
    </div>
  )
}

export function AceiteFeito({ em }) {
  return (
    <div className="cartao aceite-feito">
      <strong>✅ Contrato aceito</strong>
      <span>Você aceitou este contrato em {dataHoraBR(em)} (versão de {dataVersao}).</span>
    </div>
  )
}

export default function ContratoPro() {
  const { user } = useConta()
  const [aceitoEm, setAceitoEm] = useState(null)
  const em = aceitoEm || aceiteContratoPro(user)
  const voltar = () => (history.length > 1 ? history.back() : (location.hash = '/'))

  return (
    <article className="legal contrato-pro">
      <button type="button" className="botao-link-simples voltar-legal nao-imprimir" onClick={voltar}>← Voltar</button>
      <h1>Contrato de Assinatura do OrçaFechou Pro</h1>
      <p className="dica">Versão de {dataVersao}</p>
      <p className="legal-resumo">
        <strong>Resumo:</strong> você paga o Pro por Pix ({dinheiro(PLANOS.mensal.valor)} por mês ou {dinheiro(PLANOS.anual.valor)} por ano),
        o Pro é liberado em {SUPORTE.liberacao} depois do comprovante, o suporte é pelo WhatsApp {SUPORTE.horario},
        não tem débito automático nem fidelidade, e você pode pedir o dinheiro todo de volta em até 7 dias.
      </p>

      <TextoContratoPro email={user?.email} />

      <AssinaturaResponsavel />

      <div className="nao-imprimir">
        {em ? <AceiteFeito em={em} /> : user ? (
          <AceiteContratoPro aoAceitar={(u) => setAceitoEm(u?.user_metadata?.contrato_pro_aceito_em || new Date().toISOString())} />
        ) : nuvemAtiva ? (
          <div className="cartao aceite-feito">
            <strong>Para aceitar</strong>
            <span>Entre na sua conta do OrçaFechou e abra este link de novo. O botão &quot;Li e aceito&quot; aparece aqui embaixo.</span>
            <a className="botao principal" href="#/entrar">Entrar na minha conta</a>
          </div>
        ) : null}
        <p className="legal-rodape"><button type="button" className="botao-link-simples" onClick={() => window.print()}>Salvar em PDF / imprimir</button></p>
      </div>
    </article>
  )
}

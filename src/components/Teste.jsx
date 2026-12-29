import { useEffect, useState } from 'react'
import { PLANOS, LANCAMENTO, nuvemAtiva } from '../lib/supabase.js'
import { useConta, mostrarPresenteTeste } from '../lib/conta.js'
import { dataBR, dinheiro } from '../lib/formato.js'
import { economiaAnual } from '../lib/pro.js'
import { DIAS_TESTE, etapaTeste, jaViuAviso, marcarAvisoVisto } from '../lib/teste.js'
import { listarDocs } from '../lib/dados.js'
import { resumoDoMes, mesAtual } from '../lib/resumo.js'

// O que a pessoa ganha nos 7 dias: escrito pelo resultado, não pela função.
const GANHOS = [
  ['👀', 'Saber quando o cliente abriu o orçamento'],
  ['😴', 'Lembrete pronto pra quem não respondeu'],
  ['💰', 'Cobrança pronta no WhatsApp com seu Pix'],
  ['♾️', 'Orçamentos sem limite no mês'],
  ['🎨', 'Sua logo e sua cor no orçamento'],
]

// Comemoração: "Você ganhou 7 dias de Pro" (logo depois de mandar o 1º orçamento).
export function TesteGanhou() {
  const { presenteTeste } = useConta()
  if (!presenteTeste) return null
  const fechar = () => mostrarPresenteTeste(null)
  return (
    <div className="festa-fundo" role="dialog" aria-modal="true" aria-labelledby="teste-titulo" onClick={fechar}>
      <div className="festa-cartao" onClick={(e) => e.stopPropagation()}>
        <div className="festa-coroa" aria-hidden="true">🎁</div>
        <h1 id="teste-titulo">Primeiro orçamento enviado!</h1>
        <p className="festa-sub">De presente, você ganhou <strong>{DIAS_TESTE} dias de Pro</strong> pra testar tudo. Não precisa pagar nada nem cadastrar cartão.</p>
        <div className="festa-plano">
          <span>Pro liberado</span>
          {presenteTeste.ate && <strong>até {dataBR(presenteTeste.ate)}</strong>}
        </div>
        <ul className="festa-lista">{GANHOS.map(([i, t]) => <li key={t}>{i} {t}</li>)}</ul>
        <p className="dica">Quando acabar, você volta sozinho pro plano grátis. Nada é cobrado.</p>
        <button className="botao principal grande" onClick={fechar}>Show, bora usar</button>
      </div>
    </div>
  )
}

// Aviso de fim de teste (por volta do 5º dia, no último dia e quando acaba), uma vez cada.
// Mostra o anual em destaque e leva direto pro Pix.
export function AvisoFimTeste() {
  const { conta, admin, presenteTeste } = useConta()
  const etapa = nuvemAtiva && !admin && !presenteTeste ? etapaTeste(conta) : null
  const ate = conta?.pro_ate
  const [aberto, setAberto] = useState(false)
  useEffect(() => {
    if (!etapa || jaViuAviso(etapa, ate)) return
    // Espera a pessoa abrir o app com calma antes de mostrar.
    const t = setTimeout(() => setAberto(true), 1500)
    return () => clearTimeout(t)
  }, [etapa, ate])

  if (!aberto || !etapa) return null
  const fechar = () => { marcarAvisoVisto(etapa, ate); setAberto(false) }
  const eco = economiaAnual(PLANOS)
  const r = resumoDoMes(listarDocs(), mesAtual())

  const titulo = etapa === 'acabou' ? 'Seu teste do Pro acabou'
    : etapa === 'ultimo' ? 'Hoje é o último dia do seu Pro'
    : 'Seu teste do Pro acaba em 2 dias'
  const sub = etapa === 'acabou'
    ? 'Tudo que você fez continua salvo. Você voltou pro plano grátis. Quer continuar com o Pro?'
    : `Seu Pro vai até ${dataBR(ate)}. Pra não perder os recursos, escolha um plano. Se não quiser, tudo bem: você volta pro grátis e nada é cobrado.`

  return (
    <div className="folha-fundo" role="dialog" aria-modal="true" aria-labelledby="fim-teste-titulo" onClick={fechar}>
      <div className="folha fim-teste" onClick={(e) => e.stopPropagation()}>
        <div className="folha-alca" />
        <h2 id="fim-teste-titulo">{titulo}</h2>
        <p className="dica">{sub}</p>
        {r.fechado > 0 && <p className="fim-teste-valor">Este mês o app já te ajudou a fechar <strong>{dinheiro(r.fechado)}</strong>.</p>}
        <a className="fim-teste-plano destaque" href="#/plano/anual" onClick={fechar}>
          <span className="selo">Mais em conta · economize {dinheiro(eco.economia)}</span>
          <strong>Pro Anual: {dinheiro(eco.porMes)} por mês</strong>
          <small>Pago uma vez: {dinheiro(PLANOS.anual.valor)} por 12 meses, no Pix</small>
        </a>
        <a className="fim-teste-plano" href="#/plano/mensal" onClick={fechar}>
          <strong>Pro Mensal: {dinheiro(PLANOS.mensal.valor)} por mês</strong>
          <small>Paga um mês de cada vez, no Pix</small>
        </a>
        {LANCAMENTO.ativo && <p className="dica fim-teste-garantia">🚀 Preço de lançamento, só para os {LANCAMENTO.vagas} primeiros assinantes. Quem assina agora mantém este preço quando renovar.</p>}
        <p className="dica fim-teste-garantia">🛡️ Não tem débito automático. E se não gostar, devolvemos o Pix em até 7 dias.</p>
        <button className="botao-link-simples" onClick={fechar}>{etapa === 'acabou' ? 'Agora não, seguir no grátis' : 'Agora não'}</button>
      </div>
    </div>
  )
}

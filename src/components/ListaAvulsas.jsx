import { useState } from 'react'
import { lerCobrancas, mudarCobranca, apagarCobranca } from '../lib/cobrancasAvulsas.js'
import { mensagemAvulsa, CHAVE_RECIBO_RASCUNHO } from '../lib/cobranca.js'
import { dinheiro, dataBR, linkWhatsApp } from '../lib/formato.js'
import { tempoAtras, avisar } from '../lib/avisos.js'
import { soltarConfete } from './Confete.jsx'

// Lista das cobranças avulsas: lembrar de novo, marcar como pago e, depois de pago, fazer o recibo.
export default function ListaAvulsas({ perfil, pro, versao, aoMudar }) {
  const [verPagas, setVerPagas] = useState(false)
  void versao // muda quando uma cobrança nova é salva, pra ler a lista de novo
  const lista = lerCobrancas()
  if (!lista.length) return null
  // Paga há pouco e ainda sem recibo continua em cima, com o botão do recibo à mão.
  const recente = (c) => !c.reciboEm && Date.now() - new Date(c.pagoEm) < 7 * 86400000
  const abertas = lista.filter((c) => !c.pagoEm || recente(c))
  const pagas = lista.filter((c) => c.pagoEm && !recente(c))

  const lembrar = (c) => {
    if (!pro) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(c.telefone, mensagemAvulsa(perfil, c)), '_blank')
    mudarCobranca(c.id, { lembradoEm: new Date().toISOString() }).then(aoMudar)
  }
  const pago = async (c) => {
    await mudarCobranca(c.id, { pagoEm: new Date().toISOString() })
    soltarConfete(); avisar(`💸 ${dinheiro(c.valor)} no bolso!`)
    aoMudar()
  }
  const desfazer = (c) => mudarCobranca(c.id, { pagoEm: undefined }).then(aoMudar)
  const apagar = (c) => { if (confirm('Apagar esta cobrança da lista?')) apagarCobranca(c.id).then(aoMudar) }
  const recibo = (c) => {
    try { localStorage.setItem(CHAVE_RECIBO_RASCUNHO, JSON.stringify(c)) } catch { /* */ }
    mudarCobranca(c.id, { reciboEm: new Date().toISOString() }).catch(() => {})
    location.hash = '/novo/recibo'
  }

  const item = (c) => (
    <li key={c.id} className={`cobranca surgir ${c.pagoEm ? 'paga' : ''}`}>
      <div className="cobranca-topo">
        <div>
          <strong>{c.nome || 'Sem nome'}</strong>
          <div className="sub">{[c.rotulo, c.descricao].filter(Boolean).join(' · ')}</div>
          <div className="sub">
            {c.pagoEm ? <>✅ Pago em {dataBR(c.pagoEm.slice(0, 10))}</> : <>Cobrado {tempoAtras(c.lembradoEm || c.criadoEm)}</>}
          </div>
        </div>
        <div className="cobranca-valores">
          <strong className="cobranca-valor">{dinheiro(c.valor)}</strong>
          {c.total > c.valor && <small>de {dinheiro(c.total)}</small>}
        </div>
      </div>
      {c.pagoEm ? (
        <div className="acoes-linha">
          <button className="botao principal" onClick={() => recibo(c)}>🧾 {c.reciboEm ? 'Fazer o recibo de novo' : 'Fazer o recibo'}</button>
          <button className="botao" onClick={() => desfazer(c)}>Não pagou</button>
        </div>
      ) : (
        <div className="acoes-linha">
          <button className="botao principal" onClick={() => pago(c)}>✓ Marcar como pago</button>
          <button className="botao whatsapp" onClick={() => lembrar(c)}>Lembrar de novo</button>
        </div>
      )}
      <div className="acoes-linha secundarias">
        <button className="botao-link-simples" onClick={() => apagar(c)}>Apagar</button>
      </div>
    </li>
  )

  return (
    <>
      <h2 className="titulo-secao">📅 Cobranças avulsas</h2>
      {abertas.length > 0 ? <ul className="lista">{abertas.map(item)}</ul> : <p className="dica">Nenhuma esperando pagamento.</p>}
      {pagas.length > 0 && (
        <>
          <button className="botao-link-simples" onClick={() => setVerPagas((v) => !v)}>{verPagas ? 'Esconder as pagas' : `Ver as pagas (${pagas.length})`}</button>
          {verPagas && <ul className="lista">{pagas.map(item)}</ul>}
        </>
      )}
    </>
  )
}

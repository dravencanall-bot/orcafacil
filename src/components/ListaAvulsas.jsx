import { useState } from 'react'
import { lerCobrancas, mudarCobranca, apagarCobranca } from '../lib/cobrancasAvulsas.js'
import { mensagemAvulsa, pixAvulso, saldo, CHAVE_RECIBO_RASCUNHO } from '../lib/cobranca.js'
import { pegarDoc, salvarDoc, comStatus } from '../lib/dados.js'
import { dinheiro, dataBR, linkWhatsApp } from '../lib/formato.js'
import { tempoAtras, avisar } from '../lib/avisos.js'
import { soltarConfete } from './Confete.jsx'

// Lista dos lembretes de pagamento (avulsos ou de um orçamento): lembrar de novo,
// marcar como pago e, depois de pago, fazer o recibo.

// Lembrete de um orçamento: quando marca pago, o orçamento fica sabendo quanto já entrou.
async function anotarNoOrcamento(c, sinal) {
  const o = c.docId ? pegarDoc(c.docId) : null
  if (!o) return
  const { total, recebido } = saldo(o)
  const novo = Math.max(0, Math.min(total, (o.status === 'pago' ? total : recebido) + sinal * c.valor))
  let d = { ...o, recebido: novo }
  if (novo >= total - 0.005) d = comStatus(d, 'pago')
  else if (o.status === 'pago' || ['rascunho', 'enviado'].includes(o.status || 'rascunho')) d = comStatus(d, 'aprovado')
  await salvarDoc(d).catch(() => {})
}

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
  const mandarPix = (c) => {
    if (!pro) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(c.telefone, pixAvulso(perfil, c.valor)), '_blank')
  }
  const pago = async (c) => {
    await mudarCobranca(c.id, { pagoEm: new Date().toISOString() })
    await anotarNoOrcamento(c, 1)
    soltarConfete(); avisar(`💸 ${dinheiro(c.valor)} no bolso!`)
    aoMudar()
  }
  const desfazer = (c) => mudarCobranca(c.id, { pagoEm: undefined }).then(() => anotarNoOrcamento(c, -1)).then(aoMudar)
  const apagar = (c) => { if (confirm('Apagar esta cobrança da lista?')) apagarCobranca(c.id).then(aoMudar) }
  const recibo = (c) => {
    try { localStorage.setItem(CHAVE_RECIBO_RASCUNHO, JSON.stringify(c)) } catch { /* */ }
    mudarCobranca(c.id, { reciboEm: new Date().toISOString() }).catch(() => {})
    location.hash = c.docId && pegarDoc(c.docId) ? `/recibo-de/${c.docId}` : '/novo/recibo'
  }

  const item = (c) => (
    <li key={c.id} className={`cobranca surgir ${c.pagoEm ? 'paga' : ''}`}>
      <div className="cobranca-topo">
        <div>
          <strong>{c.nome || 'Sem nome'}</strong>
          <div className="sub">{[c.rotulo, c.descricao, c.numero && `orçamento nº ${String(c.numero).padStart(4, '0')}`].filter(Boolean).join(' · ')}</div>
          {c.data && !c.pagoEm && <div className="sub">📆 Pagar até {dataBR(c.data)}</div>}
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
        {!c.pagoEm && perfil.pixChave && c.valor > 0 && <button className="botao-link-simples" onClick={() => mandarPix(c)}>📋 Mandar o Pix copia e cola</button>}
        <button className="botao-link-simples" onClick={() => apagar(c)}>Apagar</button>
      </div>
    </li>
  )

  return (
    <>
      <h2 className="titulo-secao">📅 Lembretes de pagamento</h2>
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

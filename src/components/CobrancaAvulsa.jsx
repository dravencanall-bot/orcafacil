import { useState } from 'react'
import { PARTES, mensagemAvulsa, pixAvulso, CHAVE_RECIBO_RASCUNHO } from '../lib/cobranca.js'
import { dinheiro, lerNumero, linkWhatsApp, valorNoCampo } from '../lib/formato.js'
import CampoDinheiro from './CampoDinheiro.jsx'
import { guardarCobranca } from '../lib/cobrancasAvulsas.js'
import DuasMensagens from './DuasMensagens.jsx'

// Cobrança avulsa: sem orçamento no app. Nome, WhatsApp, o que é, total, quanto cobrar agora
// (entrada ou parcela) e manda no WhatsApp com a chave Pix. Depois dá pra fazer o recibo.
export default function CobrancaAvulsa({ perfil, pro, fechar, aoSalvar }) {
  const [f, setF] = useState({ nome: '', telefone: '', descricao: '', total: '', valor: '', rotulo: 'Entrada', data: '' })
  const [mandou, setMandou] = useState(false)
  const [idSalvo, setIdSalvo] = useState(null)
  const [mandouPix, setMandouPix] = useState(false)
  const mudar = (campo, v) => setF((x) => ({ ...x, [campo]: v }))
  const total = lerNumero(f.total)
  const valor = lerNumero(f.valor)
  const pronto = valor > 0
  const texto = mensagemAvulsa(perfil, { nome: f.nome, descricao: f.descricao, total, valor, rotulo: f.rotulo })
  const codigoPix = pronto && perfil.pixChave ? pixAvulso(perfil, valor) : null

  const enviar = () => {
    if (!pro) { location.hash = '/plano'; return }
    if (!pronto) return
    window.open(linkWhatsApp(f.telefone, texto), '_blank')
    setMandou(true)
    // Fica salva na lista do Cobrar, pra marcar como pago e fazer o recibo depois.
    guardarCobranca({ id: idSalvo, ...f, total: total || valor, valor, lembradoEm: new Date().toISOString() })
      .then((c) => { setIdSalvo(c.id); aoSalvar?.() })
  }
  const enviarPix = () => {
    if (!pro) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(f.telefone, codigoPix), '_blank')
    setMandouPix(true)
  }
  const fazerRecibo = () => {
    try { localStorage.setItem(CHAVE_RECIBO_RASCUNHO, JSON.stringify({ ...f, total: total || valor, valor })) } catch { /* */ }
    location.hash = '/novo/recibo'
  }

  return (
    <div className="lembrete-parte formulario surgir">
      <div className="lembrete-parte-topo">
        <strong>📅 Lembrete de pagamento</strong>
        <button type="button" className="botao-link-simples" onClick={fechar}>Fechar</button>
      </div>
      <p className="dica">Pra cobrar a entrada (ou uma parcela) de um serviço que você orçou fora do app. Vai no WhatsApp com a sua chave Pix.</p>
      <label>Nome do cliente<input value={f.nome} onChange={(e) => mudar('nome', e.target.value)} placeholder="Ex.: Dona Maria" autoComplete="off" /></label>
      <label>WhatsApp do cliente <small className="opcional">(opcional)</small><input value={f.telefone} onChange={(e) => mudar('telefone', e.target.value)} placeholder="(51) 98888-7777" inputMode="tel" autoComplete="off" /></label>
      <label>O que é <small className="opcional">(descrição)</small><input value={f.descricao} onChange={(e) => mudar('descricao', e.target.value)} placeholder="Ex.: Cozinha planejada" maxLength={120} /></label>
      <label>Valor total do serviço (R$)<CampoDinheiro valor={f.total} mudar={(v) => mudar('total', v)} placeholder="0" /></label>
      <span className="rotulo-campo">Essa cobrança é:</span>
      <div className="rapidos">
        {PARTES.map((p) => <button type="button" key={p} className={`chip ${f.rotulo === p ? 'ativo' : ''}`} onClick={() => mudar('rotulo', p)}>{p}</button>)}
      </div>
      <label>Ou escreva do seu jeito<input value={f.rotulo} onChange={(e) => mudar('rotulo', e.target.value)} placeholder="Ex.: 2ª de 3" maxLength={40} /></label>
      <label className="campo-grande">Valor desta cobrança (R$)<CampoDinheiro valor={f.valor} mudar={(v) => mudar('valor', v)} placeholder="0" /></label>
      {total > 0 && (
        <div className="rapidos">
          <button type="button" className="chip" onClick={() => mudar('valor', valorNoCampo(total / 2))}>Metade ({dinheiro(total / 2)})</button>
          <button type="button" className="chip" onClick={() => mudar('valor', valorNoCampo(total))}>Tudo ({dinheiro(total)})</button>
        </div>
      )}
      <label>Data do pagamento <small className="opcional">(opcional)</small><input type="date" value={f.data} onChange={(e) => mudar('data', e.target.value)} /></label>
      {total > 0 && valor > total && <p className="erro">O valor desta cobrança passa do total. Confira.</p>}
      {!perfil.pixChave && <p className="dica">Cadastre sua chave Pix em <a href="#/perfil">Meus dados</a> pra ela ir junto na mensagem.</p>}
      {pronto && (
        <details className="previa-msg" open>
          <summary>Mensagem que vai</summary>
          <p>{texto}</p>
          {codigoPix && <p className="previa-pix">{codigoPix}</p>}
        </details>
      )}
      <DuasMensagens pronto={pronto} codigoPix={codigoPix} mandou={mandou} mandouPix={mandouPix} enviar={enviar} enviarPix={enviarPix} pro={pro} />
      {mandou && <p className="dica">✓ Ficou salvo na lista aqui embaixo. Quando pagarem, toque em “Marcar como pago” e depois em “Fazer o recibo”.</p>}
      {!mandou && pronto && <button className="botao-link-simples" onClick={fazerRecibo}>🧾 Já pagou? Fazer o recibo direto</button>}
    </div>
  )
}

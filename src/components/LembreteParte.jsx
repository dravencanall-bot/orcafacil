import { useState } from 'react'
import { PARTES, parteSugerida, mensagemParte, pixDaParte, saldo } from '../lib/cobranca.js'
import { salvarDoc } from '../lib/dados.js'
import { dinheiro, lerNumero, linkWhatsApp, valorNoCampo } from '../lib/formato.js'
import CampoDinheiro from './CampoDinheiro.jsx'

// "Lembrete de pagamento" de uma parte: escolhe Entrada/parcela e o valor,
// e manda no WhatsApp com o valor, a referência e a chave Pix. Recurso do Pro (igual à cobrança).
export default function LembreteParte({ doc, perfil, link, pro, aoSalvar, fechar }) {
  const [sug] = useState(() => parteSugerida(doc))
  const [rotulo, setRotulo] = useState(sug.rotulo)
  const [valor, setValor] = useState(() => valorNoCampo(sug.valor))
  const [mandouPix, setMandouPix] = useState(false)
  const { total, falta } = saldo(doc)
  const v = lerNumero(valor)
  const texto = mensagemParte(doc, perfil, link, { valor: v, rotulo })
  const codigoPix = v > 0 ? pixDaParte(doc, perfil, v) : null

  const enviar = () => {
    if (!pro) { location.hash = '/plano'; return }
    if (!(v > 0)) return
    window.open(linkWhatsApp(doc.cliente?.telefone, texto), '_blank')
    const novo = { ...doc, cobradoEm: new Date().toISOString(), cobrancas: (doc.cobrancas || 0) + 1 }
    salvarDoc(novo).then(() => aoSalvar?.(novo)).catch(() => {})
  }
  const enviarPix = () => {
    if (!pro) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(doc.cliente?.telefone, codigoPix), '_blank')
    setMandouPix(true)
  }

  return (
    <div className="lembrete-parte formulario surgir">
      <div className="lembrete-parte-topo">
        <strong>📅 Lembrete de pagamento</strong>
        {fechar && <button type="button" className="botao-link-simples" onClick={fechar}>Fechar</button>}
      </div>
      <span className="rotulo-campo">Referente a:</span>
      <div className="rapidos">
        {PARTES.map((p) => (
          <button type="button" key={p} className={`chip ${rotulo === p ? 'ativo' : ''}`} onClick={() => setRotulo(p)}>{p}</button>
        ))}
      </div>
      <label>Ou escreva do seu jeito<input value={rotulo} onChange={(e) => setRotulo(e.target.value)} placeholder="Ex.: 2ª de 3" maxLength={40} /></label>
      <label className="campo-grande">Valor (R$)<CampoDinheiro valor={valor} mudar={setValor} placeholder="0" /></label>
      <div className="rapidos">
        <button type="button" className="chip" onClick={() => setValor(valorNoCampo(total / 2))}>Metade ({dinheiro(total / 2)})</button>
        {falta > 0 && falta < total && <button type="button" className="chip" onClick={() => setValor(valorNoCampo(falta))}>O que falta ({dinheiro(falta)})</button>}
      </div>
      {!perfil.pixChave && <p className="dica">Cadastre sua chave Pix em <a href="#/perfil">Meus dados</a> pra ela ir junto na mensagem.</p>}
      <details className="previa-msg" open>
        <summary>Mensagem que vai</summary>
        <p>{texto}</p>
      </details>
      <button className="botao whatsapp grande" onClick={enviar} disabled={!(v > 0)}>Mandar lembrete no WhatsApp {!pro && '🔒'}</button>
      {codigoPix && <button className="botao-link-simples" onClick={enviarPix}>{mandouPix ? '✓ Código Pix enviado' : `📋 Mandar o Pix copia e cola sozinho (mais fácil de copiar)`}</button>}
    </div>
  )
}

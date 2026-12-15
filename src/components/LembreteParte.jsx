import { useState } from 'react'
import { PARTES, parteSugerida, mensagemParte, pixDaParte, saldo, servicoDoDoc } from '../lib/cobranca.js'
import { salvarDoc } from '../lib/dados.js'
import { guardarCobranca, lerCobrancas } from '../lib/cobrancasAvulsas.js'
import { dinheiro, lerNumero, linkWhatsApp, valorNoCampo } from '../lib/formato.js'
import CampoDinheiro from './CampoDinheiro.jsx'
import DuasMensagens from './DuasMensagens.jsx'

// "Lembrete de pagamento" de uma parte do orçamento (entrada, parcela...): valor, data e chave Pix
// na 1ª mensagem, o Pix copia e cola na 2ª. Fica salvo no Cobrar pra marcar pago e fazer o recibo.
export default function LembreteParte({ doc, perfil, pro, aoSalvar, fechar }) {
  const [sug] = useState(() => parteSugerida(doc))
  const [rotulo, setRotulo] = useState(sug.rotulo)
  const [valor, setValor] = useState(() => valorNoCampo(sug.valor))
  const [data, setData] = useState('')
  const [mandou, setMandou] = useState(false)
  const [mandouPix, setMandouPix] = useState(false)
  const { total, falta } = saldo(doc)
  const v = lerNumero(valor)
  const texto = mensagemParte(doc, perfil, { valor: v, rotulo, data })
  const codigoPix = v > 0 && perfil.pixChave ? pixDaParte(doc, perfil, v) : null

  const enviar = () => {
    if (!pro) { location.hash = '/plano'; return }
    if (!(v > 0)) return
    window.open(linkWhatsApp(doc.cliente?.telefone, texto), '_blank')
    setMandou(true)
    // Guarda na lista do Cobrar (se já tem um em aberto da mesma parte, atualiza ele).
    const igual = lerCobrancas().find((c) => c.docId === doc.id && !c.pagoEm && c.rotulo === rotulo)
    guardarCobranca({
      ...(igual || {}), docId: doc.id, nome: doc.cliente?.nome || '', telefone: doc.cliente?.telefone || '',
      descricao: servicoDoDoc(doc), numero: doc.numero, total, valor: v, rotulo, data, lembradoEm: new Date().toISOString(),
    }).catch(() => {})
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
      <label className="campo-grande">Valor (R$)<CampoDinheiro valor={valor} mudar={setValor} placeholder="0" /></label>
      <div className="rapidos">
        <button type="button" className="chip" onClick={() => setValor(valorNoCampo(total / 2))}>Metade ({dinheiro(total / 2)})</button>
        {falta > 0 && falta < total && <button type="button" className="chip" onClick={() => setValor(valorNoCampo(falta))}>O que falta ({dinheiro(falta)})</button>}
      </div>
      <label>Data do pagamento <small className="opcional">(opcional)</small><input type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
      {!perfil.pixChave && <p className="dica">Cadastre sua chave Pix em <a href="#/perfil">Meus dados</a> pra ela ir junto na mensagem.</p>}
      <details className="previa-msg" open>
        <summary>Mensagem que vai</summary>
        <p>{texto}</p>
        {codigoPix && <p className="previa-pix">{codigoPix}</p>}
      </details>
      <DuasMensagens pronto={v > 0} codigoPix={codigoPix} mandou={mandou} mandouPix={mandouPix} enviar={enviar} enviarPix={enviarPix} pro={pro} />
      {mandou && <p className="dica">✓ Ficou salvo no <a href="#/cobrar">Cobrar</a>. Quando pagarem, marque “Pago” lá e faça o recibo.</p>}
    </div>
  )
}

import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { lerFala, vozDisponivel, ouvir, resumirComIA } from '../lib/voz.js'
import { lerPerfil } from '../lib/dados.js'
import { dinheiro, lerNumero } from '../lib/formato.js'
import Icone from './Icone.jsx'

const ERROS = {
  'not-allowed': 'O app não tem permissão para usar o microfone. Libere nas configurações do navegador, ou use o microfone do teclado.',
  'service-not-allowed': 'Este navegador não deixa usar o microfone aqui. Toque na caixa de texto e use o microfone do teclado.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.',
  network: 'Sem internet para entender a fala. Use o microfone do teclado.',
}

// Gaveta "Falar o orçamento": a pessoa fala, o app mostra os itens e coloca no orçamento.
// Com a IA ligada, quando a pessoa para de falar a IA entende e resume ("quero fazer uma cadeira" -> "Produção de cadeira").
// Sem IA (ou sem internet), o leitor simples do próprio celular faz o trabalho.
export default function FolhaVoz({ aoColocar, fechar }) {
  const [texto, setTexto] = useState('')
  const [parcial, setParcial] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [erro, setErro] = useState('')
  const [ia, setIa] = useState(null) // resposta da IA: { itens, falta, usados, limite, pro }
  const [pensando, setPensando] = useState(false)
  const [iaAviso, setIaAviso] = useState('')
  const [iaOff, setIaOff] = useState(false) // IA não ligada: fica só no jeito simples
  const parar = useRef(null)
  const base = useRef('')
  const temVoz = vozDisponivel()

  useEffect(() => () => parar.current?.(), [])

  const organizar = async (fala) => {
    if (iaOff || pensando || fala.trim().split(/\s+/).length < 3) return
    setPensando(true)
    setIaAviso('')
    try {
      const r = await resumirComIA({ texto: fala, profissao: lerPerfil().profissao })
      if (!r) { setIaOff(true); return }
      setIa(r.itens.length ? { ...r, fala } : null)
      if (!r.itens.length) setIaAviso(r.falta || 'A IA não achou itens nessa fala. Tente falar o serviço e o valor.')
    } catch (e) {
      setIaAviso(e.message)
      if (e.codigo === 'LIMITE_VOZ') setIaOff(true)
    } finally {
      setPensando(false)
    }
  }

  const ligar = () => {
    if (ouvindo) { parar.current?.(); return }
    setErro('')
    setIa(null)
    base.current = texto.trim()
    try {
      parar.current = ouvir({
        aoTexto: (final, p) => { setTexto([base.current, final].filter(Boolean).join(', ')); setParcial(p) },
        aoFim: (final) => {
          setOuvindo(false); setParcial('')
          organizar([base.current, final].filter(Boolean).join(', '))
        },
        aoErro: (e) => { if (e !== 'aborted') setErro(ERROS[e] || 'Não consegui ouvir. Tente de novo ou use o microfone do teclado.') },
      })
      setOuvindo(true)
    } catch {
      setErro(ERROS['service-not-allowed'])
    }
  }

  const daIA = ia && ia.fala === texto && !ouvindo
  const itens = daIA ? ia.itens : lerFala(texto + (parcial ? ' ' + parcial : ''))
  const soma = itens.reduce((s, i) => s + lerNumero(i.qtd) * lerNumero(i.valor), 0)
  const prontos = daIA ? ia.itens : lerFala(texto)
  const colocar = () => { parar.current?.(); aoColocar(prontos); fechar() }
  const podeIA = !iaOff && !ouvindo && !pensando && !daIA && texto.trim().split(/\s+/).length >= 3

  // Vai direto no <body>: dentro do formulário a gaveta ficava presa no meio da tela.
  return createPortal(
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha folha-voz" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Falar o orçamento">
        <div className="folha-alca" />
        <div className="folha-topo">
          <h2>🎤 Falar o orçamento</h2>
          <button type="button" className="botao" onClick={fechar}>Fechar</button>
        </div>
        <p className="dica">Fale do seu jeito, o serviço e os valores. Ex.: <em>"quero fazer uma cadeira, a madeira deu 200 e cobro 350 a mão de obra"</em></p>

        {temVoz && (
          <button type="button" className={`botao-mic ${ouvindo ? 'ouvindo' : ''}`} onClick={ligar} aria-label={ouvindo ? 'Parar de ouvir' : 'Começar a falar'}>
            <Icone nome="microfone" tamanho={34} />
          </button>
        )}
        {temVoz && <p className="mic-legenda">{ouvindo ? 'Ouvindo... toque para parar' : 'Toque e fale'}</p>}

        <textarea className="voz-texto" rows="3" value={ouvindo && parcial ? `${texto} ${parcial}`.trim() : texto}
          onChange={(e) => setTexto(e.target.value)} readOnly={ouvindo}
          placeholder={temVoz ? 'O que você falar aparece aqui. Dá para corrigir digitando.' : 'Toque aqui e use o microfone do teclado 🎤 para falar.'} />
        {erro && <p className="erro">{erro}</p>}
        {pensando && <p className="voz-ia-status">✨ Entendendo o que você falou...</p>}
        {podeIA && (
          <button type="button" className="botao voz-ia-botao" onClick={() => organizar(texto)}>✨ Organizar com IA</button>
        )}
        {iaAviso && <p className="dica">{iaAviso}</p>}
        {daIA && (
          <p className="voz-ia-status">
            ✨ Organizado pela IA. Confira antes de colocar.
            {ia.falta && <><br /><small>{ia.falta}</small></>}
            {!ia.pro && ia.limite && <><br /><small>Você usou {ia.usados} de {ia.limite} deste mês.</small></>}
          </p>
        )}

        {itens.length > 0 && (
          <ul className="voz-itens">
            {itens.map((i, k) => (
              <li key={k}>
                <span>{i.desc}<small>{i.tipo === 'material' ? 'Material' : 'Serviço'}{lerNumero(i.qtd) !== 1 ? (i.valor ? ` · ${i.qtd} x ${dinheiro(lerNumero(i.valor))}` : ` · ${i.qtd} un.`) : ''}</small></span>
                <strong>{i.valor ? dinheiro(lerNumero(i.qtd) * lerNumero(i.valor)) : 'sem valor'}</strong>
              </li>
            ))}
            <li className="voz-soma"><span>Total</span><strong>{dinheiro(soma)}</strong></li>
          </ul>
        )}

        <div className="folha-rodape">
          <button type="button" className="botao principal grande" disabled={!prontos.length || pensando} onClick={colocar}>
            Colocar no orçamento
          </button>
          <small className="dica">Depois é só conferir e ajustar o que precisar.</small>
        </div>
      </div>
    </div>
  , document.body)
}

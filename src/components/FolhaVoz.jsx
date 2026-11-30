import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { lerFala, vozDisponivel, ouvir } from '../lib/voz.js'
import { dinheiro, lerNumero } from '../lib/formato.js'
import Icone from './Icone.jsx'

const ERROS = {
  'not-allowed': 'O app não tem permissão para usar o microfone. Libere nas configurações do navegador, ou use o microfone do teclado.',
  'service-not-allowed': 'Este navegador não deixa usar o microfone aqui. Toque na caixa de texto e use o microfone do teclado.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.',
  network: 'Sem internet para entender a fala. Use o microfone do teclado.',
}

// Gaveta "Falar o orçamento": a pessoa fala, o app mostra os itens e coloca no orçamento.
export default function FolhaVoz({ aoColocar, fechar }) {
  const [texto, setTexto] = useState('')
  const [parcial, setParcial] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [erro, setErro] = useState('')
  const parar = useRef(null)
  const base = useRef('')
  const temVoz = vozDisponivel()

  useEffect(() => () => parar.current?.(), [])

  const ligar = () => {
    if (ouvindo) { parar.current?.(); return }
    setErro('')
    base.current = texto.trim()
    try {
      parar.current = ouvir({
        aoTexto: (final, p) => { setTexto([base.current, final].filter(Boolean).join(', ')); setParcial(p) },
        aoFim: () => { setOuvindo(false); setParcial('') },
        aoErro: (e) => { if (e !== 'aborted') setErro(ERROS[e] || 'Não consegui ouvir. Tente de novo ou use o microfone do teclado.') },
      })
      setOuvindo(true)
    } catch {
      setErro(ERROS['service-not-allowed'])
    }
  }

  const itens = lerFala(texto + (parcial ? ' ' + parcial : ''))
  const soma = itens.reduce((s, i) => s + lerNumero(i.qtd) * lerNumero(i.valor), 0)
  const colocar = () => { parar.current?.(); aoColocar(lerFala(texto)); fechar() }

  // Vai direto no <body>: dentro do formulário a gaveta ficava presa no meio da tela.
  return createPortal(
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha folha-voz" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Falar o orçamento">
        <div className="folha-alca" />
        <div className="folha-topo">
          <h2>🎤 Falar o orçamento</h2>
          <button type="button" className="botao" onClick={fechar}>Fechar</button>
        </div>
        <p className="dica">Fale cada serviço e o valor. Ex.: <em>"troca de 3 tomadas, 150 reais, mais material 40"</em></p>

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

        {itens.length > 0 && (
          <ul className="voz-itens">
            {itens.map((i, k) => (
              <li key={k}>
                <span>{i.desc}<small>{i.tipo === 'material' ? 'Material' : 'Serviço'}{lerNumero(i.qtd) !== 1 ? ` · ${i.qtd} x ${dinheiro(lerNumero(i.valor))}` : ''}</small></span>
                <strong>{i.valor ? dinheiro(lerNumero(i.qtd) * lerNumero(i.valor)) : 'sem valor'}</strong>
              </li>
            ))}
            <li className="voz-soma"><span>Total</span><strong>{dinheiro(soma)}</strong></li>
          </ul>
        )}

        <div className="folha-rodape">
          <button type="button" className="botao principal grande" disabled={!lerFala(texto).length} onClick={colocar}>
            Colocar no orçamento
          </button>
          <small className="dica">Depois é só conferir e ajustar o que precisar.</small>
        </div>
      </div>
    </div>
  , document.body)
}

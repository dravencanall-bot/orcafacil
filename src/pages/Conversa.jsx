import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { juntarLocal, proximaPergunta, conversarComIA, guardarRascunho } from '../lib/conversa.js'
import { vozDisponivel, ouvir } from '../lib/voz.js'
import { lerCustos, calcularServico, usaVeiculo, prazoDoTempo } from '../lib/custos.js'
import { lerPerfil } from '../lib/dados.js'
import { dinheiro, lerNumero, mascaraDinheiro, valorNoCampo } from '../lib/formato.js'
import { TresPrecos } from '../components/FolhaCalculo.jsx'
import Icone from '../components/Icone.jsx'
import { ir } from '../lib/navegar.js'

const CHAVE = 'of_chat'
const EXEMPLOS = [
  'pintar a sala e o quarto, tinta 400, leva 2 dias, fica a 15 km',
  'trocar 3 tomadas a 50 cada, umas 2 horas, pra dona Maria',
]
const OLA = {
  de: 'app',
  txt: 'Oi! Me conta o serviço do seu jeito, como se fosse um áudio: o que vai fazer, o material, quanto tempo leva e onde é. Pode falar 🎤 ou escrever.',
  exemplo: 'Ex.: "pintar a sala e o quarto, tinta 400, leva 2 dias, fica a 15 km, cliente é João"',
}

const PERGUNTAS = {
  servico: { txt: 'Não achei o serviço nessa frase. Me fala o que vai fazer e, se souber, o valor. Ex.: "pintar a sala, tinta 300".' },
  tempo: { txt: 'Anotei! Quanto tempo leva esse serviço?', chips: ['2 horas', '4 horas', '1 dia', '2 dias', '1 semana', 'Pular'] },
  onde: { txt: 'É longe? Quantos km até o cliente (só a ida)?', chips: ['Na minha oficina', '5 km', '15 km', '30 km', '60 km', 'Pular'] },
  cliente: { txt: 'Qual o nome do cliente?', chips: ['Pular'] },
  pronto: { txt: 'Pronto! Confira aqui embaixo, escolha o preço e toque em "Conferir e enviar".' },
}

const lerChat = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE)) } catch { return null } }
const inicio = () => ({ msgs: [OLA], rasc: { itens: [] }, pergunta: null })

const ERROS_MIC = {
  'not-allowed': 'O app não tem permissão para usar o microfone. Use o microfone do teclado 🎤.',
  'service-not-allowed': 'Este navegador não deixa usar o microfone aqui. Use o microfone do teclado 🎤.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale de novo.',
}

// Chat "Fala que eu monto": a pessoa conta o serviço e o app monta o orçamento, pra conferir antes de enviar.
export default function Conversa() {
  const [estado, setEstado] = useState(() => lerChat() || inicio())
  const { msgs, rasc, pergunta } = estado
  const [texto, setTexto] = useState('')
  const [parcial, setParcial] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [pensando, setPensando] = useState(false)
  const [iaOff, setIaOff] = useState(false)
  const [escolhido, setEscolhido] = useState('bom')
  const [erroMic, setErroMic] = useState('')
  const [editando, setEditando] = useState(null)
  const parar = useRef(null)
  const fim = useRef(null)
  const custos = lerCustos()
  const comVeiculo = usaVeiculo(custos)
  const temVoz = vozDisponivel()

  useEffect(() => { try { sessionStorage.setItem(CHAVE, JSON.stringify(estado)) } catch { /* */ } }, [estado])
  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs.length, pensando])
  useEffect(() => () => parar.current?.(), [])

  const falarDoApp = (p) => ({ de: 'app', txt: PERGUNTAS[p || 'pronto'].txt, chips: PERGUNTAS[p || 'pronto'].chips })

  // A caixa de escrever cresce até umas 5 linhas, como num chat.
  const caixa = useRef(null)
  useEffect(() => { if (!texto && caixa.current) caixa.current.style.height = '' }, [texto])
  const crescer = (el) => { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 140)}px` }

  const enviar = async (bruto) => {
    const t = String(bruto || '').trim()
    if (!t || pensando) return
    setTexto('')
    setErroMic('')
    const msgsEu = [...msgs, { de: 'eu', txt: t }]
    setEstado((e) => ({ ...e, msgs: msgsEu }))

    // "Pular" uma pergunta do app
    if (/^pular$/i.test(t) && pergunta) {
      const novo = { ...rasc, [`pulou${pergunta[0].toUpperCase()}${pergunta.slice(1)}`]: true }
      const p = proximaPergunta(novo, comVeiculo)
      setEstado({ msgs: [...msgsEu, falarDoApp(p)], rasc: novo, pergunta: p })
      return
    }

    if (!iaOff) {
      setPensando(true)
      try {
        const r = await conversarComIA({ conversa: msgsEu.slice(1).map((m) => ({ de: m.de, txt: m.txt })), rascunho: rasc, profissao: lerPerfil().profissao })
        if (r) {
          const p = r.pronto ? null : proximaPergunta(r.rascunho, comVeiculo)
          setEstado({ msgs: [...msgsEu, { de: 'app', txt: r.resposta || falarDoApp(p).txt, chips: p ? PERGUNTAS[p]?.chips : undefined }], rasc: { ...rasc, ...r.rascunho }, pergunta: p })
          setPensando(false)
          return
        }
        setIaOff(true)
      } catch (e) {
        if (e.codigo === 'LIMITE_VOZ') setIaOff(true)
      }
      setPensando(false)
    }
    // Jeito simples (sem IA): o próprio celular lê a frase.
    const novo = juntarLocal(rasc, t, pergunta)
    const p = proximaPergunta(novo, comVeiculo)
    setEstado({ msgs: [...msgsEu, falarDoApp(p)], rasc: novo, pergunta: p })
  }

  const mic = () => {
    if (ouvindo) { parar.current?.(); return }
    setErroMic('')
    try {
      parar.current = ouvir({
        aoTexto: (final, p) => { setTexto(final); setParcial(p) },
        aoFim: (final) => { setOuvindo(false); setParcial(''); if (final.trim()) enviar(final) },
        aoErro: (e) => { if (e !== 'aborted') setErroMic(ERROS_MIC[e] || 'Não consegui ouvir. Tente de novo ou escreva.') },
      })
      setOuvindo(true)
    } catch { setErroMic(ERROS_MIC['service-not-allowed']) }
  }

  const mudarItens = (f) => setEstado((e) => ({ ...e, rasc: { ...e.rasc, itens: f(e.rasc.itens || []) } }))
  const tirarItem = (k) => { mudarItens((l) => l.filter((_, j) => j !== k)); setEditando(null) }
  const mudarItem = (k, campo, v) => mudarItens((l) => l.map((i, j) => (j === k ? { ...i, [campo]: v } : i)))
  // Fecha a edição: item sem nome e sem valor some; nome começa com letra maiúscula.
  const pronto = () => {
    mudarItens((l) => l
      .map((i) => ({ ...i, desc: i.desc.trim() ? i.desc.trim()[0].toUpperCase() + i.desc.trim().slice(1) : '' }))
      .filter((i) => i.desc || lerNumero(i.valor)))
    setEditando(null)
  }
  const novoItem = () => { mudarItens((l) => [...l, { desc: '', qtd: '1', valor: '', tipo: 'servico' }]); setEditando(itens.length) }
  const recomecar = () => { setEstado(inicio()); setEscolhido('bom'); setEditando(null) }

  // Conta do preço com os custos da pessoa
  const itens = rasc.itens || []
  const material = itens.filter((i) => i.tipo === 'material').reduce((s, i) => s + lerNumero(i.qtd) * lerNumero(i.valor), 0)
  const falado = itens.reduce((s, i) => s + lerNumero(i.qtd) * lerNumero(i.valor), 0)
  const servico = { material: material ? String(material).replace('.', ',') : '', tempo: rasc.tempo || '', unidade: rasc.unidade || 'horas',
    onde: rasc.onde || '', km: rasc.km || '', idas: rasc.idas || '1', veiculo: 0, ajudante: !!rasc.ajudante, deslocamento: '', valorHora: '', outros: '' }
  const conta = calcularServico(custos, servico)
  const temPrecos = custos.feito && conta.custo > 0
  const escolha = temPrecos ? escolhido : 'falado'
  const preco = { minimo: conta.minimo, bom: conta.bom, maximo: conta.maximo }[escolha] || 0

  const conferir = () => {
    guardarRascunho({ cliente: rasc.cliente || '', itens, prazo: prazoDoTempo(servico), preco, servico })
    try { sessionStorage.removeItem(CHAVE) } catch { /* */ }
    ir('/novo/conversa')
  }

  const ultima = msgs[msgs.length - 1]

  return (
    <section className="pagina conversa">
      <div className="conversa-cabeca">
        <a href="#/" className="botao-redondo" aria-label="Voltar"><Icone nome="voltar" /></a>
        <div><h1>Fala que eu monto</h1><small>Você fala, o app monta o orçamento</small></div>
        {msgs.length > 1 && <button type="button" className="botao-link-simples" onClick={recomecar}>Começar de novo</button>}
      </div>

      {msgs.length === 1 && !pensando && (
        <div className="falar-intro surgir">
          {temVoz ? (
            <button type="button" className={`falar-intro-mic ${ouvindo ? 'ouvindo' : ''}`} onClick={mic} aria-label={ouvindo ? 'Parar de ouvir' : 'Começar a falar'}>
              <Icone nome="microfone" tamanho={56} />
            </button>
          ) : (
            <span className="falar-intro-mic" aria-hidden="true"><Icone nome="microfone" tamanho={56} /></span>
          )}
          <strong>{ouvindo ? 'Pode falar... toque de novo quando terminar' : temVoz ? 'Toque e fale o serviço' : 'Escreva o serviço na caixa embaixo'}</strong>
          {!ouvindo && <p className="falar-ou-escreva">✍️ Prefere digitar? Escreva na caixa <b>aqui embaixo</b>, do jeito que vier, sem se preocupar. O app arruma e monta o orçamento.</p>}
          {ouvindo && (texto || parcial) && <p className="falar-intro-ouvido">“{`${texto} ${parcial}`.trim()}”</p>}
          {!ouvindo && (
            <>
              <ol className="falar-passos">
                <li><b>Fale</b> o que vai fazer, o material, quanto tempo leva e onde é</li>
                <li><b>Confira</b> o orçamento e escolha o preço</li>
                <li><b>Mande</b> pro cliente no WhatsApp</li>
              </ol>
              <span className="rotulo-escolha">Ou toque num exemplo pra ver como funciona:</span>
              <div className="falar-exemplos">
                {EXEMPLOS.map((e) => <button type="button" key={e} className="chip" onClick={() => enviar(e)}>“{e}”</button>)}
              </div>
            </>
          )}
        </div>
      )}

      <div className="conversa-msgs">
        {msgs.slice(1).map((m, k) => (
          <div key={k} className={`balao ${m.de}`}>
            {m.txt}
            {m.exemplo && <small>{m.exemplo}</small>}
          </div>
        ))}
        {pensando && <div className="balao app pensando">✨ Pensando...</div>}

        {itens.length > 0 && (
          <div className="conversa-rascunho">
            <strong className="conversa-rascunho-titulo">📝 Seu orçamento</strong>
            {rasc.cliente && <p className="conversa-linha">Cliente: <b>{rasc.cliente}</b></p>}
            <ul className="voz-itens">
              {itens.map((i, k) => editando === k ? (
                <li key={k} className="voz-item conversa-item-editar">
                  <input className="voz-item-nome" value={i.desc} placeholder="Nome do item (ex.: Retirada de porta)" autoFocus={!i.desc}
                    onChange={(e) => mudarItem(k, 'desc', e.target.value)} aria-label="Nome do item" />
                  <div className="voz-item-linha">
                    <label className="voz-item-valor">
                      <span>R$</span>
                      <input inputMode="decimal" value={valorNoCampo(i.valor)} placeholder="0"
                        onChange={(e) => mudarItem(k, 'valor', mascaraDinheiro(e.target.value))} aria-label="Valor" />
                    </label>
                    {lerNumero(i.qtd) !== 1 && <small className="voz-item-qtd">{i.qtd} x</small>}
                    <div className="voz-item-tipo" role="group" aria-label="Tipo">
                      <button type="button" className={i.tipo !== 'material' ? 'ativo' : ''} onClick={() => mudarItem(k, 'tipo', 'servico')}>Serviço</button>
                      <button type="button" className={i.tipo === 'material' ? 'ativo' : ''} onClick={() => mudarItem(k, 'tipo', 'material')}>Material</button>
                    </div>
                    <button type="button" className="voz-item-tirar" onClick={() => tirarItem(k)} aria-label="Tirar item">🗑</button>
                  </div>
                  <button type="button" className="botao principal" onClick={pronto}>Pronto</button>
                </li>
              ) : (
                <li key={k}>
                  <button type="button" className="conversa-item-tocar" onClick={() => { if (editando !== null) pronto(); setEditando(k) }} aria-label={`Arrumar ${i.desc}`}>
                    <span>{i.desc || 'Sem nome'}<small>{i.tipo === 'material' ? 'Material' : 'Serviço'}{lerNumero(i.qtd) !== 1 ? ` · ${i.qtd} un.` : ''} · <u>✏️ arrumar</u></small></span>
                    <strong>{i.valor ? dinheiro(lerNumero(i.qtd) * lerNumero(i.valor)) : '—'}</strong>
                  </button>
                  <button type="button" className="botao-x" onClick={() => tirarItem(k)} aria-label={`Tirar ${i.desc}`}>×</button>
                </li>
              ))}
            </ul>
            {editando === null && <button type="button" className="botao-link-simples conversa-item-novo" onClick={novoItem}>+ Adicionar item</button>}
            <p className="conversa-linha pequena">
              {lerNumero(rasc.tempo) > 0 && <>⏱️ {rasc.tempo} {rasc.unidade === 'dias' ? (lerNumero(rasc.tempo) === 1 ? 'dia' : 'dias') : 'horas'} </>}
              {rasc.onde === 'oficina' && <> · 🏠 na oficina</>}
              {rasc.onde === 'cliente' && lerNumero(rasc.km) > 0 && <> · 🚗 {rasc.km} km{lerNumero(rasc.idas) > 1 ? `, ${rasc.idas} idas` : ''}</>}
              {rasc.ajudante && <> · 👷 com ajudante</>}
            </p>

            {temPrecos ? (
              <>
                <TresPrecos conta={conta} escolhido={escolhido} escolher={setEscolhido} />
                {itens.some((i) => i.tipo !== 'material' && lerNumero(i.valor) > 0) && (
                  <button type="button" className={`preco-falado ${escolhido === 'falado' ? 'ativo' : ''}`} onClick={() => setEscolhido('falado')}>
                    Manter os valores que eu falei ({dinheiro(falado)}){falado < conta.minimo ? ' ⚠️ abaixo do mínimo' : ''}
                  </button>
                )}
              </>
            ) : !custos.feito ? (
              <a href="#/custos" className="calc-custos-convite">
                <strong>Quer que o app diga o preço?</strong>
                <small>Preencha "Meus custos" uma vez e aqui aparecem o mínimo, o bom e o máximo.</small>
                <span>Preencher agora →</span>
              </a>
            ) : <p className="dica pequena">Fale quanto tempo leva que o app mostra os preços.</p>}

            <button type="button" className="botao principal grande" onClick={() => { if (editando !== null) pronto(); conferir() }}>
              Conferir e enviar {preco ? `(${dinheiro(preco)})` : ''} →
            </button>
            <small className="dica">Abre o orçamento pronto pra você conferir. Nada vai pro cliente sem você ver.</small>
          </div>
        )}
        <div ref={fim} />
      </div>

      {createPortal(<div className="conversa-barra nao-imprimir">
        {ultima?.de === 'app' && ultima.chips && !pensando && (
          <div className="conversa-chips">
            {ultima.chips.map((c) => <button type="button" key={c} className="chip" onClick={() => enviar(c)}>{c}</button>)}
          </div>
        )}
        {erroMic && <p className="erro pequena">{erroMic}</p>}
        <form className="conversa-entrada" onSubmit={(e) => { e.preventDefault(); enviar(texto) }}>
          {temVoz && (
            <button type="button" className={`conversa-mic ${ouvindo ? 'ouvindo' : ''}`} onClick={mic} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar'}>
              <Icone nome="microfone" tamanho={26} />
            </button>
          )}
          <textarea ref={caixa} rows={1} value={ouvindo && parcial ? `${texto} ${parcial}`.trim() : texto} readOnly={ouvindo}
            onChange={(e) => { setTexto(e.target.value); crescer(e.target) }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); enviar(texto) } }}
            placeholder={ouvindo ? 'Ouvindo... toque no microfone pra parar' : 'Escreva aqui do seu jeito...'} aria-label="Escreva o serviço" />
          <button type="submit" className="conversa-enviar" disabled={!texto.trim() || pensando || ouvindo} aria-label="Enviar"><Icone nome="avancar" /></button>
        </form>
      </div>, document.body)}
    </section>
  )
}

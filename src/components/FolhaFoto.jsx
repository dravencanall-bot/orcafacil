import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { MAX_FOTOS, reduzirFoto, quadrosDoVideo, pedirOrcamento, usoDaIA } from '../lib/foto.js'
import { vozDisponivel, ouvir } from '../lib/voz.js'
import { lerPerfil } from '../lib/dados.js'
import { dinheiro } from '../lib/formato.js'
import { usePro } from '../lib/pro.js'
import { useConta } from '../lib/conta.js'
import Cadeado from './Cadeado.jsx'
import Icone from './Icone.jsx'

const DOLAR = 5.5 // só para mostrar ao dono do app quanto custou, mais ou menos, em reais
const txt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','))
const ESPERA = ['Olhando as fotos...', 'Medindo e contando...', 'Calculando os valores...', 'Quase pronto...']

// Gaveta "Orçar por foto": tira fotos do serviço, a IA sugere os itens, a pessoa confere e coloca no orçamento.
export default function FolhaFoto({ aoColocar, fechar }) {
  const pro = usePro()
  const { admin } = useConta()
  const [fotos, setFotos] = useState([])
  const [texto, setTexto] = useState('')
  const [preparando, setPreparando] = useState(false)
  const [pensando, setPensando] = useState(false)
  const [passo, setPasso] = useState(0)
  const [erro, setErro] = useState('')
  const [res, setRes] = useState(null)
  const [marcados, setMarcados] = useState([])
  const [uso, setUso] = useState(null)
  const [ouvindo, setOuvindo] = useState(false)
  const parar = useRef(null)
  const camera = useRef(null)
  const galeria = useRef(null)

  useEffect(() => { if (pro) usoDaIA().then(setUso) }, [pro])
  useEffect(() => () => parar.current?.(), [])
  useEffect(() => {
    if (!pensando) return
    const t = setInterval(() => setPasso((p) => Math.min(p + 1, ESPERA.length - 1)), 4000)
    return () => clearInterval(t)
  }, [pensando])

  const adicionar = async (e) => {
    const arquivos = [...(e.target.files || [])]
    e.target.value = ''
    if (!arquivos.length) return
    setErro('')
    setPreparando(true)
    try {
      const novas = []
      for (const a of arquivos) {
        if (a.type.startsWith('video/')) novas.push(...await quadrosDoVideo(a))
        else if (a.type.startsWith('image/') || !a.type) novas.push(await reduzirFoto(a))
      }
      setFotos((f) => {
        const todas = [...f, ...novas]
        if (todas.length > MAX_FOTOS) setErro(`Cabem até ${MAX_FOTOS} fotos. Fiquei com as primeiras.`)
        return todas.slice(0, MAX_FOTOS)
      })
    } catch (err) {
      setErro(err.message || 'Não consegui abrir esse arquivo.')
    } finally {
      setPreparando(false)
    }
  }

  const falar = () => {
    if (ouvindo) { parar.current?.(); return }
    const antes = texto.trim()
    try {
      parar.current = ouvir({
        aoTexto: (final, p) => setTexto([antes, final, p].filter(Boolean).join(' ')),
        aoFim: () => setOuvindo(false),
        aoErro: () => setOuvindo(false),
      })
      setOuvindo(true)
    } catch { setOuvindo(false) }
  }

  const gerar = async () => {
    parar.current?.()
    setErro('')
    setPasso(0)
    setPensando(true)
    try {
      const p = lerPerfil()
      const r = await pedirOrcamento({ fotos, texto, cidade: p.cidade, profissao: p.profissao })
      setRes(r)
      setMarcados(r.itens.map(() => true))
      setUso({ pro: true, usados: r.usados, limite: r.limite })
    } catch (err) {
      setErro(err.message)
    } finally {
      setPensando(false)
    }
  }

  const escolhidos = res ? res.itens.filter((_, k) => marcados[k]) : []
  const soma = escolhidos.reduce((s, i) => s + i.qtd * i.valor, 0)
  const colocar = () => {
    aoColocar(escolhidos.map((i) => ({ desc: i.desc, qtd: txt(i.qtd), valor: i.valor ? txt(i.valor) : '', tipo: i.tipo })), res.prazo)
    fechar()
  }
  const acabou = uso && uso.usados >= uso.limite

  // Vai direto no <body>: dentro do formulário a gaveta ficava presa no meio da tela.
  return createPortal(
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha folha-voz folha-foto" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Orçar por foto">
        <div className="folha-alca" />
        <div className="folha-topo">
          <h2>📸 Orçar por foto <span className="selo-pro pequeno">PRO</span></h2>
          <button type="button" className="botao" onClick={fechar}>Fechar</button>
        </div>

        {!pro ? (
          <div className="foto-bloqueio">
            <p className="dica">Tire uma foto do serviço e a inteligência artificial monta o orçamento: itens, quantidades e valores. Você só confere e manda.</p>
            <Cadeado recurso="foto" compacto />
          </div>
        ) : res ? (
          <>
            {res.entendeu ? (
              <>
                <p className="foto-resumo">{res.servico}</p>
                <ul className="voz-itens foto-itens">
                  {res.itens.map((i, k) => (
                    <li key={k} className={marcados[k] ? '' : 'desmarcado'}>
                      <label>
                        <input type="checkbox" checked={!!marcados[k]} onChange={() => setMarcados((m) => m.map((v, j) => (j === k ? !v : v)))} />
                        <span>{i.desc}<small>{i.tipo === 'material' ? 'Material' : 'Serviço'}{i.qtd !== 1 ? ` · ${txt(i.qtd)} x ${dinheiro(i.valor)}` : ''}</small></span>
                      </label>
                      <strong>{dinheiro(i.qtd * i.valor)}</strong>
                    </li>
                  ))}
                  <li className="voz-soma"><span>Total sugerido</span><strong>{dinheiro(soma)}</strong></li>
                </ul>
                {res.prazo && <p className="dica">Prazo sugerido: {res.prazo}</p>}
                <div className="foto-aviso">
                  <strong>⚠️ Valores estimados pela IA</strong>
                  <p>Confira e ajuste para o seu preço antes de mandar ao cliente.</p>
                  {res.avisos.length > 0 && <ul>{res.avisos.map((a, k) => <li key={k}>{a}</li>)}</ul>}
                </div>
              </>
            ) : (
              <div className="foto-aviso"><strong>A IA não conseguiu orçar</strong><p>{res.servico || 'Tente outras fotos, mais de perto e com boa luz.'}</p></div>
            )}
            {admin && <p className="dica foto-custo">Custo desta análise: US$ {res.custo_usd.toFixed(3)} (cerca de {dinheiro(res.custo_usd * DOLAR)})</p>}
            <div className="folha-rodape">
              {res.entendeu && (
                <button type="button" className="botao principal grande" disabled={!escolhidos.length} onClick={colocar}>Colocar no orçamento</button>
              )}
              <button type="button" className="botao-link-simples" onClick={() => setRes(null)}>Voltar e mudar as fotos</button>
            </div>
          </>
        ) : pensando ? (
          <div className="foto-pensando">
            <div className="foto-giro" aria-hidden="true">📸</div>
            <strong>{ESPERA[passo]}</strong>
            <p className="dica">Leva uns 10 a 30 segundos.</p>
          </div>
        ) : (
          <>
            <p className="dica">Tire fotos do local (de longe e de perto). A IA sugere os itens e os valores, você confere.</p>

            <input ref={camera} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={adicionar} />
            <input ref={galeria} type="file" accept="image/*,video/*" multiple style={{ display: 'none' }} onChange={adicionar} />
            <div className="foto-botoes">
              <button type="button" className="botao principal" disabled={preparando || fotos.length >= MAX_FOTOS} onClick={() => camera.current?.click()}>📷 Tirar foto</button>
              <button type="button" className="botao" disabled={preparando || fotos.length >= MAX_FOTOS} onClick={() => galeria.current?.click()}>🖼️ Galeria ou vídeo</button>
            </div>

            {(fotos.length > 0 || preparando) && (
              <div className="foto-miniaturas">
                {fotos.map((f, k) => (
                  <div key={k} className="foto-mini">
                    <img src={f} alt={`Foto ${k + 1}`} />
                    <button type="button" aria-label="Tirar foto" onClick={() => setFotos((l) => l.filter((_, j) => j !== k))}>×</button>
                  </div>
                ))}
                {preparando && <div className="foto-mini carregando">...</div>}
              </div>
            )}

            <div className="foto-texto">
              <textarea className="voz-texto" rows="2" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1500}
                placeholder="Opcional: explique o serviço. Ex.: pintar essa sala, 2 demãos, tinta por minha conta" />
              {vozDisponivel() && (
                <button type="button" className={`foto-mic ${ouvindo ? 'ouvindo' : ''}`} onClick={falar} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar a explicação'}>
                  <Icone nome="microfone" tamanho={20} />
                </button>
              )}
            </div>

            {erro && <p className="erro">{erro}</p>}
            <div className="folha-rodape">
              <button type="button" className="botao principal grande" disabled={!fotos.length || preparando || acabou} onClick={gerar}>
                ✨ Gerar orçamento com IA
              </button>
              {uso && <small className="dica">{acabou ? `Você usou os ${uso.limite} deste mês. Volta a liberar no dia 1º.` : `${uso.usados} de ${uso.limite} usados este mês`}</small>}
            </div>
          </>
        )}
      </div>
    </div>
  , document.body)
}

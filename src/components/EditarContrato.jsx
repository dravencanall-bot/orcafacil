import { createPortal } from 'react-dom'
import { useState } from 'react'
import { clausulasEditaveis, arrumarContrato, contratoMudado, MAX_TEXTO, MAX_EXTRAS } from '../lib/contrato.js'
import { novoId } from '../lib/dados.js'

// Aviso de que o preço, o prazo etc. mudaram depois que a pessoa escreveu o texto dela.
export function AvisoContratoVelho({ velhas }) {
  return (
    <p className="contrato-velho">
      ⚠️ Você mudou o orçamento depois de editar o contrato. Confira {velhas.length === 1 ? 'esta parte' : 'estas partes'} antes de mandar: <strong>{velhas.map((c) => c.titulo).join(', ')}</strong>.
    </p>
  )
}

// Altura da caixa pelo tamanho do texto, pra pessoa ler tudo sem rolar dentro dela.
const linhas = (t) => Math.max(3, String(t).split('\n').reduce((s, l) => s + Math.ceil((l.length + 1) / 34), 0) + 1)

// Gaveta "Editar contrato": mudar, tirar ou acrescentar partes só neste orçamento.
// aoSalvar recebe o novo doc.contrato (pode demorar: no "Ver" grava no servidor).
export default function EditarContrato({ doc, perfil, aoSalvar, fechar }) {
  const [c, setC] = useState(doc.contrato || {})
  const [aberta, setAberta] = useState(null)
  const [mexeu, setMexeu] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const lista = clausulasEditaveis({ ...doc, contrato: c }, perfil)
  const extras = c.extras || []
  const tirados = c.tirados || []

  const mudar = (m) => { setMexeu(true); setC((a) => ({ ...a, ...m })) }
  const escrever = (cl, texto) => mudar({ textos: { ...c.textos, [cl.id]: { texto, base: cl.pronto } } })
  const original = (cl) => { const { [cl.id]: _, ...resto } = c.textos || {}; mudar({ textos: resto }); setAberta(null) }
  const tirar = (cl) => {
    if (cl.extra) mudar({ extras: extras.filter((e) => e.id !== cl.id) })
    else mudar({ tirados: [...tirados, cl.id] })
    setAberta(null)
  }
  const devolver = (cl) => {
    // Se o texto dela estava em branco, volta o pronto.
    const { [cl.id]: meu, ...resto } = c.textos || {}
    mudar({ tirados: tirados.filter((i) => i !== cl.id), textos: meu?.texto.trim() ? c.textos : resto })
  }
  const mudarExtra = (id, campo, valor) => mudar({ extras: extras.map((e) => (e.id === id ? { ...e, [campo]: valor } : e)) })
  const nova = () => { const id = novoId(); mudar({ extras: [...extras, { id, titulo: '', texto: '' }] }); setAberta(id) }
  const tudoOriginal = () => {
    if (!confirm('Voltar o contrato inteiro para o texto pronto do app? O que você escreveu será apagado.')) return
    mudar({ textos: {}, tirados: [], extras: [] }); setAberta(null)
  }

  const cancelar = () => { if (!salvando && (!mexeu || confirm('Sair sem salvar o que você mudou no contrato?'))) fechar() }
  const salvar = async () => {
    setErro(''); setSalvando(true)
    try { await aoSalvar(arrumarContrato(c)) } catch (e) { setErro(e.message); setSalvando(false) }
  }

  return createPortal(
    <div className="folha-fundo nao-imprimir" onClick={cancelar}>
      <div className="folha folha-contrato" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Editar contrato">
        <div className="folha-alca" />
        <div className="folha-topo">
          <h2>✏️ Editar contrato</h2>
          {contratoMudado({ contrato: c }) && <button type="button" className="botao-link-simples" onClick={tudoOriginal}>Voltar tudo ao original</button>}
        </div>
        <p className="dica">Vale só para este orçamento.</p>
        <ul className="editar-clausulas">
          {lista.map((cl) => (
            <li key={cl.id} className={`editar-clausula ${cl.tirada ? 'tirada' : ''} ${cl.editada || cl.extra ? 'editada' : ''}`}>
              {aberta === cl.id && !cl.tirada ? (
                <>
                  {cl.extra
                    ? <input value={cl.titulo} onChange={(e) => mudarExtra(cl.id, 'titulo', e.target.value)} placeholder="Título. Ex.: Do horário" maxLength={80} aria-label="Título" autoFocus={!cl.titulo} />
                    : <strong>{cl.titulo}</strong>}
                  <textarea value={cl.texto} rows={linhas(cl.texto)} maxLength={MAX_TEXTO} aria-label={`Texto: ${cl.titulo || 'nova parte'}`}
                    placeholder={cl.extra ? 'Escreva o combinado. Ex.: O serviço só pode ser feito das 8h às 17h, por regra do condomínio.' : ''}
                    onChange={(e) => (cl.extra ? mudarExtra(cl.id, 'texto', e.target.value) : escrever(cl, e.target.value))} />
                  <div className="editar-clausula-botoes">
                    <button type="button" className="botao principal" onClick={() => setAberta(null)}>Pronto</button>
                    {cl.editada && <button type="button" className="botao" onClick={() => original(cl)}>Voltar ao original</button>}
                  </div>
                </>
              ) : (
                <>
                  <strong>{cl.titulo || 'Parte nova'}{cl.tirada && ' (fora do contrato)'}</strong>
                  {(cl.editada || cl.extra) && !cl.tirada && <small>{cl.extra ? 'Escrita por você' : 'Mudada por você'}</small>}
                  <p>{cl.texto || 'Em branco: não vai pro contrato.'}</p>
                  {cl.velha && (
                    <div className="contrato-velho">
                      O orçamento mudou depois que você escreveu isto. O texto do app agora seria: "{cl.pronto}"
                    </div>
                  )}
                  {cl.fixa ? <small>🔒 Esta parte fica sempre: é ela que explica o aceite pelo link.</small> : (
                    <div className="editar-clausula-botoes">
                      {cl.tirada ? <button type="button" className="botao" onClick={() => devolver(cl)}>Colocar de volta</button> : (
                        <>
                          <button type="button" className="botao" onClick={() => setAberta(cl.id)}>✏️ Mudar</button>
                          {cl.velha && <button type="button" className="botao" onClick={() => original(cl)}>Usar o texto do app</button>}
                          {cl.velha && <button type="button" className="botao" onClick={() => escrever(cl, cl.texto)}>O meu está certo</button>}
                          <button type="button" className="botao" onClick={() => tirar(cl)}>Tirar</button>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
          <li>
            {extras.length < MAX_EXTRAS && <button type="button" className="botao grande" onClick={nova}>+ Escrever uma parte nova</button>}
            <p className="dica">Tirar uma parte não tira os direitos que a lei já dá ao cliente, como a garantia de 90 dias.</p>
          </li>
        </ul>
        {erro && <p className="erro">{erro}</p>}
        <div className="folha-rodape">
          <button type="button" className="botao grande" onClick={cancelar} disabled={salvando}>Cancelar</button>
          <button type="button" className="botao principal grande" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar contrato'}</button>
        </div>
      </div>
    </div>
  , document.body)
}

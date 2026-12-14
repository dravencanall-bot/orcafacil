import { useState } from 'react'
import { listarDocs, lerPerfil, salvarDoc, linkPublico, comStatus } from '../lib/dados.js'
import { dinheiro, linkWhatsApp, lerNumero, hojeISO, somarDias } from '../lib/formato.js'
import { paraCobrar, mensagemCobranca, mensagemLembrete, TONS, tomSugerido, saldo, pixDaCobranca } from '../lib/cobranca.js'
import { usePro } from '../lib/pro.js'
import { avisar, tempoAtras } from '../lib/avisos.js'
import { useAberturas } from '../lib/aberturas.js'
import { soltarConfete } from '../components/Confete.jsx'
import Cadeado from '../components/Cadeado.jsx'
import CampoDinheiro from '../components/CampoDinheiro.jsx'
import LembreteParte from '../components/LembreteParte.jsx'
import CobrancaAvulsa from '../components/CobrancaAvulsa.jsx'
import ListaAvulsas from '../components/ListaAvulsas.jsx'
import { lerCobrancas } from '../lib/cobrancasAvulsas.js'

const dias = (n) => (n <= 0 ? 'hoje' : n === 1 ? 'há 1 dia' : `há ${n} dias`)
const vezes = (n) => (n === 1 ? '1 vez' : `${n} vezes`)

function Linha({ item, perfil, modo, pro, aoMudar, visto }) {
  const d = item.doc
  const [tom, setTom] = useState(() => tomSugerido(d))
  const [parte, setParte] = useState(null) // valor digitado em "Recebi uma parte"
  const [mandouPix, setMandouPix] = useState(false)
  const [verParte, setVerParte] = useState(false)
  const link = linkPublico(d, perfil)
  const texto = modo === 'cobrar' ? mensagemCobranca(d, perfil, link, tom) : mensagemLembrete(d, perfil, link)
  const { total, recebido, falta } = saldo(d)
  const codigoPix = modo === 'cobrar' ? pixDaCobranca(d, perfil) : null
  const sugerido = tomSugerido(d)

  const salvar = async (novo, msgErro = true) => {
    try { await salvarDoc(novo) } catch (e) { if (msgErro) avisar(e.message, { tipo: 'erro' }) }
    aoMudar()
  }

  const enviar = async () => {
    if (!pro) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(d.cliente?.telefone, texto), '_blank')
    await salvar({ ...d, cobradoEm: new Date().toISOString(), cobrancas: (d.cobrancas || 0) + 1 }, false)
  }
  // O código vai sozinho numa mensagem: assim o cliente segura o dedo, copia e cola no banco.
  const enviarPix = () => {
    if (!pro) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(d.cliente?.telefone, codigoPix), '_blank')
    setMandouPix(true)
  }
  const pago = async () => {
    await salvar(comStatus(d, 'pago'))
    soltarConfete()
    avisar(`💸 ${dinheiro(falta)} no bolso!`)
  }
  const registrarParte = async () => {
    const v = lerNumero(parte)
    if (v <= 0) return avisar('Digite quanto o cliente pagou.', { tipo: 'erro' })
    const novoRecebido = recebido + v
    setParte(null)
    if (novoRecebido >= total - 0.005) return pago()
    await salvar({ ...d, recebido: Math.round(novoRecebido * 100) / 100 })
    avisar(`Anotado! Falta ${dinheiro(total - novoRecebido)}.`)
  }
  const mudarData = (venceEm) => salvar({ ...d, venceEm: venceEm || undefined })

  return (
    <li className={`cobranca surgir ${item.venc?.classe || ''}`}>
      <div className="cobranca-topo">
        <div>
          <strong>{d.cliente?.nome || 'Sem nome'}</strong>
          <div className="sub">
            Nº {String(d.numero).padStart(4, '0')} · {modo === 'cobrar' ? `aprovado ${dias(item.dias)}` : `enviado ${dias(item.dias)}`}
          </div>
          {modo === 'cobrar' && item.venc.atraso !== null && <span className={`selo-venc ${item.venc.classe}`}>{item.venc.texto}</span>}
          {d.cobradoEm && <div className="sub">Lembrado {vezes(d.cobrancas || 1)} · último {tempoAtras(d.cobradoEm)}</div>}
          {visto && <div className="visto"><span className="olhinho">👀</span> abriu {visto.vezes}x · {tempoAtras(visto.ultima)}</div>}
        </div>
        <div className="cobranca-valores">
          <strong className="cobranca-valor">{dinheiro(modo === 'cobrar' ? falta : total)}</strong>
          {modo === 'cobrar' && recebido > 0 && <small>de {dinheiro(total)}</small>}
        </div>
      </div>

      {modo === 'cobrar' && (
        <label className="venc-campo">
          <span>Combinou pagar até</span>
          <input type="date" value={d.venceEm || ''} onChange={(e) => mudarData(e.target.value)} />
          {!d.venceEm && (
            <span className="venc-atalhos">
              <button type="button" onClick={() => mudarData(hojeISO())}>Hoje</button>
              <button type="button" onClick={() => mudarData(somarDias(hojeISO(), 7))}>+7 dias</button>
              <button type="button" onClick={() => mudarData(somarDias(hojeISO(), 30))}>+30 dias</button>
            </span>
          )}
        </label>
      )}

      {modo === 'cobrar' && (
        <div className="alternar pequeno">
          {Object.entries(TONS).map(([k, v]) => <button key={k} className={tom === k ? 'ativo' : ''} onClick={() => setTom(k)}>{v}{k === sugerido && d.cobrancas ? ' ★' : ''}</button>)}
        </div>
      )}
      {modo === 'cobrar' && d.cobrancas > 0 && <p className="dica pequena">★ O app escolheu o tom pelo número de lembretes já mandados. Você pode trocar.</p>}
      <details className="previa-msg">
        <summary>Ver a mensagem</summary>
        <p>{texto}</p>
      </details>
      <div className="acoes-linha">
        <button className="botao whatsapp" onClick={enviar}>{modo === 'cobrar' ? 'Cobrar no WhatsApp' : 'Lembrar no WhatsApp'}</button>
        {modo === 'cobrar' && <button className="botao" onClick={pago}>Já pagou ✓</button>}
      </div>
      {modo === 'cobrar' && (
        <div className="acoes-linha secundarias">
          {codigoPix && <button className="botao-link-simples" onClick={enviarPix}>{mandouPix ? '✓ Código Pix enviado' : '📋 Mandar o Pix copia e cola'}</button>}
          {parte === null && <button className="botao-link-simples" onClick={() => setParte('')}>Recebi uma parte</button>}
          {!verParte && <button className="botao-link-simples" onClick={() => setVerParte(true)}>📅 Cobrar só uma parte (entrada/parcela)</button>}
        </div>
      )}
      {modo === 'cobrar' && verParte && <LembreteParte doc={d} perfil={perfil} link={link} pro={pro} aoSalvar={aoMudar} fechar={() => setVerParte(false)} />}
      {parte !== null && (
        <div className="parte-campo">
          <CampoDinheiro autoFocus placeholder="Quanto pagou? Ex.: 150" valor={parte} mudar={setParte} onKeyDown={(e) => e.key === 'Enter' && registrarParte()} />
          <button className="botao principal" onClick={registrarParte}>Anotar</button>
          <button className="botao" onClick={() => setParte(null)}>Cancelar</button>
        </div>
      )}
      {!d.cliente?.telefone && <p className="dica">Sem WhatsApp do cliente: o app vai pedir para você escolher o contato.</p>}
    </li>
  )
}

export default function Cobrar() {
  const pro = usePro()
  const perfil = lerPerfil()
  const [versao, setVersao] = useState(0)
  const [avulsa, setAvulsa] = useState(false)
  const { mapa } = useAberturas()
  const { cobrar, lembrar, totalCobrar, atrasados, vencemHoje } = paraCobrar(listarDocs())
  const atualizar = () => setVersao((v) => v + 1)
  const nada = !cobrar.length && !lembrar.length
  const cobrarHoje = cobrar.filter((c) => c.hoje)
  const jaLembrados = cobrar.filter((c) => !c.hoje)

  const linhas = (lista, modo) => (
    <ul className="lista">{lista.map((c) => <Linha key={c.doc.id} item={c} perfil={perfil} modo={modo} pro={pro} aoMudar={atualizar} visto={pro && mapa[c.doc.id]} />)}</ul>
  )

  const resumo = [
    atrasados > 0 && `${atrasados} atrasado(s)`,
    vencemHoje > 0 && `${vencemHoje} vence(m) hoje`,
    `${cobrar.length} aprovado(s) sem pagamento`,
    lembrar.length > 0 && `${lembrar.length} esperando resposta`,
  ].filter(Boolean).join(' · ')

  const conteudo = (
    <>
      {cobrarHoje.length > 0 && (
        <>
          <h2 className="titulo-secao">💰 Cobrar hoje</h2>
          {linhas(cobrarHoje, 'cobrar')}
        </>
      )}
      {jaLembrados.length > 0 && (
        <>
          <h2 className="titulo-secao">🕐 Esperando pagamento</h2>
          <p className="dica">Ainda não venceu ou você já lembrou faz pouco tempo. Quando for hora de cobrar de novo, sobe para “Cobrar hoje”.</p>
          {linhas(jaLembrados, 'cobrar')}
        </>
      )}
      {lembrar.length > 0 && (
        <>
          <h2 className="titulo-secao">⏰ Enviados sem resposta</h2>
          <p className="dica">Cliente que recebe um lembrete educado fecha bem mais.</p>
          {linhas(lembrar, 'lembrar')}
        </>
      )}
    </>
  )

  return (
    <section className="pagina">
      <h1>Cobrar e lembrar</h1>
      {avulsa
        ? <CobrancaAvulsa perfil={perfil} pro={pro} fechar={() => setAvulsa(false)} aoSalvar={atualizar} />
        : <button className="botao grande botao-lembrete" onClick={() => setAvulsa(true)}>➕ Cobrança avulsa (sem orçamento no app)</button>}
      <ListaAvulsas perfil={perfil} pro={pro} versao={versao} aoMudar={atualizar} />
      {nada ? (
        lerCobrancas().length > 0 ? null :
        <div className="vazio-bonito">
          <div className="vazio-emoji">🎉</div>
          <strong>Ninguém para cobrar agora</strong>
          <p>Quando um orçamento for aprovado e ainda não estiver pago, ele aparece aqui com a mensagem de cobrança pronta, com o seu Pix.</p>
        </div>
      ) : (
        <>
          <div className="resumo-destaque laranja">
            <span>Para receber</span>
            <strong>{dinheiro(totalCobrar)}</strong>
            <em>{resumo}</em>
          </div>
          {!perfil.pixChave && <p className="aviso-plano alerta">Cadastre sua chave Pix em <a href="#/perfil">Meus dados</a> para ela ir junto na cobrança.</p>}
          {pro ? conteudo : (
            <Cadeado recurso="cobrar" texto="O app avisa no dia de cobrar e a mensagem vem pronta, educada e com o seu Pix. Você só toca em enviar.">{conteudo}</Cadeado>
          )}
          <p className="dica centro">Coloque a data que o cliente combinou de pagar. No dia, ele aparece em “Cobrar hoje” e o número no menu avisa você.</p>
        </>
      )}
    </section>
  )
}

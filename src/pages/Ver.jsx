import { useEffect, useState } from 'react'
import Documento from '../components/Documento.jsx'
import PixBox from '../components/PixBox.jsx'
import { pegarDoc, lerPerfil, salvarDoc, apagarDoc, linkPublico, comStatus } from '../lib/dados.js'
import { usePro } from '../lib/pro.js'
import { useAberturas, marcarVisto } from '../lib/aberturas.js'
import { useAprovacoes, marcarAprovacaoVista } from '../lib/aprovacoes.js'
import { avisar, tempoAtras } from '../lib/avisos.js'
import { mensagemCobranca, tomSugerido, saldo, situacaoVencimento } from '../lib/cobranca.js'
import { nuvemAtiva } from '../lib/supabase.js'
import { soltarConfete } from '../components/Confete.jsx'
import { dinheiro, totais, linkWhatsApp, dataBR } from '../lib/formato.js'
import { ir } from '../lib/navegar.js'
import { tipoFinal } from '../lib/pix.js'
import { useConta } from '../lib/conta.js'
import { ganharTesteNoEnvio, podeGanharTeste, DIAS_TESTE } from '../lib/teste.js'
import Contrato from '../components/Contrato.jsx'
import LembreteParte from '../components/LembreteParte.jsx'
import { contratoLigado, meuAceite } from '../lib/contrato.js'
import { parcelaDe } from '../lib/parcela.js'
import { pagarAgora } from '../lib/entrada.js'

export default function Ver({ id }) {
  const [doc, setDoc] = useState(() => pegarDoc(id))
  const [aviso, setAviso] = useState('')
  const [verLembrete, setVerLembrete] = useState(false)
  const perfil = lerPerfil()
  const { conta } = useConta()
  const pro = usePro()
  const { mapa, bloqueado, pronto } = useAberturas()
  const visto = mapa[id]
  useEffect(() => { if (visto) marcarVisto(id) }, [id, visto])
  const { versao, mapa: aprovadas } = useAprovacoes()
  useEffect(() => { if (versao) setDoc(pegarDoc(id)) }, [id, versao])
  useEffect(() => { if (aprovadas[id]) marcarAprovacaoVista(id) }, [id, aprovadas])
  // Contrato aceito: busca nome, CPF e a cópia do orçamento do jeito que o cliente aceitou.
  const [aceite, setAceite] = useState(null)
  const comContrato = contratoLigado(doc)
  const aprovadoEm = doc?.aprovadoCliente?.em
  useEffect(() => { if (comContrato && aprovadoEm) meuAceite(id).then(setAceite) }, [id, comContrato, aprovadoEm])

  if (!doc) return <p className="vazio">Documento não encontrado. <a href="#/">Voltar</a></p>

  const recibo = doc.tipo === 'recibo'
  const { total } = totais(doc)
  const { recebido, falta } = saldo(doc)
  const venc = situacaoVencimento(doc)
  const link = linkPublico(doc, perfil)
  const nomeTipo = recibo ? 'recibo' : 'orçamento'
  const primeiroNome = (doc.cliente?.nome || '').split(' ')[0]

  const parcela = parcelaDe(doc)
  const texto = parcela
    ? `Olá${primeiroNome ? ', ' + primeiroNome : ''}! Segue o recibo ${parcela.rotulo ? `(${parcela.rotulo.toLowerCase()}) ` : ''}de ${dinheiro(parcela.agora)}, do serviço de ${dinheiro(total)}.${parcela.falta > 0 ? ` Falta pagar: ${dinheiro(parcela.falta)}.` : ' Serviço quitado!'}\n${link}\n\nObrigado pela confiança! — ${perfil.nome}`
    : recibo
    ? `Olá${primeiroNome ? ', ' + primeiroNome : ''}! Segue o recibo do serviço (${dinheiro(total)}):\n${link}\n\nObrigado pela confiança! — ${perfil.nome}`
    : `Olá${primeiroNome ? ', ' + primeiroNome : ''}! Segue o orçamento nº ${String(doc.numero).padStart(4, '0')} no valor de ${dinheiro(total)}.\n\nVeja os detalhes e aprove por aqui:\n${link}\n\nQualquer dúvida é só chamar. — ${perfil.nome}`

  const mudarStatus = (status) => {
    const novo = comStatus(doc, status)
    setDoc(novo)
    salvarDoc(novo).then(() => { if (!recibo && status !== 'rascunho') ganharTesteNoEnvio() }).catch((e) => setAviso(e.message))
    if (status === 'pago') { soltarConfete(); avisar(`💸 ${dinheiro(falta)} no bolso!`) }
    if (status === 'aprovado') avisar('Fechou! 🤝 Agora é só receber.')
  }

  const enviar = () => {
    // Abre o WhatsApp primeiro (o navegador bloqueia se abrir depois de esperar o servidor).
    window.open(linkWhatsApp(doc.cliente?.telefone, texto), '_blank')
    if (!recibo && (doc.status || 'rascunho') === 'rascunho') mudarStatus('enviado')
  }
  const presente = !recibo && (doc.status || 'rascunho') === 'rascunho' && podeGanharTeste(conta)

  const cobrar = () => {
    if (!pro) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(doc.cliente?.telefone, mensagemCobranca(doc, perfil, link, tomSugerido(doc))), '_blank')
    const novo = { ...doc, cobradoEm: new Date().toISOString(), cobrancas: (doc.cobrancas || 0) + 1 }
    setDoc(novo)
    salvarDoc(novo).catch(() => {})
  }

  const copiarLink = async () => {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado!') } catch { setAviso(link) }
    // Copiou o link pra mandar: conta como enviado.
    if (!recibo && (doc.status || 'rascunho') === 'rascunho') mudarStatus('enviado')
  }

  const apagar = () => {
    if (!confirm(`Apagar este ${nomeTipo}? Não dá para desfazer.`)) return
    apagarDoc(doc.id).then(() => ir('/')).catch((e) => setAviso(e.message))
  }

  return (
    <section className="pagina">
      <div className="acoes nao-imprimir">
        {presente && (
          <div className="faixa-presente surgir">
            <span aria-hidden="true">🎁</span>
            <span><strong>Mande pro cliente e ganhe {DIAS_TESTE} dias de Pro grátis.</strong> Sem cartão, sem cobrança. Pra testar, pode mandar pro seu próprio WhatsApp.</span>
          </div>
        )}
        {!recibo && doc.aprovadoCliente?.em && (
          <div className="faixa-visto aprovado">
            <span className="olhinho">✅</span>
            <span><strong>{doc.aprovadoCliente.nome || 'O cliente'} aprovou pelo link</strong> · {dataBR(doc.aprovadoCliente.em.slice(0, 10))} ({tempoAtras(doc.aprovadoCliente.em)})</span>
          </div>
        )}
        {!recibo && nuvemAtiva && pronto && (doc.status || 'rascunho') !== 'rascunho' && (
          pro ? (
            <div className={`faixa-visto ${visto ? 'sim' : ''}`}>
              <span className="olhinho">👀</span>
              {visto ? <span><strong>O cliente abriu {visto.vezes === 1 ? '1 vez' : `${visto.vezes} vezes`}</strong> · última {tempoAtras(visto.ultima)}</span>
                : <span>O cliente ainda não abriu o link.</span>}
            </div>
          ) : bloqueado && (
            <a href="#/plano" className="faixa-visto travada"><span className="olhinho">🔒</span><span>Quer saber se o cliente já abriu? <strong>Seja Pro</strong></span></a>
          )
        )}
        {!recibo && doc.status === 'aprovado' && (
          <a href="#/cobrar" className="faixa-saldo">
            {recebido > 0 ? <>Recebido {dinheiro(recebido)} · <strong>falta {dinheiro(falta)}</strong></> : <>Falta receber <strong>{dinheiro(falta)}</strong></>}
            {venc.atraso !== null ? <> · <span className={`selo-venc ${venc.classe}`}>{venc.texto}</span></> : ' · combine a data de pagamento →'}
          </a>
        )}
        {!recibo && doc.status === 'aprovado' ? (
          <button className="botao dourado grande" onClick={cobrar}>💰 Cobrar no WhatsApp {!pro && '🔒'}</button>
        ) : (
          <button className="botao whatsapp grande" onClick={enviar}>Enviar no WhatsApp</button>
        )}
        {!recibo && doc.status !== 'pago' && !verLembrete && (
          <button className="botao grande botao-lembrete" onClick={() => setVerLembrete(true)}>📅 Lembrete de pagamento (entrada ou parcela)</button>
        )}
        <div className="acoes-linha">
          <button className="botao" onClick={copiarLink}>Copiar link</button>
          <button className="botao" onClick={() => window.print()}>Baixar PDF</button>
          <a className="botao" href={`#/editar/${doc.id}`}>Editar</a>
          <a className="botao" href={`#/copiar/${doc.id}`}>Duplicar</a>
        </div>
        {!recibo && (
          <div className="acoes-linha">
            {doc.status !== 'aprovado' && doc.status !== 'pago' && <button className="botao" onClick={() => mudarStatus('aprovado')}>🤝 Marcar aprovado</button>}
            {doc.status !== 'pago' && <button className="botao" onClick={() => mudarStatus('pago')}>💸 Marcar pago</button>}
            {doc.status === 'aprovado' && <button className="botao" onClick={enviar}>Reenviar link</button>}
            <a className="botao" href={`#/recibo-de/${doc.id}`}>🧾 Recibo (total ou parcela)</a>
          </div>
        )}
        {!recibo && doc.status !== 'pago' && verLembrete && (
          <LembreteParte doc={doc} perfil={perfil} link={link} pro={pro} aoSalvar={setDoc} fechar={() => setVerLembrete(false)} />
        )}
        {aviso && <p className="aviso">{aviso}</p>}
        {perfil.pixChave && !recibo && !tipoFinal(perfil.pixChave, perfil.pixEscolha) && <p className="erro">Sua chave Pix precisa ser conferida. Abra <a href="#/perfil">Meus dados</a> e salve de novo.</p>}
        {!perfil.pixChave && !recibo && <p className="dica">Dica: cadastre sua chave Pix em <a href="#/perfil">Meus dados</a> para o cliente pagar pelo link com QR Code.</p>}
      </div>

      <Documento doc={doc} perfil={perfil} marca={!conta?.pro} pro={pro} />
      {comContrato && (pro || aceite) && (
        <>
          <p className="contrato-nota nao-imprimir">
            📝 <strong>Contrato junto.</strong> {aceite?.em ? 'O cliente aceitou pelo link. É esta a versão que vale:' : 'O cliente lê e aceita pelo link, ao aprovar o orçamento.'}
          </p>
          {aceite?.contrato?.doc
            ? <Contrato doc={{ ...aceite.contrato.doc, numero: aceite.contrato.doc.numero ?? doc.numero }} perfil={{ ...perfil, ...aceite.contrato.perfil }} aceite={aceite} />
            : <Contrato doc={doc} perfil={perfil} aceite={aceite} />}
        </>
      )}
      {!recibo && (() => {
        const agora = pagarAgora(doc, recebido, falta)
        if (agora.entrada) return <PixBox perfil={perfil} valor={agora.valor} identificador={`ORC${doc.numero}`} titulo="Pagar a entrada com Pix" depois={agora.plano.resto > 0 ? `Depois: ${agora.plano.vezes}x de ${dinheiro(agora.plano.parcela)}` : ''} />
        return <PixBox perfil={perfil} valor={doc.status === 'aprovado' ? falta : total} identificador={`ORC${doc.numero}`} />
      })()}

      <button className="botao-perigo nao-imprimir" onClick={apagar}>Apagar {nomeTipo}</button>
    </section>
  )
}

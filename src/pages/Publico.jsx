import Documento from '../components/Documento.jsx'
import PixBox from '../components/PixBox.jsx'
import Icone from '../components/Icone.jsx'
import { useEffect, useState } from 'react'
import { decodificar, buscarPublico } from '../lib/dados.js'
import { dinheiro, totais, linkWhatsApp, hojeISO, somarDias, dataBR } from '../lib/formato.js'
import { EXEMPLO } from '../lib/modelos.js'
import { perfilVazio } from '../lib/dados.js'
import { registrarAbertura } from '../lib/aberturas.js'
import { nuvemAtiva } from '../lib/supabase.js'
import { saldo } from '../lib/cobranca.js'
import { pagarAgora } from '../lib/entrada.js'
import { aprovarNoServidor, aprovacaoPublica } from '../lib/aprovacoes.js'
import { aceitaCartao, linkSeguro } from '../lib/pagamento.js'
import { linkConvite } from '../lib/indicacao.js'
import Contrato from '../components/Contrato.jsx'
import { contratoLigado, aceitarContrato, aceitePublico, conferirDocumento, formatarDocumento } from '../lib/contrato.js'

// Botão que abre o link de pagamento com cartão do próprio profissional (Mercado Pago, InfinitePay...).
function PagarCartao({ perfil, valor }) {
  const u = aceitaCartao(perfil) && linkSeguro(perfil.linkPagamento)
  if (!u) return null
  return (
    <section className="cartao pagar-cartao nao-imprimir">
      <h3>Prefere cartão?</h3>
      <a className="botao principal grande" href={u.href} target="_blank" rel="noopener noreferrer">💳 Pagar com cartão</a>
      <p className="dica">Você vai para a página de pagamento de {perfil.nome || 'o profissional'} ({u.hostname.replace(/^www\./, '')}). Confira se o valor é {dinheiro(valor)} antes de pagar.</p>
    </section>
  )
}

// Botão "Aprovar orçamento" do cliente.
// Com link curto (conta no servidor): grava a aprovação e o profissional recebe o aviso no app.
// Com link comprido (modo antigo) ou se o servidor falhar: abre o WhatsApp com a mensagem pronta.
// Com contrato: pede também o CPF (opcional) e o "Li e aceito o contrato".
function Aprovar({ id, doc, linkZap, nomeProfissional, contrato, aoAceitar, lerContrato }) {
  const [fase, setFase] = useState(id ? 'carregando' : 'botao') // carregando | botao | confirmar | enviando | aprovado
  const [quando, setQuando] = useState(null)
  const [nome, setNome] = useState(doc.cliente?.nome || '')
  const [cpf, setCpf] = useState('')
  const [leu, setLeu] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!id) return
    if (contrato) aceitePublico(id).then((a) => { if (a?.em) { setQuando(a.em); setFase('aprovado'); aoAceitar(a) } else setFase('botao') })
    else aprovacaoPublica(id).then((em) => { if (em) { setQuando(em); setFase('aprovado') } else setFase('botao') })
  }, [id, contrato])

  const confirmar = async () => {
    setErro('')
    if (contrato) {
      if (!nome.trim()) { setErro('Escreva seu nome.'); return }
      if (!conferirDocumento(cpf)) { setErro('Esse CPF não está certo. Confira os números ou deixe em branco.'); return }
      if (!leu) { setErro('Marque "Li e aceito o contrato" para continuar.'); return }
    }
    setFase('enviando')
    const em = contrato ? await aceitarContrato(id, nome.trim(), cpf) : await aprovarNoServidor(id, nome.trim())
    if (em) {
      setQuando(em); setFase('aprovado')
      if (contrato) aceitePublico(id).then((a) => aoAceitar(a?.em ? a : { em, nome: nome.trim() }))
      return
    }
    if (linkZap) { window.open(linkZap, '_blank'); setFase('botao') } else { setErro('Não foi possível aprovar agora. Confira a internet e tente de novo.'); setFase('confirmar') }
  }

  if (fase === 'carregando') return null
  if (fase === 'aprovado') {
    return (
      <div className="cartao aprovado-ok surgir">
        <div className="aprovado-selo">✅</div>
        <strong>{contrato ? 'Orçamento fechado e contrato aceito!' : 'Orçamento fechado!'}</strong>
        <p>{nomeProfissional || 'O profissional'} já recebeu o aviso{quando ? ` (${new Date(quando).toLocaleDateString('pt-BR')})` : ''}. Agora é só combinar o dia do serviço.</p>
        {linkZap && <a className="botao whatsapp grande" href={linkZap} target="_blank" rel="noreferrer">Combinar no WhatsApp</a>}
      </div>
    )
  }
  if (!id) {
    return linkZap ? <a className="botao whatsapp grande" href={linkZap} target="_blank" rel="noreferrer">Fechar orçamento</a> : null
  }
  if (fase === 'botao') return <button className="botao whatsapp grande" onClick={() => setFase('confirmar')}>{contrato ? 'Fechar orçamento e aceitar o contrato' : 'Fechar orçamento'}</button>
  return (
    <div className="cartao confirmar-aprovacao surgir">
      <strong>{contrato ? 'Fechar o orçamento e aceitar o contrato?' : 'Fechar este orçamento?'}</strong>
      <label>Seu nome completo
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Como o profissional te conhece" maxLength={80} autoComplete="name" />
      </label>
      {contrato && (
        <>
          <label>Seu CPF <small>(opcional, deixa o contrato mais seguro pros dois)</small>
            <input value={cpf} onChange={(e) => setCpf(formatarDocumento(e.target.value))} placeholder="000.000.000-00" inputMode="numeric" maxLength={18} />
          </label>
          <label className="interruptor aceite-contrato">
            <input type="checkbox" checked={leu} onChange={(e) => setLeu(e.target.checked)} />
            <span>Li e aceito o <button type="button" className="botao-link-simples" onClick={lerContrato}>contrato de prestação de serviço</button></span>
          </label>
        </>
      )}
      {erro && <p className="erro">{erro}</p>}
      <button className="botao whatsapp grande" onClick={confirmar} disabled={fase === 'enviando'}>{fase === 'enviando' ? 'Fechando...' : contrato ? 'Sim, fecho e aceito o contrato' : 'Sim, quero fechar'}</button>
      <button className="botao-link-simples" onClick={() => setFase('botao')} disabled={fase === 'enviando'}>Voltar</button>
    </div>
  )
}

// Cartão do contrato na página do cliente: fechado (com botão "Ler o contrato") ou aberto.
function CartaoContrato({ doc, perfil, aceite, aberto, abrir }) {
  if (!aberto) {
    return (
      <button type="button" className="cartao cartao-contrato nao-imprimir" onClick={abrir}>
        <span className="cartao-contrato-icone" aria-hidden="true">📝</span>
        <span><strong>{aceite ? 'Contrato aceito' : 'Este orçamento vem com contrato'}</strong><small>Prazo, garantia, pagamento e o que acontece se alguém desistir. Toque para ler.</small></span>
      </button>
    )
  }
  return <div id="contrato"><Contrato doc={doc} perfil={perfil} aceite={aceite} esconderCpf /></div>
}

const dadosExemplo = () => ({ doc: { ...EXEMPLO.doc, data: hojeISO() }, perfil: { ...perfilVazio, ...EXEMPLO.perfil }, pro: true })

// Página que o CLIENTE abre pelo link do WhatsApp.
// Com "exemplo", mostra um orçamento de demonstração (para quem ainda não usa o app).
export default function Publico({ codigo, id, exemplo }) {
  // Link comprido (#/v/...) traz todos os dados dentro do próprio link, então qualquer pessoa conseguiria
  // montar um falso (com outra chave Pix) usando o endereço do app. Com contas ligadas, só vale o link curto.
  const [dados, setDados] = useState(() => (exemplo ? dadosExemplo() : id ? undefined : nuvemAtiva ? null : decodificar(codigo || '')))
  const [verContrato, setVerContrato] = useState(false)
  const [aceite, setAceite] = useState(null)
  const lerContrato = () => { setVerContrato(true); setTimeout(() => document.getElementById('contrato')?.scrollIntoView({ behavior: 'smooth' }), 50) }
  useEffect(() => { if (id) buscarPublico(id).then((d) => { setDados(d); if (d) registrarAbertura(id) }) }, [id])
  useEffect(() => {
    if (!dados?.doc) return
    const tipo = dados.doc.tipo === 'recibo' ? 'Recibo' : 'Orçamento'
    document.title = `${tipo} nº ${String(dados.doc.numero).padStart(4, '0')} · ${dados.perfil.nome || 'OrçaFechou'}`
  }, [dados])
  if (dados === undefined) return <div className="app"><main><p className="vazio">Abrindo o orçamento...</p></main></div>
  if (!dados) {
    return (
      <div className="app"><main>
        <p className="vazio">Link inválido ou incompleto. Peça para o profissional enviar de novo.</p>
      </main></div>
    )
  }
  const { doc, perfil, pro, vitrine, indicacao } = dados
  // Convite do plano grátis: leva o código de quem fez o orçamento (indique e ganhe).
  const convite = linkConvite(indicacao)
  const recibo = doc.tipo === 'recibo'
  const { total } = totais(doc)
  const num = String(doc.numero).padStart(4, '0')
  const { recebido, falta } = saldo(doc)
  // Com entrada combinada, o Pix cobra só a entrada (o resto o cliente paga depois).
  const agora = pagarAgora(doc, recebido, falta)
  const depois = agora.entrada && agora.plano.resto > 0 ? `Depois: ${agora.plano.vezes}x de ${dinheiro(agora.plano.parcela)}` : ''

  const aprovar = linkWhatsApp(perfil.telefone, `Olá, ${perfil.nome}! Quero fechar o orçamento nº ${num} no valor de ${dinheiro(total)}. Quando podemos agendar?`)
  const duvida = linkWhatsApp(perfil.telefone, `Olá, ${perfil.nome}! Tenho uma dúvida sobre o orçamento nº ${num}.`)
  const vence = !recibo && doc.validadeDias && doc.data ? somarDias(doc.data, doc.validadeDias) : null
  const vencido = vence && vence < hojeISO()
  // Contrato junto: recurso do Pro, só com link curto (o aceite fica guardado no servidor).
  const comContrato = Boolean(pro && id && contratoLigado(doc))

  if (exemplo) {
    return (
      <div className="app publico">
        <main>
          <div className="faixa-exemplo nao-imprimir"><strong>Exemplo.</strong> É assim que o seu cliente recebe o orçamento no WhatsApp: com sua logo, sua cor, botão de aprovar e Pix.</div>
          <Documento doc={doc} perfil={perfil} marca={false} pro />
          <div className="acoes nao-imprimir">
            <button className="botao whatsapp grande" onClick={() => alert('No orçamento de verdade, o cliente toca aqui, confirma e você recebe o aviso na hora no app: "Fulano aprovou o orçamento!"')}>Fechar orçamento</button>
          </div>
          <section className="cartao pix pix-exemplo nao-imprimir">
            <h3>Pagar com Pix · {dinheiro(total)}</h3>
            <p>Aqui aparece o QR Code Pix com o valor já preenchido. O dinheiro cai direto na conta do profissional.</p>
          </section>
          <a className="botao principal grande nao-imprimir" style={{ marginTop: 16 }} href="/">Quero fazer os meus orçamentos assim</a>
        </main>
      </div>
    )
  }

  return (
    <div className="app publico">
      <main>
        {vencido && <p className="validade-vencida nao-imprimir">Este orçamento venceu em {dataBR(vence)}. Os valores podem ter mudado: confirme com {perfil.nome || 'o profissional'} antes de pagar.</p>}
        <Documento doc={doc} perfil={perfil} marca={!pro} pro={pro} convite={convite} />
        {!recibo && (perfil.telefone || id) && (
          <div className="acoes nao-imprimir">
            <Aprovar id={id} doc={doc} linkZap={perfil.telefone ? aprovar : null} nomeProfissional={perfil.nome} contrato={comContrato} aoAceitar={setAceite} lerContrato={lerContrato} />
            <div className="acoes-linha">
              {perfil.telefone && <a className="botao" href={duvida} target="_blank" rel="noreferrer">Tirar dúvida</a>}
              <button className="botao" onClick={() => window.print()}>Baixar PDF</button>
            </div>
          </div>
        )}
        {recibo && <div className="acoes nao-imprimir"><button className="botao" onClick={() => window.print()}>Baixar PDF</button></div>}
        {comContrato && <CartaoContrato doc={doc} perfil={perfil} aceite={aceite} aberto={verContrato} abrir={lerContrato} />}
        {!recibo && recebido > 0 && <p className="faixa-saldo nao-imprimir">Já pago: {dinheiro(recebido)} · <strong>Falta pagar: {dinheiro(falta)}</strong></p>}
        {!recibo && falta > 0 && <PixBox perfil={perfil} valor={agora.valor} identificador={`ORC${doc.numero}`} titulo={agora.entrada ? 'Pagar a entrada com Pix' : undefined} depois={depois} />}
        {!recibo && falta > 0 && <PagarCartao perfil={perfil} valor={agora.valor} />}
        {pro && vitrine && (
          <a className="cartao-vitrine nao-imprimir" href={`/${vitrine}`} target="_blank" rel="noreferrer" style={{ '--cor': perfil.cor || '#0f766e' }}>
            <span className="cartao-vitrine-icone"><Icone nome="loja" tamanho={24} /></span>
            <span><strong>Conheça os trabalhos de {perfil.nome || 'quem fez este orçamento'}</strong><small>Fotos de antes e depois e todos os serviços</small></span>
            <Icone nome="avancar" />
          </a>
        )}
        {!pro && (
          <a className="propaganda nao-imprimir" href={convite}>
            Você também é profissional? <strong>Faça orçamentos assim de graça →</strong>
            {indicacao && <small>Criando a conta por aqui, você ganha 7 dias de Pro.</small>}
          </a>
        )}
      </main>
    </div>
  )
}

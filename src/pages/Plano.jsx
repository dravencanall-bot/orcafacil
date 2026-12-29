import { useEffect, useRef, useState } from 'react'
import { supabase, PLANOS, LANCAMENTO } from '../lib/supabase.js'
import { useConta, atualizarConta, diasRestantes } from '../lib/conta.js'
import { dataBR } from '../lib/formato.js'
import PagamentoManual from '../components/PagamentoManual.jsx'
import { RECURSOS_PRO_ATIVOS, economiaAnual } from '../lib/pro.js'
import { dinheiro } from '../lib/formato.js'
import { listarDocs } from '../lib/dados.js'
import { paraCobrar, esquecidos } from '../lib/cobranca.js'
import { FOTOS_GRATIS } from '../lib/vitrine.js'

// Benefícios agrupados pelo resultado que trazem (não pela função).
const GRUPOS = [
  { titulo: '🤝 Feche mais orçamentos', ids: ['ilimitado', 'esquecidos', 'visto', 'catalogo'] },
  { titulo: '⭐ Pareça uma empresa de verdade', ids: ['vitrine', 'marca'] },
  { titulo: '💸 Receba sem correr atrás', ids: ['cobrar', 'resumo'] },
]
const LINKS = { esquecidos: '', cobrar: 'cobrar', visto: '', catalogo: 'catalogo', marca: 'perfil', resumo: 'resumo', vitrine: 'vitrine' }

// '1' = cobrança automática pelo Mercado Pago (precisa do MP_ACCESS_TOKEN no servidor).
// Qualquer outro valor = pagamento manual no Pix do dono do app, liberado no painel.
const AUTOMATICO = import.meta.env.VITE_PAGAMENTO_AUTOMATICO === '1'

async function chamar(caminho, opcoes = {}) {
  const { data } = await supabase.auth.getSession()
  const r = await fetch(caminho, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
  })
  const corpo = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(corpo.erro || 'Algo deu errado. Tente de novo.')
  return corpo
}

export default function Plano({ escolher }) {
  const { conta } = useConta()
  const [cobranca, setCobranca] = useState(null)
  const [erro, setErro] = useState('')
  const [gerando, setGerando] = useState('')
  const [pago, setPago] = useState(false)
  const [copiado, setCopiado] = useState(false)
  // #/plano/anual ou #/plano/mensal (vindo do aviso de fim de teste) já abre o Pix do plano.
  const [manual, setManual] = useState(!AUTOMATICO && PLANOS[escolher] ? escolher : '')
  const [pedidoPendente, setPedidoPendente] = useState(false)
  const timer = useRef()

  useEffect(() => {
    if (!AUTOMATICO) supabase.from('pedidos').select('id').eq('status', 'pendente').then(({ data }) => setPedidoPendente(!!data?.length))
  }, [])

  useEffect(() => { atualizarConta() }, [])

  // Enquanto o QR Code está na tela, pergunta ao servidor se já caiu.
  useEffect(() => {
    if (!cobranca || pago) return
    const checar = async () => {
      try {
        const r = await chamar(`/api/verificar?id=${cobranca.id}`)
        if (r.liberado) { setPago(true); atualizarConta(); return }
        if (['cancelled', 'rejected', 'expired'].includes(r.status)) { setErro('Esse Pix expirou. Gere outro.'); setCobranca(null); return }
      } catch { /* tenta de novo */ }
      timer.current = setTimeout(checar, 4000)
    }
    timer.current = setTimeout(checar, 4000)
    return () => clearTimeout(timer.current)
  }, [cobranca, pago])

  const assinar = async (plano) => {
    if (!AUTOMATICO) return setManual(plano)
    setErro(''); setGerando(plano)
    try { setCobranca(await chamar('/api/checkout', { method: 'POST', body: JSON.stringify({ plano }) })) }
    catch (e) { setErro(e.message) }
    setGerando('')
  }

  const copiar = async () => {
    try { await navigator.clipboard.writeText(cobranca.copiaecola) } catch {
      const t = document.createElement('textarea'); t.value = cobranca.copiaecola; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
    }
    setCopiado(true); setTimeout(() => setCopiado(false), 2500)
  }

  if (manual) return <PagamentoManual plano={manual} voltar={() => setManual('')} />

  if (pago) {
    return (
      <section className="plano-sucesso">
        <div className="emoji-grande">🎉</div>
        <h1>Pronto, você é Pro!</h1>
        <p>Orçamentos ilimitados liberados{conta?.pro_ate ? ` até ${dataBR(conta.pro_ate)}` : ''}. Obrigado por apoiar o OrçaFechou!</p>
        <a className="botao principal grande" href="#/novo">Fazer um orçamento</a>
      </section>
    )
  }

  if (cobranca) {
    return (
      <section className="cartao pix">
        <h1>Pague com Pix</h1>
        <p><strong>R$ {cobranca.valor.toFixed(2).replace('.', ',')}</strong> · OrçaFechou Pro</p>
        {cobranca.qrBase64 && <img src={`data:image/png;base64,${cobranca.qrBase64}`} alt="QR Code Pix" width="220" height="220" />}
        <button className="botao principal grande" onClick={copiar}>{copiado ? 'Copiado! Cole no app do banco' : 'Copiar código Pix'}</button>
        <p className="dica">Abra o app do seu banco → Pix → Pix copia e cola. Assim que pagar, esta tela muda sozinha.</p>
        <p className="aguardando"><span className="bolinha" /> Aguardando o pagamento...</p>
        <button className="botao-link-simples" onClick={() => setCobranca(null)}>Voltar</button>
      </section>
    )
  }

  const dias = diasRestantes(conta)
  const eco = economiaAnual(PLANOS)
  const irParaPlanos = () => document.getElementById('escolher-plano')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const recurso = (id) => RECURSOS_PRO_ATIVOS.find((r) => r.id === id)

  return (
    <section className="pagina plano-pagina">
      {conta?.pro ? (
        <div className={`cartao status-plano pro ${dias <= 5 ? 'vencendo' : ''}`}>
          <span className="selo-pro">PRO</span>
          <strong>Seu Pro está ativo 👑</strong>
          <span>Válido até {dataBR(conta.pro_ate)} ({dias} {dias === 1 ? 'dia' : 'dias'})</span>
          {dias <= 5 && <span>Renove para não perder os recursos. Os dias que faltam são somados.</span>}
        </div>
      ) : (
        <div className="plano-hero">
          <span className="selo-pro">PRO</span>
          <h1>Feche mais serviços e receba sem correr atrás</h1>
          <p>No anual sai <strong>{dinheiro(eco.porMes)} por mês</strong>, uns 33 centavos por dia. Um único serviço a mais no ano já paga tudo.</p>
          <button className="botao dourado grande" onClick={irParaPlanos}>Quero o Pro</button>
          {conta && (
            <div className="uso-gratis">
              <span>Seu plano grátis: {Math.min(conta.usados_mes, conta.limite)} de {conta.limite} orçamentos usados este mês</span>
              <div className="barra-uso"><div style={{ width: `${Math.min(100, (conta.usados_mes / conta.limite) * 100)}%` }} /></div>
            </div>
          )}
        </div>
      )}

      {!conta?.pro && <SeuMomento />}

      <h2 className="plano-titulo">{conta?.pro ? 'O que o seu Pro tem' : 'O que muda com o Pro'}</h2>
      {GRUPOS.map((g) => (
        <div key={g.titulo} className="grupo-pro">
          <h3>{g.titulo}</h3>
          <div className="recursos-pro">
            {g.ids.map((id, i) => {
              if (id === 'ilimitado') return (
                <div key={id} className="recurso-pro surgir"><span className="recurso-icone">♾️</span><div><strong>Orçamentos ilimitados</strong><p>{conta?.limite ? `Sem o limite de ${conta.limite} por mês.` : 'Sem limite por mês.'} Apareceu serviço, você orça na hora.</p></div></div>
              )
              const r = recurso(id)
              if (!r) return null
              return (
                <a key={id} href={`#/${LINKS[id] ?? ''}`} className="recurso-pro surgir" style={{ '--i': i + 1 }}>
                  <span className="recurso-icone">{r.icone}</span>
                  <div><strong>{r.titulo}</strong><p>{r.texto}</p></div>
                </a>
              )
            })}
          </div>
        </div>
      ))}

      <h2 className="plano-titulo">Grátis x Pro</h2>
      <table className="comparar">
        <thead><tr><th /><th>Grátis</th><th className="col-pro">Pro</th></tr></thead>
        <tbody>
          <tr><td>Orçamentos por mês</td><td>{conta?.limite || 'Com limite'}</td><td className="col-pro">Ilimitados</td></tr>
          <tr><td>Recibos, Pix no link e calculadora de lucro</td><td>✓</td><td className="col-pro">✓</td></tr>
          <tr><td>Valor fechado no mês (tela inicial)</td><td>✓</td><td className="col-pro">✓</td></tr>
          <tr><td>Lembrete de orçamento esquecido</td><td>1 por mês</td><td className="col-pro">Ilimitado</td></tr>
          <tr><td>Contrato junto, aceito pelo link</td><td>—</td><td className="col-pro">✓</td></tr>
          <tr><td>Cobrança pronta no WhatsApp</td><td>—</td><td className="col-pro">✓</td></tr>
          <tr><td>Aviso “cliente abriu”</td><td>—</td><td className="col-pro">✓</td></tr>
          <tr><td>Catálogo de serviços</td><td>3 itens</td><td className="col-pro">Ilimitado</td></tr>
          <tr><td>Vitrine da empresa</td><td>{FOTOS_GRATIS} trabalhos</td><td className="col-pro">20 trabalhos + logo</td></tr>
          <tr><td>Logo, cor livre e estilos</td><td>—</td><td className="col-pro">✓</td></tr>
          <tr><td>Resumo do mês</td><td>—</td><td className="col-pro">✓</td></tr>
          <tr><td>Marca “Feito com OrçaFechou”</td><td>Aparece</td><td className="col-pro">Sem marca</td></tr>
        </tbody>
      </table>

      {pedidoPendente && !conta?.pro && <p className="aviso-plano">Recebemos seu aviso de pagamento. Seu Pro será liberado assim que for conferido.</p>}
      <h2 className="plano-titulo" id="escolher-plano">{conta?.pro ? 'Renovar' : 'Escolha seu plano'}</h2>
      {LANCAMENTO.ativo && (
        <div className="cartao lancamento">
          <span className="garantia-icone" aria-hidden="true">🚀</span>
          <div>
            <strong>Preço de lançamento</strong>
            {conta?.ja_pagou
              ? <p>Você já é assinante, então mantém este preço quando renovar, mesmo depois que ele subir para quem chegar.</p>
              : <p>Só para os {LANCAMENTO.vagas} primeiros assinantes. Depois o Pro passa para {dinheiro(LANCAMENTO.depois.mensal)} por mês ou {dinheiro(LANCAMENTO.depois.anual)} por ano. Quem assina agora <strong>mantém este preço quando renovar</strong>.</p>}
          </div>
        </div>
      )}
      <div className="planos">
        {['anual', 'mensal'].map((id) => {
          const p = PLANOS[id]
          const anual = id === 'anual'
          return (
            <div key={id} className={`cartao plano ${anual ? 'destaque' : ''}`}>
              {anual && <span className="selo">Mais em conta · economize {dinheiro(eco.economia)}</span>}
              <h2>Pro {p.nome}</h2>
              {anual ? (
                <>
                  <p className="preco"><span className="preco-grande">{dinheiro(eco.porMes)}</span> por mês</p>
                  <p className="preco-detalhe">Pago uma vez: {dinheiro(p.valor)} por 12 meses. Dá {eco.meses} meses de graça perto do mensal ({dinheiro(eco.cheio)}).</p>
                </>
              ) : (
                <>
                  <p className="preco"><span className="preco-grande">{dinheiro(p.valor)}</span> por mês</p>
                  <p className="preco-detalhe">Paga um mês de cada vez. Bom para experimentar.</p>
                </>
              )}
              <button className={anual ? 'botao dourado grande' : 'botao principal grande'} onClick={() => assinar(id)} disabled={!!gerando}>
                {gerando === id ? 'Gerando Pix...' : conta?.pro ? 'Renovar com Pix' : 'Quero o Pro ' + p.nome.toLowerCase()}
              </button>
            </div>
          )
        })}
      </div>
      {erro && <p className="erro">{erro}</p>}

      <div className="cartao garantia">
        <span className="garantia-icone">🛡️</span>
        <div>
          <strong>7 dias para testar sem risco</strong>
          <p>Não gostou? Peça o dinheiro de volta em até 7 dias depois de pagar e devolvemos tudo pelo Pix. Sem letra miúda. <a href="#/contrato-pro">Ver o contrato do Pro</a></p>
        </div>
      </div>

      <h2 className="plano-titulo">Dúvidas</h2>
      <div className="duvidas">
        <details><summary>Como eu pago?</summary><p>Por Pix, direto no app. Você paga, toca em “Já paguei” e manda o comprovante. {AUTOMATICO ? 'O Pro libera sozinho assim que o Pix cai.' : 'Uma pessoa confere e libera, normalmente em poucas horas.'}</p></details>
        <details><summary>Tem contrato? Quem está por trás do app?</summary><p>Tem. Antes de pagar você lê e aceita o <a href="#/contrato-pro">Contrato de Assinatura do Pro</a>, com o nome do responsável, o prazo de liberação, o horário de suporte e a garantia de 7 dias. A data e a hora do aceite ficam guardadas na sua conta.</p></details>
        <details><summary>Vai cobrar sozinho todo mês?</summary><p>Não. Não tem débito automático nem fidelidade. Perto de vencer, o app te avisa e você decide se renova.</p></details>
        <details><summary>E se eu não renovar?</summary><p>Seus orçamentos, recibos e clientes continuam salvos. Você só volta para o plano grátis, {conta?.limite ? `com ${conta.limite} orçamentos por mês` : 'com limite de orçamentos por mês'}.</p></details>
        <details><summary>Já sou Pro e quero renovar antes. Perco dias?</summary><p>Não. Os dias que faltam são somados ao novo período.</p></details>
      </div>
    </section>
  )
}

// O que já aconteceu no app da pessoa e que o Pro resolveria. Só aparece se tiver algo de verdade.
function SeuMomento() {
  const docs = listarDocs()
  const { cobrar, totalCobrar } = paraCobrar(docs)
  const esperando = docs.filter((d) => d.tipo !== 'recibo' && d.status === 'enviado').length
  const esq = esquecidos(docs)
  const linhas = []
  if (totalCobrar > 0) linhas.push(<>Você tem <strong>{dinheiro(totalCobrar)}</strong> para receber de {cobrar.length} {cobrar.length === 1 ? 'cliente' : 'clientes'}. O Pro mostra quem cobrar hoje e já monta a mensagem com seu Pix.</>)
  if (esq.lista.length > 0) linhas.push(<>Você tem <strong>{dinheiro(esq.total)}</strong> em {esq.lista.length === 1 ? 'orçamento esquecido' : `${esq.lista.length} orçamentos esquecidos`} (sem resposta há 3+ dias). Com o Pro você lembra todos com um toque.</>)
  else if (esperando > 0) linhas.push(<>{esperando} {esperando === 1 ? 'orçamento está' : 'orçamentos estão'} esperando resposta. Com o Pro você sabe quando o cliente abriu e chama na hora certa.</>)
  if (!linhas.length) return null
  return (
    <div className="cartao seu-momento">
      <strong>No seu app agora</strong>
      <ul>{linhas.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </div>
  )
}

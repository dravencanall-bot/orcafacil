import { useEffect, useState } from 'react'
import { ErroLimite, listarDocs, pegarDoc, salvarDoc, comStatus, novoId, proximoNumero, servicosUsados, ultimoValor, ultimoDetalhe, lerPerfil, salvarPerfil } from '../lib/dados.js'
import { reduzirImagem } from '../lib/imagem.js'
import { dinheiro, hojeISO, totais, lerNumero, valorNoCampo } from '../lib/formato.js'
import { parcelaDe, RAPIDO_PARCELA } from '../lib/parcela.js'
import { planoDe, proximaParte } from '../lib/entrada.js'
import { saldo, CHAVE_RECIBO_RASCUNHO } from '../lib/cobranca.js'
import { ir } from '../lib/navegar.js'
import { atualizarConta } from '../lib/conta.js'
import BuscaModelos from '../components/BuscaModelos.jsx'
import { lerCatalogo } from '../lib/catalogo.js'
import FolhaCatalogo from '../components/FolhaCatalogo.jsx'
import FolhaVoz from '../components/FolhaVoz.jsx'
import FolhaFoto from '../components/FolhaFoto.jsx'
import FolhaCalculo from '../components/FolhaCalculo.jsx'
import { aplicarPreco, calcular, guardarCalc, lerCalc } from '../lib/calculo.js'
import { lerRascunho } from '../lib/conversa.js'
import { usePro, economiaAnual } from '../lib/pro.js'
import { PLANOS } from '../lib/supabase.js'
import Icone from '../components/Icone.jsx'
import CampoDinheiro from '../components/CampoDinheiro.jsx'
import CampoQtd from '../components/CampoQtd.jsx'
import CampoCep from '../components/CampoCep.jsx'
import CamposCliente from '../components/CamposCliente.jsx'
import Documento from '../components/Documento.jsx'
import Cadeado from '../components/Cadeado.jsx'
import Contrato from '../components/Contrato.jsx'
import EditarContrato, { AvisoContratoVelho } from '../components/EditarContrato.jsx'
import { CANCELAMENTOS, clausulasVelhas, contratoMudado } from '../lib/contrato.js'
import { montarEndereco } from '../lib/cep.js'
import { LISTA_ESTILOS, CORES, estiloFinal } from '../lib/estilos.js'
import { enviarNota, apagarNota } from '../lib/nota.js'
import { avisar } from '../lib/avisos.js'

const itemVazio = (tipo = 'servico') => ({ desc: '', qtd: '1', valor: '', tipo })
const ehMaterial = (i) => i.tipo === 'material'
const preenchido = (i) => i.desc.trim() || String(i.valor).trim()

// Garantia, prazo e condições do último orçamento viram o padrão do próximo.
function ultimoOrcamento() {
  return listarDocs().find((d) => d.tipo !== 'recibo')
}

function docNovo(tipo) {
  const ultimo = tipo === 'recibo' ? null : ultimoOrcamento()
  return {
    id: novoId(), tipo, numero: proximoNumero(), data: hojeISO(), criadoEm: new Date().toISOString(),
    validadeDias: ultimo?.validadeDias || 15, cliente: { nome: '', telefone: '', endereco: '' },
    itens: [itemVazio()], desconto: '',
    pagamento: tipo === 'recibo' ? 'Pix' : ultimo?.pagamento || '50% no início e 50% na entrega, via Pix',
    garantia: ultimo?.garantia || '', prazo: '', obs: '', status: 'rascunho',
    // O visual escolhido no último orçamento vira o padrão do próximo.
    ...(ultimo?.estilo ? { estilo: ultimo.estilo } : {}), ...(ultimo?.cor ? { cor: ultimo.cor } : {}),
    // Quem mandou contrato no último orçamento, manda de novo (dá pra desligar no passo "Condições").
    ...(ultimo?.contrato?.ligado ? { contrato: { ligado: true, cancelamento: ultimo.contrato.cancelamento } } : {}),
  }
}

// Recibo feito a partir de um orçamento: se já pagaram uma parte, sugere o recibo do que falta;
// se o combinado foi entrada/parcelas (ex.: "50% no início e 50% na entrega"), sugere o recibo da entrada.
function parcelaSugerida(o) {
  if (o.status === 'pago') return undefined
  const { total, recebido, falta } = saldo(o)
  const prox = proximaParte(o, recebido) // entrada/parcelas combinadas no orçamento
  if (prox) return { ligada: true, rotulo: prox.rotulo, antes: recebido > 0 ? valorNoCampo(recebido) : '', valor: valorNoCampo(prox.valor) }
  if (recebido > 0 && falta > 0) return { ligada: true, rotulo: 'Última parcela', antes: valorNoCampo(recebido), valor: valorNoCampo(falta) }
  if (/%|entrada|parcel|sinal/i.test(o.pagamento || '') && total > 0) return { ligada: true, rotulo: 'Entrada', antes: '', valor: valorNoCampo(total / 2) }
  return undefined
}

// Respostas prontas: um toque e o campo está preenchido.
const RAPIDO = {
  pagamento: ['50% no início e 50% na entrega, via Pix', 'À vista no Pix', 'Na entrega do serviço', 'Parcelado no cartão'],
  prazo: ['1 dia', '2 dias', '1 semana', 'A combinar'],
  garantia: ['30 dias', '90 dias', '6 meses', '1 ano'],
  validade: ['7', '15', '30'],
}

function Rapidos({ opcoes, valor, escolher, sufixo = '' }) {
  return (
    <div className="rapidos">
      {opcoes.map((o) => (
        <button type="button" key={o} className={`chip ${String(valor) === o ? 'ativo' : ''}`} onClick={() => escolher(o)}>{o}{sufixo}</button>
      ))}
    </div>
  )
}

// Recibo de parcela: "do valor todo" ou "de uma parte" (entrada, 1ª parcela...).
// Os serviços continuam com o valor TOTAL; aqui a pessoa diz quanto o cliente pagou agora.
function ParteParcela({ doc, set, total }) {
  const p = doc.parcela || {}
  const mudar = (campo, valor) => set('parcela', { ...p, [campo]: valor })
  const conta = parcelaDe({ ...doc, parcela: { ...p, ligada: true } })
  const antes = lerNumero(p.antes)
  const passou = p.ligada && lerNumero(p.valor) > Math.max(total - antes, 0) + 0.005
  return (
    <div className="parte-parcela">
      <span className="rotulo-campo">Esse recibo é de quanto?</span>
      <div className="parcela-escolha">
        <button type="button" className={`chip ${!p.ligada ? 'ativo' : ''}`} onClick={() => set('parcela', { ...p, ligada: false })}>Do valor todo</button>
        <button type="button" className={`chip ${p.ligada ? 'ativo' : ''}`}
          onClick={() => set('parcela', { rotulo: 'Entrada', antes: '', valor: total > 0 ? valorNoCampo(total / 2) : '', ...p, ligada: true })}>
          De uma parte (entrada ou parcela)
        </button>
      </div>
      {p.ligada && (
        <div className="parcela-caixa surgir">
          <span className="rotulo-campo">Que parte é essa?</span>
          <Rapidos opcoes={RAPIDO_PARCELA} valor={p.rotulo} escolher={(v) => mudar('rotulo', v)} />
          <label>Ou escreva do seu jeito<input value={p.rotulo || ''} onChange={(e) => mudar('rotulo', e.target.value)} placeholder="Ex.: 2ª de 3" maxLength={40} /></label>
          <label className="campo-grande">Quanto o cliente pagou agora (R$)
            <CampoDinheiro valor={p.valor} mudar={(v) => mudar('valor', v)} placeholder="0" />
          </label>
          {total > 0 && (
            <div className="rapidos">
              <button type="button" className="chip" onClick={() => mudar('valor', valorNoCampo(total / 2))}>Metade ({dinheiro(total / 2)})</button>
              {antes > 0 && antes < total && <button type="button" className="chip" onClick={() => mudar('valor', valorNoCampo(total - antes))}>Tudo que falta ({dinheiro(total - antes)})</button>}
            </div>
          )}
          <label>Já tinha pago antes (R$) <small className="opcional">(se pagou outra parte antes)</small>
            <CampoDinheiro valor={p.antes} mudar={(v) => mudar('antes', v)} placeholder="0" />
          </label>
          {passou
            ? <p className="erro">Esse valor passa do total do serviço ({dinheiro(total)}). Confira os números.</p>
            : (
              <div className="parcela-conta">
                <div><span>Valor total do serviço</span><strong>{dinheiro(conta.total)}</strong></div>
                {conta.antes > 0 && <div><span>Já pago antes</span><strong>{dinheiro(conta.antes)}</strong></div>}
                <div><span>Recebido agora</span><strong>{dinheiro(conta.agora)}</strong></div>
                <div className={conta.falta > 0 ? 'falta' : 'quitado'}><span>{conta.falta > 0 ? 'Falta pagar' : 'Serviço quitado'}</span><strong>{conta.falta > 0 ? dinheiro(conta.falta) : '✓'}</strong></div>
              </div>
            )}
        </div>
      )}
    </div>
  )
}

// Entrada + restante em parcelas: o Pix do link do cliente passa a cobrar só a entrada.
function ParteEntrada({ doc, set, total }) {
  const p = doc.plano || {}
  const ligado = Boolean(doc.plano)
  const mudar = (campo, v) => set('plano', { ...p, [campo]: v })
  const conta = planoDe({ ...doc, plano: { parcelas: '1', ...p } })
  const pct = (n) => valorNoCampo(Math.round(total * n) / 100)
  return (
    <div className="parte-entrada">
      <label className="interruptor">
        <input type="checkbox" checked={ligado} onChange={(e) => set('plano', e.target.checked ? { entrada: total > 0 ? pct(50) : '', parcelas: '1' } : undefined)} />
        <span><strong>Tem entrada?</strong> O Pix do link cobra só a entrada</span>
      </label>
      {ligado && (
        <div className="parcela-caixa surgir">
          <label className="campo-grande">Valor da entrada (R$)<CampoDinheiro valor={p.entrada} mudar={(v) => mudar('entrada', v)} placeholder="0" /></label>
          {total > 0 && (
            <div className="rapidos">
              {[30, 40, 50].map((n) => <button type="button" key={n} className={`chip ${valorNoCampo(p.entrada) === pct(n) ? 'ativo' : ''}`} onClick={() => mudar('entrada', pct(n))}>{n}%</button>)}
            </div>
          )}
          <span className="rotulo-campo">O resto em quantas vezes?</span>
          <div className="rapidos">
            {['1', '2', '3', '4', '5', '6'].map((n) => <button type="button" key={n} className={`chip ${String(p.parcelas || '1') === n ? 'ativo' : ''}`} onClick={() => mudar('parcelas', n)}>{n}x</button>)}
          </div>
          {conta && (
            <div className="parcela-conta">
              <div><span>Total</span><strong>{dinheiro(conta.total)}</strong></div>
              <div><span>Entrada (Pix do link)</span><strong>{dinheiro(conta.entrada)}</strong></div>
              {conta.resto > 0 && <div className="falta"><span>Depois</span><strong>{conta.vezes}x de {dinheiro(conta.parcela)}</strong></div>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// "Mandar contrato junto": liga e escolhe o que acontece se o cliente desistir. Recurso do Pro.
function ParteContrato({ doc, set, pro }) {
  const [ver, setVer] = useState(false)
  const [editando, setEditando] = useState(false)
  const ligado = Boolean(doc.contrato?.ligado)
  const perfil = lerPerfil()
  const velhas = ligado ? clausulasVelhas(doc, perfil) : []
  const mudar = (m) => set('contrato', { cancelamento: 'feito', ...doc.contrato, ...m })
  const aceito = doc.aprovadoCliente?.em
  return (
    <div className={`parte-contrato ${ligado && pro ? 'ligado' : ''}`}>
      <label className="interruptor">
        <input type="checkbox" checked={ligado && pro} disabled={!pro} onChange={(e) => mudar({ ligado: e.target.checked })} />
        <span><strong>📝 Mandar contrato junto</strong> {!pro && <span className="selo-pro pequeno">PRO</span>}<small>O app monta o contrato com os dados do orçamento. O cliente aceita pelo link, junto com "Aprovar".</small></span>
      </label>
      {!pro && <Cadeado compacto recurso="contrato" titulo="Contrato junto com o orçamento é do Pro" />}
      {ligado && pro && (
        <>
          <span className="rotulo-campo">Se o cliente desistir depois de aprovar:</span>
          <div className="rapidos">
            {CANCELAMENTOS.map((c) => (
              <button type="button" key={c.id} className={`chip ${(doc.contrato.cancelamento || 'feito') === c.id ? 'ativo' : ''}`} onClick={() => mudar({ cancelamento: c.id })}>{c.nome}</button>
            ))}
          </div>
          <p className="dica">{(CANCELAMENTOS.find((c) => c.id === doc.contrato.cancelamento) || CANCELAMENTOS[0]).texto}</p>
          {aceito && <p className="aviso">O cliente já aceitou este contrato. Se mudar algo agora, vale a cópia que ele aceitou (fica guardada).</p>}
          {!aceito && (
            <button type="button" className="botao" onClick={() => setEditando(true)}>✏️ Editar contrato{contratoMudado(doc) ? ' (mudado)' : ''}</button>
          )}
          {!aceito && velhas.length > 0 && <AvisoContratoVelho velhas={velhas} />}
          {editando && <EditarContrato doc={doc} perfil={perfil} aoSalvar={(c) => { set('contrato', c); setEditando(false) }} fechar={() => setEditando(false)} />}
          <button type="button" className="botao-link-simples" onClick={() => setVer(!ver)}>{ver ? 'Esconder o contrato' : 'Ver como fica o contrato'}</button>
          {ver && <div className="previa-final"><Contrato doc={{ ...doc, itens: doc.itens.filter(preenchido) }} perfil={perfil} /></div>}
          <p className="dica pequena">É um modelo simples e genérico, feito pra deixar tudo combinado por escrito. Não substitui um advogado: pra obra grande, vale mostrar pra um.</p>
        </>
      )}
    </div>
  )
}

const PASSOS = [
  { id: 'cliente', curto: 'Cliente', titulo: 'Pra quem é?' },
  { id: 'itens', curto: 'Serviços', titulo: 'O que você vai fazer?' },
  { id: 'condicoes', curto: 'Condições', titulo: 'Prazo, garantia e pagamento' },
  { id: 'visual', curto: 'Visual', titulo: 'Escolha como fica' },
]

const lerModo = () => { try { return localStorage.getItem('of_editor_modo') || 'passos' } catch { return 'passos' } }
const gravarModo = (m) => { try { localStorage.setItem('of_editor_modo', m) } catch { /* */ } }

export default function Editor({ id, tipo = 'orcamento', deOrcamento, copiaDe, daConversa }) {
  const [sugestoes] = useState(servicosUsados)
  const [doc, setDoc] = useState(() => {
    if (id) return pegarDoc(id) || docNovo(tipo)
    if (copiaDe) {
      const o = pegarDoc(copiaDe)
      if (o) return { ...docNovo(o.tipo), itens: o.itens, desconto: o.desconto, pagamento: o.pagamento, obs: o.obs, validadeDias: o.validadeDias, garantia: o.garantia || '', prazo: o.prazo || '', estilo: o.estilo, cor: o.cor, mostrarFornecedor: o.mostrarFornecedor, plano: o.plano, contrato: o.contrato }
    }
    if (daConversa) {
      // Veio do chat "Fala que eu monto": cliente, itens, prazo e o preço escolhido já vêm prontos.
      const r = lerRascunho()
      if (r) {
        let d = { ...docNovo('orcamento'), cliente: { nome: r.cliente || '', telefone: '', endereco: '' }, prazo: r.prazo || '',
          itens: r.itens?.length ? r.itens : [itemVazio()] }
        if (r.preco > 0) { try { d = aplicarPreco(d, r.preco) } catch { /* materiais já passam do preço: fica como está */ } }
        if (r.servico) guardarCalc(d.id, r.servico)
        return d
      }
    }
    if (deOrcamento) {
      const o = pegarDoc(deOrcamento)
      if (o) {
        // Veio de um lembrete de pagamento do Cobrar (já marcado pago): recibo exatamente daquela parte.
        let r = null
        try { r = JSON.parse(localStorage.getItem(CHAVE_RECIBO_RASCUNHO) || 'null') } catch { /* */ }
        let parcela = parcelaSugerida(o)
        if (r?.docId === o.id && r.valor > 0) {
          const { total, recebido } = saldo(o)
          const jaTinha = Math.max(0, (o.status === 'pago' ? total : recebido) - r.valor)
          parcela = r.valor >= total - 0.005 ? undefined
            : { ligada: true, rotulo: r.rotulo || '', antes: jaTinha > 0 ? valorNoCampo(jaTinha) : '', valor: valorNoCampo(r.valor) }
        }
        return { ...docNovo('recibo'), cliente: o.cliente, itens: o.itens, desconto: o.desconto, origem: o.id, estilo: o.estilo, cor: o.cor, mostrarFornecedor: o.mostrarFornecedor, parcela }
      }
    }
    if (tipo === 'recibo') {
      // Veio da "Cobrança avulsa" do Cobrar: cliente, o que é, total e a parte paga já preenchidos.
      let r = null
      try { r = JSON.parse(localStorage.getItem(CHAVE_RECIBO_RASCUNHO) || 'null') } catch { /* */ }
      if (r) {
        const parte = r.valor > 0 && r.valor < r.total
        return {
          ...docNovo('recibo'),
          cliente: { nome: r.nome || '', telefone: r.telefone || '', endereco: '' },
          itens: [{ desc: r.descricao || 'Serviço', qtd: '1', valor: valorNoCampo(r.total), tipo: 'servico' }],
          ...(parte ? { parcela: { ligada: true, rotulo: r.rotulo || '', antes: '', valor: valorNoCampo(r.valor) } } : {}),
        }
      }
    }
    return docNovo(tipo)
  })
  // O rascunho da cobrança avulsa só vale uma vez.
  useEffect(() => { try { localStorage.removeItem(CHAVE_RECIBO_RASCUNHO) } catch { /* */ } }, [])
  const perfil = lerPerfil()
  const pro = usePro()
  const [erro, setErro] = useState('')
  // CEP do cliente: guarda a rua achada pra juntar com o número quando ele for digitado.
  const [achado, setAchado] = useState(null)
  const [numero, setNumero] = useState('')
  const [limite, setLimite] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const recibo = doc.tipo === 'recibo'
  const nomeTipo = recibo ? 'recibo' : 'orçamento'

  // Passo a passo (novo documento) ou tudo numa tela (editar, ou se a pessoa preferir).
  const podePassos = !id && !deOrcamento && !daConversa
  const [modo, setModo] = useState(() => (podePassos ? lerModo() : 'tudo'))
  const passos = podePassos && modo === 'passos'
  const [passo, setPasso] = useState(0)
  const trocarModo = (m) => { setModo(m); gravarModo(m); setErro('') }

  const set = (campo, valor) => setDoc((d) => ({ ...d, [campo]: valor }))
  const setCliente = (campo, valor) => setDoc((d) => ({ ...d, cliente: { ...d.cliente, [campo]: valor } }))
  const setItem = (k, campo, valor) => setDoc((d) => ({
    ...d,
    itens: d.itens.map((i, j) => {
      if (j !== k) return i
      const novo = { ...i, [campo]: valor }
      // Se escolheu um serviço já usado e o valor está vazio, puxa o último preço.
      if (campo === 'desc' && !i.valor && sugestoes.includes(valor)) novo.valor = ultimoValor(valor)
      // E a observação que ela usou da última vez, se ainda não escreveu uma.
      if (campo === 'desc' && !i.detalhe && sugestoes.includes(valor)) { const d = ultimoDetalhe(valor); if (d) novo.detalhe = d }
      return novo
    }),
  }))
  const [folha, setFolha] = useState(false)
  const temCatalogo = lerCatalogo().length > 0
  // Do catálogo: se o item já está no orçamento, soma 1 na quantidade; se não, entra no lugar de uma linha vazia ou no fim.
  const doCatalogo = (c) => setDoc((d) => {
    const k = d.itens.findIndex((i) => i.desc === c.desc)
    if (k >= 0) return { ...d, itens: d.itens.map((i, j) => (j === k ? { ...i, qtd: String((lerNumero(i.qtd) || 0) + 1) } : i)) }
    const novo = { desc: c.desc, qtd: '1', valor: c.valor || '', tipo: c.tipo || 'servico', ...(c.detalhe ? { detalhe: c.detalhe } : {}) }
    const v = d.itens.findIndex((i) => !preenchido(i))
    return { ...d, itens: v >= 0 ? d.itens.map((i, j) => (j === v ? novo : i)) : [...d.itens, novo] }
  })
  // Da voz: os itens falados ocupam as linhas vazias e o resto vai pro fim.
  const [voz, setVoz] = useState(false)
  const daVoz = (novos) => setDoc((d) => ({ ...d, itens: [...d.itens.filter(preenchido), ...novos] }))
  // Da foto (IA): mesma ideia da voz, e o prazo sugerido entra se o campo estiver vazio.
  const [foto, setFoto] = useState(false)
  const daFoto = (novos, prazo) => setDoc((d) => ({ ...d, itens: [...d.itens.filter(preenchido), ...novos], prazo: d.prazo || (d.tipo === 'recibo' ? '' : prazo || '') }))
  const addItem = (tipo) => setDoc((d) => ({ ...d, itens: [...d.itens, itemVazio(tipo)] }))
  const tirarItem = (k) => {
    const i = doc.itens[k]
    if (i?.nota?.caminho) apagarNota(i.nota.caminho)
    setDoc((d) => ({ ...d, itens: d.itens.length > 1 ? d.itens.filter((_, j) => j !== k) : [itemVazio()] }))
  }
  const vazio = !doc.itens.some(preenchido)
  const [verModelos, setVerModelos] = useState(false)
  const usarModelo = (mod) => {
    if (!vazio && !confirm(`Trocar os itens atuais pelo modelo "${mod.nome}"?`)) return
    setDoc((d) => ({
      ...d,
      itens: mod.itens.map((i) => ({ ...i, valor: ultimoValor(i.desc) || i.valor || '' })),
      garantia: mod.garantia || d.garantia, prazo: mod.prazo || d.prazo, obs: mod.obs || d.obs,
    }))
    setVerModelos(false)
    avisar(`Modelo "${mod.nome}" colocado. Os valores são só referência: confira e troque pelos seus.`, { tempo: 6000 })
  }

  // Nota fiscal do material: foto do papel ou print do PDF.
  const [enviandoNota, setEnviandoNota] = useState(null)
  const anexarNota = async (k, arquivo) => {
    if (!arquivo) return
    setEnviandoNota(k)
    try {
      const nota = await enviarNota(arquivo)
      const antiga = doc.itens[k]?.nota?.caminho
      setItem(k, 'nota', nota)
      if (antiga) apagarNota(antiga)
      avisar('Nota fiscal anexada 📎')
    } catch (e) { avisar(e.message, { tipo: 'erro', tempo: 5000 }) }
    setEnviandoNota(null)
  }

  const cartaoItem = (i, k, material) => (
    <div key={k} className={`item-cartao ${material ? 'material' : ''}`}>
      <div className="item-cartao-topo">
        <input className="item-desc" list="servicos" value={i.desc} onChange={(e) => setItem(k, 'desc', e.target.value)}
          placeholder={material ? 'Escreva o material' : 'Escreva o serviço'} aria-label={material ? 'Nome do material' : 'Nome do serviço'} />
        <button type="button" className="botao-x" onClick={() => tirarItem(k)} aria-label="Tirar este item">×</button>
      </div>
      <div className="item-cartao-numeros">
        <label>Quantidade<CampoQtd valor={i.qtd} mudar={(v) => setItem(k, 'qtd', v)} aria-label="Quantidade" placeholder="1" /></label>
        <label>Valor de cada (R$)<CampoDinheiro className="item-valor" valor={i.valor} mudar={(v) => setItem(k, 'valor', v)} aria-label="Valor de cada um" placeholder="0" /></label>
      </div>
      {lerNumero(i.qtd) > 1 && lerNumero(i.valor) > 0 && (
        <div className="item-cartao-soma">{lerNumero(i.qtd).toLocaleString('pt-BR')} × {dinheiro(lerNumero(i.valor))} = <strong>{dinheiro(lerNumero(i.qtd) * lerNumero(i.valor))}</strong></div>
      )}
      {/* Observação do item (ex.: "Inclui: cama, guarda-roupa..."). Fica fechada até a pessoa pedir, pra não poluir a tela. */}
      {i.detalhe === undefined ? (
        <button type="button" className="botao-detalhe" onClick={() => setItem(k, 'detalhe', '')}>+ Observação</button>
      ) : (
        <div className="item-detalhe">
          <span className="item-detalhe-topo">
            Observação (aparece pro cliente)
            <button type="button" className="botao-link-simples" onClick={() => setItem(k, 'detalhe', undefined)}>Tirar</button>
          </span>
          <textarea value={i.detalhe} onChange={(e) => setItem(k, 'detalhe', e.target.value)} rows={3} maxLength={600}
            autoFocus={!i.detalhe} placeholder={material ? 'Ex.: MDF branco 15 mm, marca Duratex' : 'Ex.: Inclui: cama, guarda-roupa 3 portas, MDF branco, puxadores'} aria-label="Observação do item" />
        </div>
      )}
      {material && (
        <div className="item-fornecedor">
          <input value={i.fornecedor || ''} onChange={(e) => setItem(k, 'fornecedor', e.target.value)} placeholder="Fornecedor (opcional). Ex.: Casa do Construtor, Canoas" maxLength={80} aria-label="Fornecedor" />
          {i.nota?.url ? (
            <div className="nota-anexada">
              <a href={i.nota.url} target="_blank" rel="noreferrer"><Icone nome="recibo" tamanho={16} /> Nota fiscal anexada</a>
              <button type="button" className="botao-link-simples" onClick={() => { apagarNota(i.nota.caminho); setItem(k, 'nota', null) }}>Tirar</button>
            </div>
          ) : (
            <label className="botao botao-nota">
              {enviandoNota === k ? 'Enviando...' : <><Icone nome="camera" tamanho={18} /> Anexar nota fiscal</>}
              <input type="file" accept="image/*" hidden disabled={enviandoNota !== null} onChange={(e) => { anexarNota(k, e.target.files[0]); e.target.value = '' }} />
            </label>
          )}
        </div>
      )}
    </div>
  )
  const itens = (material) => doc.itens.map((i, k) => [i, k]).filter(([i]) => ehMaterial(i) === material).map(([i, k]) => cartaoItem(i, k, material))
  const temMaterial = doc.itens.some(ehMaterial)
  const temFornecedor = doc.itens.some((i) => ehMaterial(i) && (i.fornecedor || i.nota?.url))

  const { total } = totais(doc)
  // Calculadora de preço: só fica no aparelho, nunca vai pro cliente.
  const [calc, setCalc] = useState(false)
  const [, refazer] = useState(0)
  const contaLucro = !recibo && lerCalc(doc.id) ? calcular(lerCalc(doc.id), total) : null
  const materiaisDoc = doc.itens.filter(ehMaterial).reduce((s, i) => s + lerNumero(i.qtd) * lerNumero(i.valor), 0)
  const usarPreco = (preco) => setDoc((d) => aplicarPreco(d, preco))

  // Visual: estilo e cor deste documento. Estilo do Pro, para quem não é Pro, fica só na prévia.
  const [espiar, setEspiar] = useState(null)
  const estiloAtual = estiloFinal(doc.estilo || perfil.estilo, pro)
  const corAtual = doc.cor || perfil.cor || CORES[0]
  // Logo: dá pra colocar aqui mesmo, sem sair do orçamento (fica salva em Meus dados).
  const [enviandoLogo, setEnviandoLogo] = useState(false)
  const trocarLogo = async (arquivo) => {
    if (!arquivo) return
    setEnviandoLogo(true)
    try {
      await salvarPerfil({ ...lerPerfil(), logo: await reduzirImagem(arquivo) })
      avisar('Logo salva! Vai em todos os seus orçamentos.')
      refazer((n) => n + 1)
    } catch (e) { avisar(e.message, { tipo: 'erro' }) }
    setEnviandoLogo(false)
  }
  const escolherEstilo = (e) => {
    if (e.pro && !pro) { setEspiar(e.id); return }
    setEspiar(null); set('estilo', e.id)
  }

  const problema = (n) => {
    if (n === 0 && !doc.cliente.nome.trim()) return 'Coloque o nome do cliente.'
    if (n === 1 && !doc.itens.some((i) => i.desc.trim() && lerNumero(i.valor) > 0)) return 'Coloque pelo menos um serviço com valor.'
    if (n === 2 && recibo && doc.parcela?.ligada) {
      if (!(lerNumero(doc.parcela.valor) > 0)) return 'Coloque quanto o cliente pagou agora.'
      if (lerNumero(doc.parcela.valor) > Math.max(total - lerNumero(doc.parcela.antes), 0) + 0.005) return 'O valor pago passa do total do serviço. Confira os números.'
    }
    return ''
  }
  const irPara = (n) => {
    for (let k = 0; k < n; k++) {
      const p = problema(k)
      if (p) { setPasso(k); setErro(p); return }
    }
    setErro(''); setPasso(n)
    window.scrollTo(0, 0)
  }

  const salvar = async (e) => {
    e.preventDefault()
    if (passos && passo < PASSOS.length - 1) { irPara(passo + 1); return }
    setErro('')
    for (let k = 0; k < 3; k++) {
      const p = problema(k)
      if (p) { if (passos) setPasso(k); return setErro(p) }
    }
    setSalvando(true)
    try {
      // Observação vazia não vai pro banco.
      const final = { ...doc, itens: doc.itens.filter(preenchido).map(({ detalhe, ...i }) => (detalhe?.trim() ? { ...i, detalhe: detalhe.trim() } : i)) }
      if (!final.itens.length) final.itens = [itemVazio()]
      // Recibo "do valor todo" não leva a parte da parcela.
      if (final.parcela && !final.parcela.ligada) delete final.parcela
      await salvarDoc(final)
      if (!id) await anotarNoOrcamento(final)
      atualizarConta()
      ir(`/ver/${doc.id}`)
    } catch (err) {
      if (err instanceof ErroLimite) { setLimite(true); setTimeout(() => document.querySelector('.aviso-limite')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50) }
      else setErro(err.message)
      setSalvando(false)
    }
  }

  // Recibo de parcela feito a partir do orçamento: o orçamento fica sabendo quanto já entrou
  // (aparece "falta R$ X" na cobrança) e, se quitou, vira "pago".
  const anotarNoOrcamento = async (r) => {
    const p = parcelaDe(r)
    const o = p && r.origem ? pegarDoc(r.origem) : null
    if (!o || o.status === 'pago') return
    try {
      if (p.falta <= 0.005) await salvarDoc(comStatus(o, 'pago'))
      else if (p.pagoAteAgora > lerNumero(o.recebido)) {
        const base = ['rascunho', 'enviado'].includes(o.status || 'rascunho') ? comStatus(o, 'aprovado') : o
        await salvarDoc({ ...base, recebido: p.pagoAteAgora })
      }
    } catch { /* o recibo já foi salvo; o orçamento a pessoa ajusta depois */ }
  }

  // ---------- partes da tela ----------
  const parteCliente = (
    <fieldset key="cliente">
      {!passos && <legend>Cliente</legend>}
      <CamposCliente cliente={doc.cliente} setCliente={setCliente} autoFocus={!id} />
      <div className="cep-numero">
        <CampoCep rotulo="CEP (opcional)" aoAchar={(e) => { setAchado(e); setCliente('endereco', montarEndereco(e, numero)) }} />
        <label>Número<input value={numero} onChange={(e) => { setNumero(e.target.value); if (achado) setCliente('endereco', montarEndereco(achado, e.target.value)) }} placeholder="Ex.: 120" maxLength={20} /></label>
      </div>
      <label>Endereço do serviço<input value={doc.cliente.endereco} onChange={(e) => setCliente('endereco', e.target.value)} placeholder="Rua, número, bairro" /></label>
      {!achado && !doc.cliente.endereco && <small className="dica">Coloque o CEP e o app preenche a rua, o bairro e a cidade.</small>}
    </fieldset>
  )

  const jeitos = (
    <div className="jeitos" key="jeitos">
      {passos && <p className="jeitos-titulo">Escolha um jeito fácil de preencher, ou digite embaixo:</p>}
      <div className="jeitos-grade">
        <button type="button" className="jeito" onClick={() => setVoz(true)}>
          <span className="jeito-icone voz"><Icone nome="microfone" tamanho={26} /></span>
          <strong>Falar</strong><small>Você fala, o app organiza</small>
        </button>
        {!recibo && (
          <button type="button" className={`jeito ${verModelos ? 'ativo' : ''}`} onClick={() => setVerModelos((v) => !v)} aria-expanded={verModelos}>
            <span className="jeito-icone modelo"><Icone nome="orcamento" tamanho={26} /></span>
            <strong>Modelo pronto</strong><small>Itens já escritos</small>
          </button>
        )}
        <button type="button" className="jeito" onClick={() => setFolha(true)}>
          <span className="jeito-icone catalogo"><Icone nome="catalogo" tamanho={26} /></span>
          <strong>Meus serviços</strong><small>{temCatalogo ? 'Toque e pronto' : 'Salve seus preços'}</small>
        </button>
        <button type="button" className="jeito" onClick={() => setFoto(true)}>
          <span className="jeito-icone foto"><Icone nome="camera" tamanho={26} /></span>
          <strong>Por foto <span className="selo-pro pequeno">PRO</span></strong><small>A IA monta pra você</small>
        </button>
      </div>
      {verModelos && (
        <div className="modelos surgir">
          <span className="rotulo">Procure ou toque no seu tipo de serviço:</span>
          <BuscaModelos escolher={usarModelo} />
        </div>
      )}
    </div>
  )

  const totalCaixa = (
    <div className="total-caixa" key="total">
      <span>{recibo && doc.parcela?.ligada ? 'Valor total do serviço' : `Total ${recibo ? 'do recibo' : 'do orçamento'}`}</span>
      <strong>{dinheiro(total)}</strong>
      {contaLucro?.atual && (
        <button type="button" className={`lucro-privado link ${contaLucro.atual.preco < contaLucro.minimo ? 'ruim' : ''}`} onClick={() => setCalc(true)}>
          🔒 {contaLucro.atual.preco < contaLucro.minimo
            ? <>Abaixo do mínimo ({dinheiro(contaLucro.minimo)}): <b>prejuízo</b></>
            : <>Lucro: <b>{dinheiro(contaLucro.atual.sobra)}</b> ({Math.round(contaLucro.atual.pct)}%)</>} · só você vê
        </button>
      )}
    </div>
  )

  const parteItens = (
    <div key="itens">
      {jeitos}
      <fieldset>
        <legend>Serviços (mão de obra)</legend>
        {itens(false)}
        <button type="button" className="botao botao-somar" onClick={() => addItem('servico')}><Icone nome="mais" tamanho={18} /> Mais um serviço</button>
      </fieldset>
      <fieldset>
        <legend>Materiais e peças <small className="opcional">(opcional)</small></legend>
        {!temMaterial && <p className="dica">Separar o material da mão de obra passa mais confiança. Você pode dizer de qual fornecedor é e anexar a nota fiscal.</p>}
        {itens(true)}
        <datalist id="servicos">{sugestoes.map((t) => <option key={t} value={t} />)}</datalist>
        <button type="button" className="botao botao-somar" onClick={() => addItem('material')}><Icone nome="mais" tamanho={18} /> {temMaterial ? 'Mais um material' : 'Pôr material'}</button>
      </fieldset>
      {totalCaixa}
      {!recibo && (
        <button type="button" className="botao-catalogo botao-calc" onClick={() => setCalc(true)}>
          <span className="botao-catalogo-icone"><Icone nome="calculadora" /></span>
          <span><strong>Quanto cobrar?</strong><small>Veja o preço mínimo (sem prejuízo), o bom e o máximo, pelos seus custos</small></span>
        </button>
      )}
    </div>
  )

  const parteCondicoes = (
    <fieldset key="condicoes">
      {!passos && <legend>Detalhes</legend>}
      {recibo && <ParteParcela doc={doc} set={set} total={total} />}
      {!recibo && (
        <>
          <label className="campo-grande">Prazo pra fazer o serviço<input value={doc.prazo || ''} onChange={(e) => set('prazo', e.target.value)} placeholder="Ex.: 1 dia" /></label>
          <Rapidos opcoes={RAPIDO.prazo} valor={doc.prazo} escolher={(v) => set('prazo', v)} />
        </>
      )}
      {!recibo && (
        <>
          <label className="campo-grande">Garantia<input value={doc.garantia || ''} onChange={(e) => set('garantia', e.target.value)} placeholder="Ex.: 90 dias na instalação" /></label>
          <Rapidos opcoes={RAPIDO.garantia} valor={doc.garantia} escolher={(v) => set('garantia', v)} />
        </>
      )}
      <label className="campo-grande">{recibo ? 'Como foi pago' : 'Como o cliente paga'}<input value={doc.pagamento} onChange={(e) => set('pagamento', e.target.value)} /></label>
      {/* Com entrada marcada, os atalhos "50% no início..." sobram: a conta já está embaixo. */}
      {(recibo || !doc.plano) && <Rapidos opcoes={recibo ? ['Pix', 'Dinheiro', 'Cartão', 'Transferência'] : RAPIDO.pagamento} valor={doc.pagamento} escolher={(v) => set('pagamento', v)} />}
      {!recibo && <ParteEntrada doc={doc} set={set} total={total} />}
      {!recibo && (
        <>
          <span className="rotulo-campo">Vale por quantos dias?</span>
          <Rapidos opcoes={RAPIDO.validade} valor={doc.validadeDias} escolher={(v) => set('validadeDias', v)} sufixo=" dias" />
        </>
      )}
      <div className="duas-colunas">
        <label>Desconto (R$)<CampoDinheiro valor={doc.desconto} mudar={(v) => set('desconto', v)} placeholder="0" /></label>
        <label>Data<input type="date" value={doc.data} onChange={(e) => set('data', e.target.value)} /></label>
      </div>
      {!passos && !recibo && <label>Validade (dias)<input value={doc.validadeDias} onChange={(e) => set('validadeDias', e.target.value)} inputMode="numeric" /></label>}
      <label>Observação geral <small className="opcional">(vale pro orçamento todo; a de cada item fica no "+ Observação" do item)</small><textarea value={doc.obs} onChange={(e) => set('obs', e.target.value)} rows="3" placeholder={recibo ? '' : 'Ex.: Ponto elétrico por conta do cliente.'} /></label>
      {!recibo && <ParteContrato doc={doc} set={set} pro={pro} />}
      {temFornecedor && (
        <label className="interruptor">
          <input type="checkbox" checked={doc.mostrarFornecedor !== false} onChange={(e) => set('mostrarFornecedor', e.target.checked)} />
          <span>Mostrar fornecedor e nota fiscal para o cliente</span>
        </label>
      )}
      {passos && (
        <div className="total-linha">Total: <strong>{dinheiro(total)}</strong></div>
      )}
    </fieldset>
  )

  const parteVisual = (
    <fieldset key="visual" className="parte-visual">
      {!passos && <legend>🎨 Visual {recibo ? 'do recibo' : 'do orçamento'}</legend>}
      <div className="logo-atalho">
        {pro && perfil.logo ? <img src={perfil.logo} alt="Sua logo" /> : <span className="logo-atalho-vazia">🏢</span>}
        <div>
          <strong>Sua logo</strong>
          <small>{pro ? (perfil.logo ? 'Aparece no topo do orçamento.' : 'Coloque a logo da sua empresa no topo.') : 'Logo da sua empresa no topo: recurso do Pro.'}</small>
        </div>
        {pro ? (
          <label className="botao botao-arquivo">
            {enviandoLogo ? 'Salvando...' : perfil.logo ? 'Trocar' : '📷 Colocar'}
            <input type="file" accept="image/*" disabled={enviandoLogo} onChange={(e) => trocarLogo(e.target.files[0])} />
          </label>
        ) : <a className="botao" href="#/plano">🔒 Ver Pro</a>}
      </div>
      <span className="rotulo-campo">Modelo da folha</span>
      <div className="estilos estilos-grade">
        {LISTA_ESTILOS.map((e) => {
          const travado = e.pro && !pro
          const ativo = espiar ? espiar === e.id : estiloAtual === e.id
          return (
            <button type="button" key={e.id} className={`estilo-opcao mini-${e.id} ${ativo ? 'ativo' : ''}`} style={{ '--cor': corAtual }} onClick={() => escolherEstilo(e)} aria-pressed={ativo}>
              <span className="mini-folha"><i /><i /><i /><i /></span>
              <span className="estilo-nome">{e.nome}{travado && ' 🔒'}</span>
              <small>{e.texto}</small>
            </button>
          )
        })}
      </div>
      <span className="rotulo-campo">Cor</span>
      <div className="cores">
        {[...new Set([...(perfil.cor && !CORES.includes(perfil.cor) ? [perfil.cor] : []), ...CORES])].map((c) => (
          <button type="button" key={c} className={corAtual === c ? 'cor ativa' : 'cor'} style={{ background: c }} onClick={() => set('cor', c)} aria-label={`Cor ${c}`} />
        ))}
      </div>
      {espiar && (
        <div className="espiar-aviso surgir">
          <Cadeado compacto recurso="marca" titulo={`O modelo "${LISTA_ESTILOS.find((e) => e.id === espiar)?.nome}" é do Pro`} />
          <button type="button" className="botao-link-simples" onClick={() => setEspiar(null)}>Voltar pro meu modelo</button>
        </div>
      )}
      <span className="rotulo-campo">É assim que o cliente vai ver:</span>
      <div className="previa-final">
        <Documento doc={{ ...doc, itens: doc.itens.filter(preenchido) }} perfil={perfil} pro={pro} marca={!pro} espiar={espiar} />
      </div>
      {pro ? <p className="dica">Frase no rodapé e qualquer cor: em <a href="#/perfil">Meus dados</a>.</p>
        : <p className="dica">Com o Pro: sua logo, mais 3 modelos e sem a marca OrçaFechou.</p>}
    </fieldset>
  )

  const partes = [parteCliente, parteItens, parteCondicoes, parteVisual]
  const ultimo = passo === PASSOS.length - 1

  return (
    <form onSubmit={salvar} className={`formulario ${passos ? 'assistente' : ''}`}>
      {passos ? (
        <>
          <div className="passos-topo">
            <span className="passos-tipo">Novo {nomeTipo}</span>
            <ol className="passos-barra">
              {PASSOS.map((p, k) => (
                <li key={p.id} className={k === passo ? 'atual' : k < passo ? 'feito' : ''}>
                  <button type="button" onClick={() => k !== passo && irPara(k)} aria-current={k === passo ? 'step' : undefined}>
                    <span className="passo-bola">{k < passo ? <Icone nome="check" tamanho={14} /> : k + 1}</span>
                    <span className="passo-nome">{p.curto}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <h1 className="passo-titulo" key={passo}>{recibo && PASSOS[passo].id === 'condicoes' ? 'Quanto pagou e como' : PASSOS[passo].titulo}</h1>
          <div className="passo-corpo" key={`c${passo}`}>{partes[passo]}</div>
          <button type="button" className="botao-link-simples trocar-modo" onClick={() => trocarModo('tudo')}>Prefiro ver tudo numa tela só</button>
        </>
      ) : (
        <>
          <h1>{id ? 'Editar' : 'Novo'} {nomeTipo}</h1>
          {podePassos && <button type="button" className="botao-link-simples trocar-modo" onClick={() => trocarModo('passos')}>Quero fazer passo a passo (mais fácil)</button>}
          {parteCliente}
          {parteItens}
          {parteCondicoes}
          {parteVisual}
        </>
      )}

      {calc && <FolhaCalculo docId={doc.id} totalAtual={total} materiaisDoc={materiaisDoc} aoAplicar={usarPreco} fechar={() => { setCalc(false); refazer((n) => n + 1) }} />}
      {foto && <FolhaFoto aoColocar={daFoto} fechar={() => setFoto(false)} />}
      {voz && <FolhaVoz aoColocar={daVoz} fechar={() => setVoz(false)} />}
      {folha && <FolhaCatalogo itensDoc={doc.itens} aoAdicionar={doCatalogo} fechar={() => setFolha(false)} />}

      {erro && <p className="erro erro-grande" role="alert">{erro}</p>}
      {limite && (
        <div className="cartao aviso-limite">
          <strong>Você usou os orçamentos grátis deste mês. Sinal de que o trabalho está andando! 💪</strong>
          <p>Com o Pro você manda este e todos os próximos, sem limite. Sai a partir de {dinheiro(economiaAnual(PLANOS).porMes)} por mês, com 7 dias para desistir e receber o dinheiro de volta.</p>
          <a className="botao dourado grande" href="#/plano">Conhecer o Pro</a>
          <p className="dica">Prefere esperar? Os recibos continuam liberados e o limite grátis renova no dia 1º.</p>
        </div>
      )}
      <div className="barra-fixa">
        {passos ? (
          <>
            <button type="button" className="botao grande" onClick={() => (passo ? irPara(passo - 1) : history.back())}>
              {passo ? <><Icone nome="voltar" tamanho={18} /> Voltar</> : 'Cancelar'}
            </button>
            <button className={`botao principal grande ${ultimo ? 'brilho' : ''}`} disabled={salvando}>
              {salvando ? 'Salvando...' : ultimo ? <>Pronto! Ver {nomeTipo} <Icone nome="check" tamanho={18} /></> : <>Próximo <Icone nome="avancar" tamanho={18} /></>}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="botao" onClick={() => history.back()}>Cancelar</button>
            <button className="botao principal" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar e ver'}</button>
          </>
        )}
      </div>
    </form>
  )
}

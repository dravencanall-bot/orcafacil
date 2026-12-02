import { useState } from 'react'
import { ErroLimite, listarDocs, pegarDoc, salvarDoc, novoId, proximoNumero, servicosUsados, ultimoValor } from '../lib/dados.js'
import { dinheiro, hojeISO, totais, lerNumero } from '../lib/formato.js'
import { ir } from '../lib/navegar.js'
import { atualizarConta } from '../lib/conta.js'
import { MODELOS } from '../lib/modelos.js'
import { lerCatalogo } from '../lib/catalogo.js'
import FolhaCatalogo from '../components/FolhaCatalogo.jsx'
import FolhaVoz from '../components/FolhaVoz.jsx'
import FolhaFoto from '../components/FolhaFoto.jsx'
import FolhaCalculo from '../components/FolhaCalculo.jsx'
import { aplicarPreco, calcular, lerCalc } from '../lib/calculo.js'
import { usePro, economiaAnual } from '../lib/pro.js'
import { PLANOS } from '../lib/supabase.js'
import Icone from '../components/Icone.jsx'
import CampoDinheiro from '../components/CampoDinheiro.jsx'
import CampoCep from '../components/CampoCep.jsx'
import { montarEndereco } from '../lib/cep.js'

const itemVazio = (tipo = 'servico') => ({ desc: '', qtd: '1', valor: '', tipo })
const ehMaterial = (i) => i.tipo === 'material'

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
  }
}

export default function Editor({ id, tipo = 'orcamento', deOrcamento, copiaDe }) {
  const [sugestoes] = useState(servicosUsados)
  const [doc, setDoc] = useState(() => {
    if (id) return pegarDoc(id) || docNovo(tipo)
    if (copiaDe) {
      const o = pegarDoc(copiaDe)
      if (o) return { ...docNovo(o.tipo), itens: o.itens, desconto: o.desconto, pagamento: o.pagamento, obs: o.obs, validadeDias: o.validadeDias, garantia: o.garantia || '', prazo: o.prazo || '' }
    }
    if (deOrcamento) {
      const o = pegarDoc(deOrcamento)
      if (o) return { ...docNovo('recibo'), cliente: o.cliente, itens: o.itens, desconto: o.desconto, garantia: o.garantia || '', origem: o.id }
    }
    return docNovo(tipo)
  })
  const [erro, setErro] = useState('')
  // CEP do cliente: guarda a rua achada pra juntar com o número quando ele for digitado.
  const [achado, setAchado] = useState(null)
  const [numero, setNumero] = useState('')
  const [limite, setLimite] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const recibo = doc.tipo === 'recibo'

  const set = (campo, valor) => setDoc((d) => ({ ...d, [campo]: valor }))
  const setCliente = (campo, valor) => setDoc((d) => ({ ...d, cliente: { ...d.cliente, [campo]: valor } }))
  const setItem = (k, campo, valor) => setDoc((d) => ({
    ...d,
    itens: d.itens.map((i, j) => {
      if (j !== k) return i
      const novo = { ...i, [campo]: valor }
      // Se escolheu um serviço já usado e o valor está vazio, puxa o último preço.
      if (campo === 'desc' && !i.valor && sugestoes.includes(valor)) novo.valor = ultimoValor(valor)
      return novo
    }),
  }))
  const [folha, setFolha] = useState(false)
  const temCatalogo = lerCatalogo().length > 0
  // Do catálogo: se o item já está no orçamento, soma 1 na quantidade; se não, entra no lugar de uma linha vazia ou no fim.
  const doCatalogo = (c) => setDoc((d) => {
    const k = d.itens.findIndex((i) => i.desc === c.desc)
    if (k >= 0) return { ...d, itens: d.itens.map((i, j) => (j === k ? { ...i, qtd: String((lerNumero(i.qtd) || 0) + 1) } : i)) }
    const novo = { desc: c.desc, qtd: '1', valor: c.valor || '', tipo: c.tipo || 'servico' }
    const v = d.itens.findIndex((i) => !i.desc.trim() && !String(i.valor).trim())
    return { ...d, itens: v >= 0 ? d.itens.map((i, j) => (j === v ? novo : i)) : [...d.itens, novo] }
  })
  // Da voz: os itens falados ocupam as linhas vazias e o resto vai pro fim.
  const [voz, setVoz] = useState(false)
  const daVoz = (novos) => setDoc((d) => {
    const cheios = d.itens.filter((i) => i.desc.trim() || String(i.valor).trim())
    return { ...d, itens: [...cheios, ...novos] }
  })
  // Da foto (IA): mesma ideia da voz, e o prazo sugerido entra se o campo estiver vazio.
  const [foto, setFoto] = useState(false)
  const pro = usePro()
  const daFoto = (novos, prazo) => setDoc((d) => {
    const cheios = d.itens.filter((i) => i.desc.trim() || String(i.valor).trim())
    return { ...d, itens: [...cheios, ...novos], prazo: d.prazo || (d.tipo === 'recibo' ? '' : prazo || '') }
  })
  const addItem = (tipo) => setDoc((d) => ({ ...d, itens: [...d.itens, itemVazio(tipo)] }))
  const tirarItem = (k) => setDoc((d) => ({ ...d, itens: d.itens.length > 1 ? d.itens.filter((_, j) => j !== k) : [itemVazio()] }))
  const vazio = doc.itens.every((i) => !i.desc.trim() && !String(i.valor).trim())
  const usarModelo = (mod) => {
    if (!vazio && !confirm(`Trocar os itens atuais pelo modelo "${mod.nome}"?`)) return
    setDoc((d) => ({
      ...d,
      itens: mod.itens.map((i) => ({ ...i, valor: ultimoValor(i.desc) || '' })),
      garantia: mod.garantia || d.garantia, prazo: mod.prazo || d.prazo, obs: mod.obs || d.obs,
    }))
  }
  const linhas = (material) => doc.itens.map((i, k) => [i, k]).filter(([i]) => ehMaterial(i) === material).map(([i, k]) => (
    <div key={k} className="linha-item">
      <input className="item-desc" list="servicos" value={i.desc} onChange={(e) => setItem(k, 'desc', e.target.value)} placeholder={material ? 'Ex.: Tubo de cobre (metro)' : 'Ex.: Instalação de ar split'} aria-label="Descrição" />
      <input className="item-qtd" value={i.qtd} onChange={(e) => setItem(k, 'qtd', e.target.value)} inputMode="decimal" aria-label="Quantidade" placeholder="Qtd" />
      <CampoDinheiro className="item-valor" valor={i.valor} mudar={(v) => setItem(k, 'valor', v)} aria-label="Valor unitário" placeholder="Valor R$" />
      <button type="button" className="botao-x" onClick={() => tirarItem(k)} aria-label="Remover item">×</button>
    </div>
  ))
  const temMaterial = doc.itens.some(ehMaterial)

  const { total } = totais(doc)
  // Calculadora de preço: só fica no aparelho, nunca vai pro cliente.
  const [calc, setCalc] = useState(false)
  const [, refazer] = useState(0)
  const contaLucro = !recibo && lerCalc(doc.id) ? calcular(lerCalc(doc.id), total) : null
  const materiaisDoc = doc.itens.filter(ehMaterial).reduce((s, i) => s + lerNumero(i.qtd) * lerNumero(i.valor), 0)
  const usarPreco = (preco) => setDoc((d) => aplicarPreco(d, preco))

  const salvar = async (e) => {
    e.preventDefault()
    setErro('')
    if (!doc.cliente.nome.trim()) return setErro('Coloque o nome do cliente.')
    if (!doc.itens.some((i) => i.desc.trim() && lerNumero(i.valor) > 0)) return setErro('Adicione pelo menos um serviço com valor.')
    setSalvando(true)
    try {
      await salvarDoc(doc)
      atualizarConta()
      ir(`/ver/${doc.id}`)
    } catch (err) {
      if (err instanceof ErroLimite) { setLimite(true); setTimeout(() => document.querySelector('.aviso-limite')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50) }
      else setErro(err.message)
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="formulario">
      <h1>{id ? 'Editar' : 'Novo'} {recibo ? 'recibo' : 'orçamento'}</h1>

      {!recibo && !id && (
        <div className="modelos">
          <span className="rotulo">Começar com um modelo pronto</span>
          <div className="chips">
            {MODELOS.map((mod) => <button type="button" key={mod.id} className="chip" onClick={() => usarModelo(mod)}>{mod.nome}</button>)}
          </div>
        </div>
      )}

      <fieldset>
        <legend>Cliente</legend>
        <label>Nome do cliente*<input value={doc.cliente.nome} onChange={(e) => setCliente('nome', e.target.value)} placeholder="Ex.: Dona Maria" autoFocus={!id} /></label>
        <label>WhatsApp do cliente<input value={doc.cliente.telefone} onChange={(e) => setCliente('telefone', e.target.value)} placeholder="(11) 98888-7777" inputMode="tel" /></label>
        <div className="cep-numero">
          <CampoCep aoAchar={(e) => { setAchado(e); setCliente('endereco', montarEndereco(e, numero)) }} />
          <label>Número<input value={numero} onChange={(e) => { setNumero(e.target.value); if (achado) setCliente('endereco', montarEndereco(achado, e.target.value)) }} placeholder="Ex.: 120" maxLength={20} /></label>
        </div>
        <label>Endereço do serviço<input value={doc.cliente.endereco} onChange={(e) => setCliente('endereco', e.target.value)} placeholder="Rua, número, bairro" /></label>
        {!achado && !doc.cliente.endereco && <small className="dica">Coloque o CEP e o app preenche a rua, o bairro e a cidade.</small>}
      </fieldset>

      {!recibo && (
        <button type="button" className="botao-catalogo botao-calc" onClick={() => setCalc(true)}>
          <span className="botao-catalogo-icone"><Icone nome="calculadora" /></span>
          <span><strong>Calcular meu preço e lucro</strong><small>Coloque seus gastos e veja quanto cobrar, quanto sobra e quanto guardar</small></span>
        </button>
      )}
      {calc && <FolhaCalculo docId={doc.id} totalAtual={total} materiaisDoc={materiaisDoc} aoAplicar={usarPreco} fechar={() => { setCalc(false); refazer((n) => n + 1) }} />}

      <button type="button" className="botao-catalogo botao-foto" onClick={() => setFoto(true)}>
        <span className="botao-catalogo-icone"><Icone nome="camera" /></span>
        <span><strong>Orçar por foto com IA <span className="selo-pro pequeno">PRO</span></strong><small>{pro ? 'Tire uma foto do serviço e a IA sugere itens e valores' : 'A IA olha a foto e monta o orçamento pra você'}</small></span>
      </button>
      {foto && <FolhaFoto aoColocar={daFoto} fechar={() => setFoto(false)} />}

      <button type="button" className="botao-catalogo botao-voz" onClick={() => setVoz(true)}>
        <span className="botao-catalogo-icone"><Icone nome="microfone" /></span>
        <span><strong>Falar o orçamento</strong><small>Fale os serviços e valores, o app preenche pra você</small></span>
      </button>
      {voz && <FolhaVoz aoColocar={daVoz} fechar={() => setVoz(false)} />}

      <button type="button" className={`botao-catalogo ${temCatalogo ? '' : 'vazio'}`} onClick={() => setFolha(true)}>
        <span className="botao-catalogo-icone"><Icone nome="catalogo" /></span>
        <span><strong>Puxar do meu catálogo</strong><small>{temCatalogo ? 'Toque nos serviços salvos e pronto' : 'Salve seus serviços e preços para não digitar de novo'}</small></span>
      </button>
      {folha && <FolhaCatalogo itensDoc={doc.itens} aoAdicionar={doCatalogo} fechar={() => setFolha(false)} />}

      <fieldset>
        <legend>Serviços (mão de obra)</legend>
        <div className="cabecalho-itens" aria-hidden="true"><span>Descrição</span><span>Qtd</span><span>Valor (R$)</span><span /></div>
        {linhas(false)}
        <button type="button" className="botao" onClick={() => addItem('servico')}>+ Adicionar serviço</button>
      </fieldset>

      <fieldset>
        <legend>Materiais e peças</legend>
        {temMaterial ? (
          <div className="cabecalho-itens" aria-hidden="true"><span>Descrição</span><span>Qtd</span><span>Valor (R$)</span><span /></div>
        ) : <p className="dica">Opcional. Separar material de mão de obra passa mais confiança ao cliente.</p>}
        {linhas(true)}
        <datalist id="servicos">{sugestoes.map((t) => <option key={t} value={t} />)}</datalist>
        <button type="button" className="botao" onClick={() => addItem('material')}>+ Adicionar material</button>
      </fieldset>

      <fieldset>
        <legend>Total</legend>
        <label className="curto">Desconto (R$)<CampoDinheiro valor={doc.desconto} mudar={(v) => set('desconto', v)} placeholder="0" /></label>
        <div className="total-ao-vivo">Total: <strong>{dinheiro(total)}</strong></div>
        {contaLucro?.atual && (
          <button type="button" className={`lucro-privado link ${contaLucro.atual.sobra < 0 ? 'ruim' : ''}`} onClick={() => setCalc(true)}>
            🔒 {contaLucro.atual.sobra < 0 ? 'Não paga seus gastos' : 'Lucro + reserva'}: <b>{dinheiro(contaLucro.atual.sobra)}</b> · só você vê
          </button>
        )}
      </fieldset>

      <fieldset>
        <legend>Detalhes</legend>
        <div className="duas-colunas">
          <label>Data<input type="date" value={doc.data} onChange={(e) => set('data', e.target.value)} /></label>
          {!recibo && <label>Validade (dias)<input value={doc.validadeDias} onChange={(e) => set('validadeDias', e.target.value)} inputMode="numeric" /></label>}
        </div>
        <label>{recibo ? 'Forma de pagamento' : 'Condições de pagamento'}<input value={doc.pagamento} onChange={(e) => set('pagamento', e.target.value)} /></label>
        {!recibo && <label>Prazo de execução<input value={doc.prazo || ''} onChange={(e) => set('prazo', e.target.value)} placeholder="Ex.: 1 dia" /></label>}
        <label>Garantia<input value={doc.garantia || ''} onChange={(e) => set('garantia', e.target.value)} placeholder="Ex.: 90 dias na instalação" /></label>
        <label>Observações<textarea value={doc.obs} onChange={(e) => set('obs', e.target.value)} rows="3" placeholder={recibo ? '' : 'Ex.: Ponto elétrico por conta do cliente.'} /></label>
      </fieldset>

      {erro && <p className="erro">{erro}</p>}
      {limite && (
        <div className="cartao aviso-limite">
          <strong>Você usou os orçamentos grátis deste mês. Sinal de que o trabalho está andando! 💪</strong>
          <p>Com o Pro você manda este e todos os próximos, sem limite. Sai a partir de {dinheiro(economiaAnual(PLANOS).porMes)} por mês, com 7 dias para desistir e receber o dinheiro de volta.</p>
          <a className="botao dourado grande" href="#/plano">Conhecer o Pro</a>
          <p className="dica">Prefere esperar? Os recibos continuam liberados e o limite grátis renova no dia 1º.</p>
        </div>
      )}
      <div className="barra-fixa">
        <button type="button" className="botao" onClick={() => history.back()}>Cancelar</button>
        <button className="botao principal" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar e ver'}</button>
      </div>
    </form>
  )
}

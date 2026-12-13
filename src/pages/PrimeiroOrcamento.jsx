import { useState } from 'react'
import { lerPerfil, salvarPerfil, salvarDoc, novoId, proximoNumero } from '../lib/dados.js'
import { dinheiro, hojeISO, totais, formatarTelefone } from '../lib/formato.js'
import BuscaModelos from '../components/BuscaModelos.jsx'
import { ir } from '../lib/navegar.js'
import { DIAS_TESTE } from '../lib/teste.js'
import CampoDinheiro from '../components/CampoDinheiro.jsx'

// Logo depois do cadastro: em vez de uma tela vazia, a pessoa já sai com o 1º orçamento pronto.
// 2 telas: (1) o que você faz + nome + WhatsApp, (2) orçamento de exemplo só pra trocar os valores.

// Cada profissão vem de src/lib/modelos.js (mais de 100, com busca).
// Os valores são só referência, pra mostrar como fica. A tela pede pra pessoa trocar pelos dela.
const deModelo = (mod) => ({ id: mod.id, icone: mod.icone, nome: mod.nome, profissao: mod.profissao, base: mod, itens: mod.itens })

export default function PrimeiroOrcamento() {
  const [passo, setPasso] = useState(1)
  const [prof, setProf] = useState(null)
  const [nome, setNome] = useState('')
  const [zap, setZap] = useState('')
  const [cliente, setCliente] = useState('')
  const [itens, setItens] = useState([])
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const [trocando, setTrocando] = useState(true)
  const escolher = (mod) => {
    const p = deModelo(mod)
    setProf(p); setItens(p.itens.map((i) => ({ ...i }))); setErro(''); setTrocando(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const mudarItem = (k, campo, v) => setItens((l) => l.map((i, j) => (j === k ? { ...i, [campo]: v } : i)))

  const continuar = (e) => {
    e.preventDefault()
    if (!prof) return setErro('Escolha o que você faz (procure na lista ou toque em "Outro serviço").')
    if (!nome.trim()) return setErro('Coloque seu nome ou o nome do seu negócio.')
    if (zap.replace(/\D/g, '').length < 10) return setErro('Coloque seu WhatsApp com DDD. É por ele que o cliente te responde.')
    setErro('')
    setPasso(2)
    window.scrollTo(0, 0)
  }

  const salvarPerfilAgora = () => salvarPerfil({ ...lerPerfil(), nome: nome.trim(), telefone: zap.trim(), profissao: lerPerfil().profissao || prof.profissao })

  const criar = async (e) => {
    e.preventDefault()
    const validos = itens.filter((i) => i.desc.trim())
    if (!validos.length) return setErro('Deixe pelo menos um item.')
    setSalvando(true); setErro('')
    try {
      await salvarPerfilAgora()
      const doc = {
        id: novoId(), tipo: 'orcamento', numero: proximoNumero(), data: hojeISO(), criadoEm: new Date().toISOString(),
        validadeDias: 15, cliente: { nome: cliente.trim() || 'Cliente', telefone: '', endereco: '' },
        itens: validos, desconto: '', pagamento: '50% no início e 50% na entrega, via Pix',
        garantia: prof.base.garantia || '', prazo: prof.base.prazo || '', obs: '', status: 'rascunho',
      }
      await salvarDoc(doc)
      ir(`/ver/${doc.id}`)
    } catch (err) {
      setErro(err.message)
      setSalvando(false)
    }
  }

  const pular = async () => {
    setSalvando(true)
    try { await salvarPerfilAgora(); ir('/novo') } catch (err) { setErro(err.message); setSalvando(false) }
  }

  if (passo === 1) return (
    <form onSubmit={continuar} className="formulario primeiro-orc">
      <span className="primeiro-passo">Passo 1 de 2</span>
      <h1>Vamos fazer seu 1º orçamento</h1>
      <p className="dica">Leva 1 minuto. A gente já deixa um exemplo pronto, você só troca os valores.</p>
      <fieldset>
        <legend>Você trabalha com</legend>
        {prof && !trocando ? (
          <div className="prof-escolhida">
            <span className="busca-icone" aria-hidden="true">{prof.icone}</span>
            <strong>{prof.nome}</strong>
            <button type="button" className="botao-link-simples" onClick={() => setTrocando(true)}>Trocar</button>
          </div>
        ) : (
          <BuscaModelos escolher={escolher} selecionado={prof?.id} />
        )}
      </fieldset>
      <fieldset>
        <label>Seu nome ou do seu negócio<input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: João Pinturas" autoComplete="organization" /></label>
        <label>Seu WhatsApp (com DDD)<input value={zap} onChange={(e) => setZap(e.target.value)} onBlur={() => setZap(formatarTelefone(zap))} placeholder="(51) 99999-1234" inputMode="tel" autoComplete="tel" /></label>
      </fieldset>
      {erro && <p className="erro">{erro}</p>}
      <button className="botao principal grande">Continuar</button>
    </form>
  )

  const { total } = totais({ itens })
  return (
    <form onSubmit={criar} className="formulario primeiro-orc">
      <span className="primeiro-passo">Passo 2 de 2</span>
      <h1>Seu orçamento</h1>
      <p className="dica">Os valores são só um exemplo. <strong>Troque pelos seus</strong> (ou deixe assim pra ver como fica).</p>
      <fieldset>
        <label>Pra quem é? (nome do cliente)<input value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Ex.: Dona Maria" autoComplete="off" /></label>
      </fieldset>
      <fieldset>
        <legend>O que vai no orçamento</legend>
        <ul className="itens-simples">
          {itens.map((i, k) => (
            <li key={k}>
              <input value={i.desc} onChange={(e) => mudarItem(k, 'desc', e.target.value)} aria-label="Descrição" />
              <div className="itens-simples-linha">
                <span className={`tag-tipo ${i.tipo}`}>{i.tipo === 'material' ? 'Material' : 'Mão de obra'}</span>
                {Number(i.qtd) > 1 && <span className="itens-simples-qtd">{i.qtd} ×</span>}
                <span className="itens-simples-rs">R$</span>
                <CampoDinheiro valor={i.valor} mudar={(v) => mudarItem(k, 'valor', v)} aria-label={`Valor de ${i.desc}`} />
                <button type="button" className="botao-link-simples" onClick={() => setItens((l) => l.filter((_, j) => j !== k))} aria-label="Tirar item">Tirar</button>
              </div>
            </li>
          ))}
        </ul>
        <div className="primeiro-total"><span>Total</span><strong>{dinheiro(total)}</strong></div>
      </fieldset>
      <p className="faixa-presente"><span aria-hidden="true">🎁</span><span>Mandou esse orçamento pro cliente (ou pra você mesmo), ganhou <strong>{DIAS_TESTE} dias de Pro grátis</strong>. Sem cartão.</span></p>
      {erro && <p className="erro">{erro}</p>}
      <button className="botao principal grande" disabled={salvando}>{salvando ? 'Montando...' : 'Pronto, ver como ficou'}</button>
      <div className="trocar-modo">
        <button type="button" className="botao-link-simples" onClick={() => setPasso(1)}>Voltar</button>
        <button type="button" className="botao-link-simples" onClick={pular} disabled={salvando}>Prefiro montar do zero</button>
      </div>
    </form>
  )
}


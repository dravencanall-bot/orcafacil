import { useEffect, useState } from 'react'
import Icone from './Icone.jsx'
import { nuvemAtiva } from '../lib/supabase.js'
import { minhaVitrine, vitrineLocal } from '../lib/vitrine.js'

let conferido = false

// Cartão na tela inicial: convida a criar a vitrine ou mostra as visitas dela.
export default function CartaoVitrine() {
  const [v, setV] = useState(vitrineLocal)
  const [escondido, setEscondido] = useState(() => { try { return localStorage.getItem('of_vitrine_depois') === '1' } catch { return false } })
  useEffect(() => {
    if (!nuvemAtiva || conferido) return
    conferido = true
    minhaVitrine().then(setV, () => {})
  }, [])
  if (!nuvemAtiva) return null

  if (v?.endereco) {
    return (
      <a href="#/vitrine" className="cartao-vitrine no-app surgir">
        <span className="cartao-vitrine-icone"><Icone nome="loja" tamanho={22} /></span>
        <span>
          <strong>Sua vitrine {v.publicada ? '' : '(escondida)'}</strong>
          <small>{v.visitas || 0} visita(s) · {v.pedidos || 0} pedido(s) de orçamento</small>
        </span>
        <Icone nome="avancar" />
      </a>
    )
  }
  if (escondido) return null
  return (
    <div className="convite-vitrine surgir">
      <span className="selo-novo">NOVO</span>
      <strong>🏪 Crie a vitrine da sua empresa</strong>
      <p>Uma página com fotos dos seus trabalhos (antes e depois), seus serviços e um botão de pedir orçamento no WhatsApp. Pra mandar pros clientes e pôr no Instagram.</p>
      <div className="acoes-linha">
        <a className="botao principal" href="#/vitrine">Criar minha vitrine</a>
        <a className="botao" href="#/vitrine-exemplo" target="_blank" rel="noreferrer">Ver exemplo</a>
      </div>
      <button className="botao-link-simples" onClick={() => { try { localStorage.setItem('of_vitrine_depois', '1') } catch { /* */ } setEscondido(true) }}>Agora não</button>
    </div>
  )
}

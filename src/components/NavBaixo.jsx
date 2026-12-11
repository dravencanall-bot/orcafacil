import { useState } from 'react'
import { listarDocs } from '../lib/dados.js'
import { paraCobrar } from '../lib/cobranca.js'
import Icone from './Icone.jsx'

// Menu fixo embaixo, do jeito dos apps de celular.
export default function NavBaixo({ pagina }) {
  const [menu, setMenu] = useState(false)
  // A bolinha conta só quem precisa de lembrete hoje (atrasado, vence hoje ou sem resposta).
  const { hoje: pendentes } = paraCobrar(listarDocs())
  const ativo = (p) => (p.includes(pagina || '') ? 'ativo' : '')

  return (
    <>
      {menu && (
        <div className="menu-novo-fundo" onClick={() => setMenu(false)}>
          <div className="menu-novo" onClick={(e) => e.stopPropagation()}>
            <a href="#/conversa" className="menu-novo-opcao" onClick={() => setMenu(false)}>
              <span className="menu-novo-icone roxo"><Icone nome="microfone" tamanho={26} /></span>
              <span><strong>Fala que eu monto</strong><small>Conte o serviço e o app faz o orçamento</small></span>
            </a>
            <a href="#/novo" className="menu-novo-opcao" onClick={() => setMenu(false)}>
              <span className="menu-novo-icone verde"><Icone nome="orcamento" tamanho={26} /></span>
              <span><strong>Digitar orçamento</strong><small>Preencher campo por campo</small></span>
            </a>
            <a href="#/novo/recibo" className="menu-novo-opcao" onClick={() => setMenu(false)}>
              <span className="menu-novo-icone azul"><Icone nome="recibo" tamanho={26} /></span>
              <span><strong>Novo recibo</strong><small>Comprovante de que você recebeu</small></span>
            </a>
            <a href="#/catalogo" className="menu-novo-opcao" onClick={() => setMenu(false)}>
              <span className="menu-novo-icone laranja"><Icone nome="catalogo" tamanho={26} /></span>
              <span><strong>Meus serviços</strong><small>Seus preços salvos (catálogo)</small></span>
            </a>
          </div>
        </div>
      )}
      <nav className="nav-baixo nao-imprimir" aria-label="Menu principal">
        <a href="#/" className={ativo(['', 'inicio'])}><Icone nome="inicio" /><span>Início</span></a>
        <a href="#/cobrar" className={ativo(['cobrar'])}>
          <span className="com-badge"><Icone nome="cobrar" />{pendentes > 0 && <b className="badge">{pendentes > 9 ? '9+' : pendentes}</b>}</span>
          <span>Cobrar</span>
        </a>
        <button className={`nav-mais ${menu ? 'aberto' : ''}`} onClick={() => setMenu(!menu)} aria-label="Criar novo" aria-expanded={menu}>
          <Icone nome="mais" tamanho={30} />
        </button>
        <a href="#/conversa" className={`nav-falar ${ativo(['conversa'])}`}><span className="nav-falar-icone"><Icone nome="microfone" /></span><span>Falar</span></a>
        <a href="#/resumo" className={ativo(['resumo'])}><Icone nome="resumo" /><span>Resumo</span></a>
      </nav>
    </>
  )
}

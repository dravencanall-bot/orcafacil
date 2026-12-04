import { useEffect, useState } from 'react'
import Icone from '../components/Icone.jsx'
import { linkWhatsApp } from '../lib/formato.js'
import { avisar } from '../lib/avisos.js'
import { nuvemAtiva } from '../lib/supabase.js'
import { minhasIndicacoes, linkConvite, mensagemConvite, DIAS_QUEM_CHEGA, DIAS_QUEM_INDICA } from '../lib/indicacao.js'

// Tela "Indique e ganhe": o link da pessoa, botão de mandar no WhatsApp e quantos vieram por ela.
export default function Indicar() {
  const [info, setInfo] = useState(undefined) // undefined = carregando, null = indisponível
  useEffect(() => { minhasIndicacoes().then(setInfo, () => setInfo(null)) }, [])

  const link = linkConvite(info?.codigo)
  const msg = mensagemConvite(link)

  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado!') } catch { avisar('Não deu para copiar. Segure no link e copie.', { tipo: 'erro' }) }
  }
  const compartilhar = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'OrçaFechou', text: msg }); return } catch { return } }
    copiar()
  }

  return (
    <section className="pagina indicar">
      <a href="#/" className="voltar-topo"><Icone nome="voltar" tamanho={18} /> Início</a>
      <div className="indicar-topo">
        <span className="indicar-presente" aria-hidden="true">🎁</span>
        <h1>Indique e ganhe 1 mês de Pro</h1>
        <p>Conhece outro profissional? Mande o seu link. Cada pessoa que criar a conta por ele e assinar o Pro te dá <strong>{DIAS_QUEM_INDICA} dias de Pro grátis</strong>.</p>
      </div>

      <ol className="indicar-passos">
        <li><span>1</span><div><strong>Mande seu link</strong><small>Pelo WhatsApp, num grupo ou pessoalmente.</small></div></li>
        <li><span>2</span><div><strong>A pessoa cria a conta</strong><small>E já ganha {DIAS_QUEM_CHEGA} dias de Pro para testar tudo.</small></div></li>
        <li><span>3</span><div><strong>Ela assina o Pro, você ganha</strong><small>+{DIAS_QUEM_INDICA} dias no seu Pro, automático. Sem limite de indicações.</small></div></li>
      </ol>

      {!nuvemAtiva || info === null ? (
        <p className="dica">O indique e ganhe ainda está sendo ligado. Volte daqui a pouco.</p>
      ) : (
        <>
          <div className="cartao indicar-link">
            <small>Seu link</small>
            <button className="indicar-url" onClick={copiar} disabled={info === undefined}>
              {info === undefined ? 'Carregando...' : link.replace(/^https?:\/\//, '')}
              <Icone nome="link" tamanho={18} />
            </button>
          </div>
          <a className={`botao whatsapp grande ${info === undefined ? 'desligado' : ''}`} href={linkWhatsApp('', msg)} target="_blank" rel="noreferrer">
            <Icone nome="zap" /> Mandar no WhatsApp
          </a>
          <div className="acoes-linha">
            <button className="botao" onClick={copiar} disabled={info === undefined}>Copiar link</button>
            <button className="botao" onClick={compartilhar} disabled={info === undefined}><Icone nome="compartilhar" tamanho={18} /> Outros apps</button>
          </div>

          {info && (
            <div className="indicar-numeros">
              <div><strong>{info.cadastros || 0}</strong><small>criaram conta</small></div>
              <div><strong>{info.pagaram || 0}</strong><small>assinaram o Pro</small></div>
              <div><strong>{(info.pagaram || 0) * DIAS_QUEM_INDICA}</strong><small>dias de Pro ganhos</small></div>
            </div>
          )}
        </>
      )}

      <p className="dica indicar-dica">
        Dica: todo orçamento que você manda no plano grátis já leva o seu link no rodapé (“Feito com OrçaFechou”). Se o seu cliente for profissional, ele pode chegar por ali também.
      </p>
    </section>
  )
}

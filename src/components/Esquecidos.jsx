import { useState } from 'react'
import { lerPerfil, salvarDoc, linkPublico, comStatus } from '../lib/dados.js'
import { dinheiro, linkWhatsApp, totais } from '../lib/formato.js'
import { esquecidos, mensagemLembrete, lembreteGratisDisponivel, usarLembreteGratis, DIAS_ESQUECIDO } from '../lib/cobranca.js'
import { avisar, tempoAtras } from '../lib/avisos.js'
import Icone from './Icone.jsx'

const diasTexto = (n) => (n === 1 ? 'há 1 dia' : `há ${n} dias`)

// "Orçamentos esquecidos": dinheiro parado esperando resposta, com o lembrete pronto no WhatsApp.
// Grátis: vê tudo e manda 1 lembrete por mês. Pro: lembra quantos quiser.
export default function Esquecidos({ docs, pro, mapa, aoMudar }) {
  const [aberto, setAberto] = useState(false)
  const [, setVersao] = useState(0)
  const { lista, total } = esquecidos(docs)
  if (!lista.length) return null
  const perfil = lerPerfil()
  const gratisLivre = lembreteGratisDisponivel()
  const mostrar = aberto ? lista : lista.slice(0, 3)

  const salvar = async (novo) => { try { await salvarDoc(novo) } catch (e) { avisar(e.message, { tipo: 'erro' }) } aoMudar() }

  const lembrar = async (d) => {
    if (!pro && !lembreteGratisDisponivel()) { location.hash = '/plano'; return }
    window.open(linkWhatsApp(d.cliente?.telefone, mensagemLembrete(d, perfil, linkPublico(d, perfil))), '_blank')
    if (!pro) { usarLembreteGratis(); setVersao((v) => v + 1) }
    await salvar({ ...d, cobradoEm: new Date().toISOString(), cobrancas: (d.cobrancas || 0) + 1 })
  }
  const fechou = async (d) => { await salvar(comStatus(d, 'aprovado')); avisar('Fechou! 🤝 Bom trabalho.') }
  const naoQuis = async (d) => { await salvar(comStatus(d, 'recusado')); avisar('Anotado. Bola pra frente!') }

  return (
    <div className="esquecidos surgir">
      <div className="esq-topo">
        <span className="esq-icone" aria-hidden="true">😴</span>
        <div>
          <strong>{dinheiro(total)} parados</strong>
          <small>{lista.length === 1 ? '1 orçamento esquecido' : `${lista.length} orçamentos esquecidos`}: mandou há {DIAS_ESQUECIDO}+ dias e o cliente não respondeu</small>
        </div>
      </div>
      <ul className="esq-lista">
        {mostrar.map((c) => {
          const d = c.doc
          const visto = pro && mapa[d.id]
          const podeMandar = pro || gratisLivre
          return (
            <li key={d.id}>
              <a href={`#/ver/${d.id}`} className="esq-linha">
                <span>
                  <strong>{d.cliente?.nome || 'Sem nome'}</strong>
                  <small>
                    enviado {diasTexto(c.dias)}
                    {d.cobradoEm ? ` · lembrado ${tempoAtras(d.cobradoEm)}` : ''}
                    {visto ? ` · 👀 abriu ${tempoAtras(visto.ultima)}` : ''}
                  </small>
                </span>
                <strong className="esq-valor">{dinheiro(totais(d).total)}</strong>
              </a>
              <div className="esq-acoes">
                {!c.hoje ? <span className="esq-espera">✓ Lembrado. Espere a resposta</span>
                  : podeMandar ? <button className="botao whatsapp pequeno" onClick={() => lembrar(d)}>Mandar lembrete</button>
                    : <a className="botao dourado pequeno" href="#/plano"><Icone nome="cadeado" tamanho={14} /> Lembrar (Pro)</a>}
                <button className="esq-mini" onClick={() => fechou(d)}>Fechou ✓</button>
                <button className="esq-mini" onClick={() => naoQuis(d)}>Não quis</button>
              </div>
            </li>
          )
        })}
      </ul>
      {lista.length > 3 && (
        <button className="botao-link-simples esq-mais" onClick={() => setAberto(!aberto)}>{aberto ? 'Mostrar menos' : `Ver todos (${lista.length})`}</button>
      )}
      {!pro && (
        <p className="esq-pro">
          {gratisLivre ? 'No grátis você manda 1 lembrete por mês.' : 'Você já usou o lembrete grátis deste mês.'}{' '}
          <a href="#/plano">Com o Pro, lembre todos e saiba quem abriu →</a>
        </p>
      )}
    </div>
  )
}

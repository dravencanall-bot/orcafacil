import { useMemo, useState } from 'react'
import { clientesSalvos, buscarClientes, arrumarTelefone, temAgenda, escolherDaAgenda } from '../lib/clientes.js'
import Icone from './Icone.jsx'

// Nome + WhatsApp do cliente, sem precisar sair do app pra caçar o número:
// sugere clientes que já apareceram em orçamentos, abre a agenda (Android) e cola número de qualquer jeito.
export default function CamposCliente({ cliente, setCliente, autoFocus }) {
  const lista = useMemo(() => clientesSalvos(), [])
  const [aberto, setAberto] = useState(false)
  const [aviso, setAviso] = useState('')
  const agenda = useMemo(() => temAgenda(), [])
  const podeColar = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  const nome = cliente.nome || ''
  const achados = nome.trim().length >= 2 ? buscarClientes(nome, lista) : []
  const recentes = !nome.trim() ? lista.slice(0, 4) : []
  const mostrar = aberto && (achados.length > 0 || recentes.length > 0)

  const usar = (c) => {
    setCliente('nome', c.nome)
    if (c.telefone) setCliente('telefone', c.telefone)
    if (c.endereco && !cliente.endereco) setCliente('endereco', c.endereco)
    setAberto(false)
    setAviso(c.telefone ? `✓ ${c.nome} com o WhatsApp de antes` : '')
  }

  const daAgenda = async () => {
    setAviso('')
    try {
      const c = await escolherDaAgenda()
      if (!c) return
      if (c.nome) setCliente('nome', c.nome)
      if (c.telefone) setCliente('telefone', c.telefone)
      setAviso(c.telefone ? `✓ ${c.nome || 'Contato'} puxado da agenda` : 'Esse contato não tem número salvo.')
    } catch { setAviso('Não deu pra abrir a agenda. Digite ou cole o número.') }
  }

  const colar = async () => {
    setAviso('')
    try {
      const txt = await navigator.clipboard.readText()
      const t = arrumarTelefone(txt)
      if (t) { setCliente('telefone', t); setAviso('✓ Número colado') }
      else setAviso('O que você copiou não parece um número. No WhatsApp, abra o contato e copie o número.')
    } catch { setAviso('O celular não deixou colar. Segure o dedo no campo e toque em "Colar".') }
  }

  // Colou segurando o dedo no campo: arruma o +55, espaço e traço sozinho.
  const aoColarNoCampo = (e) => {
    const t = arrumarTelefone(e.clipboardData?.getData('text') || '')
    if (t) { e.preventDefault(); setCliente('telefone', t) }
  }

  return (
    <>
      <div className="cliente-busca">
        <label className="campo-grande">Nome do cliente
          <input value={nome} onChange={(e) => { setCliente('nome', e.target.value); setAberto(true); setAviso('') }}
            onFocus={() => setAberto(true)} onBlur={() => setTimeout(() => setAberto(false), 150)}
            placeholder={lista.length ? 'Digite e o app procura' : 'Ex.: Dona Maria'} autoFocus={autoFocus} autoComplete="off" enterKeyHint="next" />
        </label>
        {mostrar && (
          <div className="cliente-sugestoes" role="listbox">
            {recentes.length > 0 && <small className="cliente-sugestoes-titulo">Clientes recentes</small>}
            {(achados.length ? achados : recentes).map((c) => (
              <button type="button" key={c.nome} className="cliente-sugestao" onMouseDown={(e) => e.preventDefault()} onClick={() => usar(c)}>
                <span className="cliente-sugestao-icone"><Icone nome="pessoa" tamanho={18} /></span>
                <span><strong>{c.nome}</strong><small>{c.telefone || 'sem WhatsApp salvo'}</small></span>
              </button>
            ))}
          </div>
        )}
      </div>
      <label className="campo-grande">WhatsApp do cliente <small>(opcional)</small>
        <input value={cliente.telefone || ''} onChange={(e) => setCliente('telefone', e.target.value)} onPaste={aoColarNoCampo}
          placeholder="(51) 98888-7777" inputMode="tel" autoComplete="off" />
      </label>
      {(agenda || podeColar) && (
        <div className="cliente-atalhos">
          {agenda && <button type="button" className="chip" onClick={daAgenda}><Icone nome="pessoa" tamanho={16} /> Buscar nos contatos</button>}
          {podeColar && <button type="button" className="chip" onClick={colar}><Icone nome="zap" tamanho={16} /> Colar número</button>}
        </div>
      )}
      {aviso && <small className={aviso.startsWith('✓') ? 'aviso-ok cliente-aviso' : 'dica cliente-aviso'}>{aviso}</small>}
    </>
  )
}

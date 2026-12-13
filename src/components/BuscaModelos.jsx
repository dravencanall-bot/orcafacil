import { useState } from 'react'
import { MODELOS, buscarModelos } from '../lib/modelos.js'

// Lista de profissões com busca: digita "bolo", "unha", "eletrica" (com ou sem acento) e acha.
// Sem nada digitado: as mais usadas em cima e todas em ordem alfabética embaixo.
export default function BuscaModelos({ escolher, selecionado, mostrarDestaques = true }) {
  const [texto, setTexto] = useState('')
  const lista = buscarModelos(texto)
  const buscando = texto.trim().length > 0
  const destaques = MODELOS.filter((m) => m.destaque)

  return (
    <div className="busca-modelos">
      <label className="busca-campo">
        <span aria-hidden="true">🔍</span>
        <input
          type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder="Procure: pintor, bolo, unha, frete..." aria-label="Procurar profissão"
          autoComplete="off" autoCorrect="off" spellCheck="false" enterKeyHint="search"
        />
        {buscando && <button type="button" className="busca-limpar" onClick={() => setTexto('')} aria-label="Limpar busca">✕</button>}
      </label>

      {!buscando && mostrarDestaques && (
        <>
          <span className="busca-titulo">Mais usados</span>
          <div className="busca-destaques">
            {destaques.map((m) => (
              <button type="button" key={m.id} className={`busca-destaque ${selecionado === m.id ? 'ativa' : ''}`} onClick={() => escolher(m)} aria-pressed={selecionado === m.id}>
                <span aria-hidden="true">{m.icone}</span>{m.nome.replace(/[:/].*/, '').trim()}
              </button>
            ))}
          </div>
          <span className="busca-titulo">Todas de A a Z ({MODELOS.length})</span>
        </>
      )}
      {buscando && <span className="busca-titulo">{lista.length ? `${lista.length} encontrada${lista.length > 1 ? 's' : ''}` : 'Nada encontrado'}</span>}

      {lista.length > 0 ? (
        <ul className="busca-lista">
          {lista.map((m) => (
            <li key={m.id}>
              <button type="button" className={selecionado === m.id ? 'ativa' : ''} onClick={() => escolher(m)} aria-pressed={selecionado === m.id}>
                <span className="busca-icone" aria-hidden="true">{m.icone}</span>
                <span className="busca-nome">{m.nome}</span>
                <span className="busca-seta" aria-hidden="true">{selecionado === m.id ? '✓' : '›'}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="busca-vazio">
          <p>Não achei “{texto.trim()}”. Tente outra palavra (ex.: o serviço que você faz) ou use o modelo geral:</p>
          <button type="button" className="botao" onClick={() => escolher(MODELOS.find((m) => m.id === 'outro'))}>🔧 Outro serviço</button>
        </div>
      )}
    </div>
  )
}

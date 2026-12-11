import CampoDinheiro from './CampoDinheiro.jsx'

// Campo de número com rótulo à esquerda e caixinha à direita (R$, h, km, %).
export function Campo({ rotulo, valor, mudar, dica, sufixo = 'R$', placeholder = '0' }) {
  return (
    <label className="calc-campo">
      <span>{rotulo}{dica && <small>{dica}</small>}</span>
      <span className="calc-entrada">
        {sufixo === 'R$' && <em>R$</em>}
        {sufixo === 'R$'
          ? <CampoDinheiro valor={valor} mudar={mudar} placeholder={placeholder} />
          : <input value={valor} onChange={(e) => mudar(e.target.value)} inputMode="decimal" placeholder={placeholder} />}
        {sufixo !== 'R$' && <em>{sufixo}</em>}
      </span>
    </label>
  )
}

// Botões grandes de escolha rápida (um toque).
export function Escolha({ opcoes, valor, escolher, rotulo }) {
  return (
    <div className="escolha" role="group" aria-label={rotulo}>
      {opcoes.map((o) => {
        const [v, txt] = Array.isArray(o) ? o : [o, o]
        return (
          <button type="button" key={String(v)} className={`escolha-botao ${String(valor) === String(v) ? 'ativo' : ''}`} onClick={() => escolher(v)}>
            {txt}
          </button>
        )
      })}
    </div>
  )
}

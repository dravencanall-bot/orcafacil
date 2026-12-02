import { createPortal } from 'react-dom'
import { useState } from 'react'
import { calcular, calcVazia, guardarCalc, lerCalc } from '../lib/calculo.js'
import { dinheiro } from '../lib/formato.js'
import CampoDinheiro from './CampoDinheiro.jsx'

function Campo({ rotulo, valor, mudar, dica, sufixo = 'R$' }) {
  return (
    <label className="calc-campo">
      <span>{rotulo}{dica && <small>{dica}</small>}</span>
      <span className="calc-entrada">
        {sufixo === 'R$' && <em>R$</em>}
        {sufixo === 'R$'
          ? <CampoDinheiro valor={valor} mudar={mudar} placeholder="0" />
          : <input value={valor} onChange={(e) => mudar(e.target.value)} inputMode="decimal" placeholder="0" />}
        {sufixo !== 'R$' && <em>{sufixo}</em>}
      </span>
    </label>
  )
}

// Gaveta "Calcular meu preço": gastos + lucro + reserva = preço sugerido. Só o profissional vê.
export default function FolhaCalculo({ docId, totalAtual, materiaisDoc, aoAplicar, fechar }) {
  const [c, setC] = useState(() => lerCalc(docId) || { ...calcVazia(), material: materiaisDoc > 0 ? String(materiaisDoc).replace('.', ',') : '' })
  const [erro, setErro] = useState('')
  const set = (k) => (v) => { const novo = { ...c, [k]: v }; setC(novo); guardarCalc(docId, novo) }
  const r = calcular(c, totalAtual)

  const aplicar = () => {
    try { aoAplicar(r.preco); fechar() } catch (e) { setErro(e.message) }
  }

  return createPortal(
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha folha-calc" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Calcular meu preço">
        <div className="folha-alca" />
        <div className="folha-topo">
          <h2>🧮 Calcular meu preço</h2>
          <button type="button" className="botao" onClick={fechar}>Fechar</button>
        </div>
        <p className="calc-privado">🔒 Só você vê estes números. Não aparecem pro cliente.</p>

        <div className="calc-rolagem">
          <h3>1. Quanto você vai gastar</h3>
          <Campo rotulo="Material e peças" dica="o que você paga na loja" valor={c.material} mudar={set('material')} />
          <div className="calc-dupla">
            <Campo rotulo="Horas de trabalho" valor={c.horas} mudar={set('horas')} sufixo="h" />
            <Campo rotulo="Sua hora vale" valor={c.valorHora} mudar={set('valorHora')} />
          </div>
          <Campo rotulo="Ajudante" dica="diária de quem vai junto" valor={c.ajudante} mudar={set('ajudante')} />
          <Campo rotulo="Deslocamento" dica="gasolina, passagem, estacionamento" valor={c.deslocamento} mudar={set('deslocamento')} />
          <Campo rotulo="Outros gastos" dica="aluguel de ferramenta, taxa, etc." valor={c.outros} mudar={set('outros')} />

          <h3>2. Quanto quer que sobre</h3>
          <div className="calc-dupla">
            <Campo rotulo="Lucro" valor={c.lucro} mudar={set('lucro')} sufixo="%" />
            <Campo rotulo="Reserva" dica="pro futuro" valor={c.reserva} mudar={set('reserva')} sufixo="%" />
          </div>
          <p className="dica pequena">É a porcentagem do valor que o cliente paga. Ex.: 20% de lucro num serviço de R$ 1.000 = R$ 200 limpos.</p>
          {r.maisDe90 && <p className="erro">Lucro + reserva não podem passar de 90%.</p>}

          <h3>3. Resultado</h3>
          {r.custo > 0 ? (
            <div className="calc-resultado">
              <div className="calc-preco"><span>Cobre</span><strong>{dinheiro(r.preco)}</strong></div>
              <ul>
                <li><span>Você gasta</span><b>{dinheiro(r.gastos)}</b></li>
                {r.trabalho > 0 && <li><span>Seu trabalho (horas)</span><b>{dinheiro(r.trabalho)}</b></li>}
                <li className="bom"><span>Lucro (sobra pra você)</span><b>{dinheiro(r.lucro)}</b></li>
                <li className="guardar"><span>Guardar na reserva</span><b>{dinheiro(r.reserva)}</b></li>
              </ul>
              {r.atual && (
                <p className={`calc-atual ${r.atual.sobra < 0 ? 'ruim' : ''}`}>
                  {r.atual.sobra < 0
                    ? <>⚠️ O preço de agora ({dinheiro(r.atual.preco)}) não paga seus gastos e suas horas. <b>Faltam {dinheiro(-r.atual.sobra)}</b>.</>
                    : <>Com o preço de agora ({dinheiro(r.atual.preco)}) sobram <b>{dinheiro(r.atual.sobra)}</b> de lucro + reserva ({Math.round(r.atual.pct)}% do valor).</>}
                </p>
              )}
            </div>
          ) : <p className="dica">Preencha pelo menos um gasto ou as horas de trabalho.</p>}
          {erro && <p className="erro">{erro}</p>}
        </div>

        <div className="folha-rodape">
          <button type="button" className="botao principal grande" disabled={!r.preco || r.maisDe90} onClick={aplicar}>
            {r.preco ? `Usar ${dinheiro(r.preco)} no orçamento` : 'Usar no orçamento'}
          </button>
          <small className="dica">Os materiais ficam como estão. O app ajusta o valor dos serviços.</small>
        </div>
      </div>
    </div>
  , document.body)
}

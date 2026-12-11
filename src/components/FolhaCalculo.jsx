import { createPortal } from 'react-dom'
import { useState } from 'react'
import { guardarCalc, lerCalc } from '../lib/calculo.js'
import { calcularServico, lerCustos, normalizarServico, resumoCustos, servicoVazio, usaVeiculo, TIPOS_VEICULO } from '../lib/custos.js'
import { dinheiro, lerNumero } from '../lib/formato.js'
import { Campo, Escolha } from './CampoCusto.jsx'
import MeusCustos from '../pages/MeusCustos.jsx'

const reais = (v) => dinheiro(Math.round(v * 100) / 100)
const txt = (v) => (v > 0 ? String(Math.round(v * 100) / 100).replace('.', ',') : '')

// Os 3 preços: mínimo (sem lucro), bom e máximo. O profissional escolhe um.
export function TresPrecos({ conta, escolhido, escolher }) {
  if (!(conta.custo > 0)) return null
  const opcoes = [
    { id: 'minimo', nome: 'Mínimo', valor: conta.minimo, info: 'Abaixo disso é prejuízo', cls: 'minimo' },
    { id: 'bom', nome: 'Bom', valor: conta.bom, info: `${conta.lucroBom}% de lucro · sobra ${reais(conta.bom - conta.custo)}`, cls: 'bom', selo: 'Indicado' },
    { id: 'maximo', nome: 'Máximo', valor: conta.maximo, info: `${conta.lucroMax}% de lucro · sobra ${reais(conta.maximo - conta.custo)}`, cls: 'maximo' },
  ]
  return (
    <div className="tres-precos" role="radiogroup" aria-label="Escolha o preço">
      {opcoes.map((o) => (
        <button type="button" role="radio" aria-checked={escolhido === o.id} key={o.id}
          className={`preco-opcao ${o.cls} ${escolhido === o.id ? 'ativo' : ''}`} onClick={() => escolher(o.id, o.valor)}>
          <span className="preco-nome">{o.nome}{o.selo && <em>{o.selo}</em>}</span>
          <strong>{dinheiro(o.valor)}</strong>
          <small>{o.info}</small>
        </button>
      ))}
    </div>
  )
}

// Perguntas do serviço (material, tempo, onde, ajudante, outros). Usado aqui e no chat.
export function PerguntasServico({ s, set, custos }) {
  const veic = usaVeiculo(custos)
  return (
    <>
      <Campo rotulo="Material e peças" dica="o que você paga na loja" valor={s.material} mudar={set('material')} />
      <div className="calc-tempo">
        <Campo rotulo="Quanto tempo leva?" valor={s.tempo} mudar={set('tempo')} sufixo={s.unidade === 'dias' ? 'dias' : 'h'} />
        <Escolha rotulo="Horas ou dias" opcoes={[['horas', 'Horas'], ['dias', 'Dias']]} valor={s.unidade} escolher={set('unidade')} />
      </div>
      {!custos.feito && <Campo rotulo="Sua hora vale" valor={s.valorHora} mudar={set('valorHora')} />}

      <span className="rotulo-escolha">Onde é o serviço?</span>
      <Escolha rotulo="Onde é o serviço" opcoes={[['cliente', 'Na casa do cliente'], ['oficina', 'Na minha oficina']]} valor={s.onde} escolher={set('onde')} />
      {s.onde === 'cliente' && (veic ? (
        <>
          <div className="calc-dupla">
            <Campo rotulo="Distância" dica="só a ida" valor={s.km} mudar={set('km')} sufixo="km" />
            <Campo rotulo="Quantas idas?" valor={s.idas} mudar={set('idas')} sufixo="x" placeholder="1" />
          </div>
          {custos.veiculos.length > 1 && (
            <Escolha rotulo="Veículo" opcoes={custos.veiculos.map((v, i) => [i, TIPOS_VEICULO.find((t) => t.id === v.tipo)?.nome || `Veículo ${i + 1}`])}
              valor={s.veiculo || 0} escolher={set('veiculo')} />
          )}
        </>
      ) : (
        <Campo rotulo="Gasto pra ir até lá" dica="gasolina ou passagem, ida e volta" valor={s.deslocamento} mudar={set('deslocamento')} />
      ))}
      {lerNumero(custos.diaria) > 0 && (
        <label className="calc-check">
          <input type="checkbox" checked={!!s.ajudante} onChange={(e) => set('ajudante')(e.target.checked)} />
          <span>Vou levar ajudante <small>({dinheiro(lerNumero(custos.diaria))} por dia)</small></span>
        </label>
      )}
      <Campo rotulo="Outros gastos deste serviço" dica="aluguel de máquina, taxa, estacionamento" valor={s.outros} mudar={set('outros')} />
    </>
  )
}

// Gaveta "Quanto cobrar?": usa os "Meus custos" e mostra mínimo, bom e máximo.
export default function FolhaCalculo({ docId, totalAtual, materiaisDoc, aoAplicar, fechar }) {
  const [custos, setCustos] = useState(lerCustos)
  const [abrirCustos, setAbrirCustos] = useState(false)
  const [s, setS] = useState(() => {
    const salvo = lerCalc(docId)
    if (salvo) return normalizarServico(salvo)
    return { ...servicoVazio(), material: txt(materiaisDoc) }
  })
  const [escolhido, setEscolhido] = useState('bom')
  const [verConta, setVerConta] = useState(false)
  const [erro, setErro] = useState('')
  const set = (k) => (v) => { const novo = { ...s, [k]: v }; setS(novo); guardarCalc(docId, novo) }
  const conta = calcularServico(custos, s, totalAtual)
  const hora = custos.feito ? resumoCustos(custos).horaCheia : 0
  const preco = { minimo: conta.minimo, bom: conta.bom, maximo: conta.maximo }[escolhido] || 0

  const aplicar = () => {
    try { aoAplicar(preco); fechar() } catch (e) { setErro(e.message) }
  }

  if (abrirCustos) {
    return createPortal(
      <div className="tela-cheia">
        <MeusCustos naFolha aoTerminar={() => { setCustos(lerCustos()); setAbrirCustos(false) }} />
      </div>
    , document.body)
  }

  return createPortal(
    <div className="folha-fundo" onClick={fechar}>
      <div className="folha folha-calc" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Quanto cobrar">
        <div className="folha-alca" />
        <div className="folha-topo">
          <h2>🧮 Quanto cobrar?</h2>
          <button type="button" className="botao" onClick={fechar}>Fechar</button>
        </div>

        <div className="calc-rolagem">
          {custos.feito ? (
            <p className="calc-custos-ok">Sua hora custa <b>{reais(hora)}</b> · <button type="button" className="botao-link-simples" onClick={() => setAbrirCustos(true)}>mudar meus custos</button></p>
          ) : (
            <button type="button" className="calc-custos-convite" onClick={() => setAbrirCustos(true)}>
              <strong>Preencha "Meus custos" uma vez só</strong>
              <small>Uns 3 minutos. Depois o app já sabe quanto vale sua hora, seus gastos do mês e do carro, em todo orçamento.</small>
              <span>Preencher agora →</span>
            </button>
          )}

          <h3>Sobre este serviço</h3>
          <PerguntasServico s={s} set={set} custos={custos} />

          <h3>Escolha o preço</h3>
          {conta.custo > 0 ? (
            <>
              <TresPrecos conta={conta} escolhido={escolhido} escolher={setEscolhido} />
              {conta.atual && (
                <p className={`calc-atual ${conta.atual.preco < conta.minimo ? 'ruim' : ''}`}>
                  {conta.atual.preco < conta.minimo
                    ? <>⚠️ O preço de agora ({dinheiro(conta.atual.preco)}) está <b>abaixo do mínimo</b>. Você perde {reais(-conta.atual.sobra)}.</>
                    : <>Com o preço de agora ({dinheiro(conta.atual.preco)}) sobram <b>{reais(conta.atual.sobra)}</b> de lucro ({Math.round(conta.atual.pct)}%).</>}
                </p>
              )}
              <button type="button" className="botao-link-simples" onClick={() => setVerConta(!verConta)}>{verConta ? 'Esconder a conta' : 'Ver a conta'}</button>
              {verConta && (
                <ul className="calc-detalhe">
                  {conta.material > 0 && <li><span>Material</span><b>{reais(conta.material)}</b></li>}
                  {conta.trabalho > 0 && <li><span>Seu trabalho ({String(Math.round(conta.horas * 10) / 10).replace('.', ',')} h)</span><b>{reais(conta.trabalho)}</b></li>}
                  {conta.fixos > 0 && <li><span>Gastos do mês (aluguel, luz, carro...)</span><b>{reais(conta.fixos)}</b></li>}
                  {conta.deslocamento > 0 && <li><span>Deslocamento{conta.kmTotal ? ` (${conta.kmTotal} km)` : ''}</span><b>{reais(conta.deslocamento)}</b></li>}
                  {conta.ajudante > 0 && <li><span>Ajudante ({conta.dias} {conta.dias === 1 ? 'dia' : 'dias'})</span><b>{reais(conta.ajudante)}</b></li>}
                  {conta.outros > 0 && <li><span>Outros</span><b>{reais(conta.outros)}</b></li>}
                  <li className="total"><span>Custo total (= mínimo)</span><b>{reais(conta.custo)}</b></li>
                </ul>
              )}
            </>
          ) : <p className="dica">Coloque o material ou o tempo de serviço que o app mostra os preços.</p>}
          <p className="calc-privado">🔒 Só você vê estes números. Não aparecem pro cliente.</p>
          {erro && <p className="erro">{erro}</p>}
        </div>

        <div className="folha-rodape">
          <button type="button" className="botao principal grande" disabled={!preco} onClick={aplicar}>
            {preco ? `Usar ${dinheiro(preco)} no orçamento` : 'Usar no orçamento'}
          </button>
          <small className="dica">Os materiais ficam como estão. O app ajusta o valor da mão de obra.</small>
        </div>
      </div>
    </div>
  , document.body)
}

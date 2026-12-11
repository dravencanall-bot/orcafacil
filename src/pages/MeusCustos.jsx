import { useState } from 'react'
import { createPortal } from 'react-dom'
import { lerCustos, salvarCustos, resumoCustos, veiculoVazio, veiculoPorMes, custoKm, TIPOS_VEICULO, COMBUSTIVEL_PADRAO } from '../lib/custos.js'
import { dinheiro } from '../lib/formato.js'
import { avisar } from '../lib/avisos.js'
import { Campo, Escolha } from '../components/CampoCusto.jsx'
import Icone from '../components/Icone.jsx'

const PASSOS = [
  { id: 'trabalho', titulo: 'Seu trabalho', icone: '🧑‍🔧' },
  { id: 'espaco', titulo: 'Seu espaço e contas', icone: '🏠' },
  { id: 'pessoas', titulo: 'Ajudante e comida', icone: '👷' },
  { id: 'veiculo', titulo: 'Carro ou moto', icone: '🚗' },
  { id: 'lucro', titulo: 'Seu lucro', icone: '💰' },
]
const RESUMO = PASSOS.length

const reais = (v) => dinheiro(Math.round(v * 100) / 100)

// "Meus custos": preenche uma vez, em 5 telas curtas. Tudo opcional.
// Pode abrir como página (#/custos) ou por cima do orçamento (naFolha).
export default function MeusCustos({ naFolha = false, aoTerminar }) {
  const [c, setC] = useState(lerCustos)
  const [passo, setPasso] = useState(() => (lerCustos().feito ? RESUMO : 0))
  const [horaDireta, setHoraDireta] = useState(() => !!lerCustos().horaDireta)
  const r = resumoCustos(c)

  const mudarTudo = (novo) => { setC(novo); salvarCustos(novo, { nuvem: false }) }
  const set = (k) => (v) => mudarTudo({ ...c, [k]: v })
  const setVeic = (i, k) => (v) => mudarTudo({ ...c, veiculos: c.veiculos.map((x, j) => (j === i ? { ...x, [k]: v } : x)) })

  const guardarNaConta = (novo) => salvarCustos(novo).catch((e) => avisar(e.message, { tipo: 'erro', tempo: 5000 }))
  const ir = (p) => {
    let novo = c
    if (p === RESUMO && !c.feito) { novo = { ...c, feito: true }; mudarTudo(novo) }
    guardarNaConta(novo)
    setPasso(p)
    window.scrollTo(0, 0)
  }
  const sair = () => { if (naFolha) aoTerminar?.(); else history.back() }

  // ---------- telas ----------
  const telas = [
    <>
      <p className="custos-explica">Quanto você quer ganhar por mês, limpo, pra você? É o seu "salário".</p>
      {!horaDireta ? (
        <>
          <Campo rotulo="Quero tirar por mês" dica="ex.: 4.000" valor={c.retirada} mudar={set('retirada')} />
          <span className="rotulo-escolha">Dias que trabalha no mês</span>
          <Escolha rotulo="Dias no mês" opcoes={['20', '22', '24', '26']} valor={c.dias} escolher={set('dias')} />
          <span className="rotulo-escolha">Horas por dia</span>
          <Escolha rotulo="Horas por dia" opcoes={['6', '8', '9', '10']} valor={c.horasDia} escolher={set('horasDia')} />
          <button type="button" className="botao-link-simples" onClick={() => setHoraDireta(true)}>Já sei quanto vale minha hora</button>
        </>
      ) : (
        <>
          <Campo rotulo="Minha hora vale" valor={c.horaDireta} mudar={set('horaDireta')} />
          <span className="rotulo-escolha">Horas por dia</span>
          <Escolha rotulo="Horas por dia" opcoes={['6', '8', '9', '10']} valor={c.horasDia} escolher={set('horasDia')} />
          <button type="button" className="botao-link-simples" onClick={() => { setHoraDireta(false); set('horaDireta')('') }}>Prefiro calcular pelo que quero tirar no mês</button>
        </>
      )}
      {r.horaTrabalho > 0 && <p className="custos-conta">Sua hora de trabalho: <b>{reais(r.horaTrabalho)}</b></p>}
    </>,
    <>
      <p className="custos-explica">O que você paga <b>todo mês</b>, mesmo sem serviço. Deixe em branco o que não tem.</p>
      <Campo rotulo="Aluguel" dica="da oficina, sala ou depósito" valor={c.aluguel} mudar={set('aluguel')} />
      <Campo rotulo="Luz" dica="a parte do trabalho" valor={c.energia} mudar={set('energia')} />
      <Campo rotulo="Celular, internet e água" valor={c.contas} mudar={set('contas')} />
      <Campo rotulo="MEI, contador ou impostos" dica="ex.: DAS do MEI" valor={c.mei} mudar={set('mei')} />
      <Campo rotulo="Outros do mês" dica="ferramentas, seguro, cursos" valor={c.outrosFixos} mudar={set('outrosFixos')} />
    </>,
    <>
      <p className="custos-explica">Quem trabalha com você e o que você gasta pra comer no serviço.</p>
      <Campo rotulo="Funcionário fixo" dica="salário + encargos, por mês" valor={c.funcionario} mudar={set('funcionario')} />
      <Campo rotulo="Ajudante por diária" dica="quanto paga por dia (só nos serviços que levar)" valor={c.diaria} mudar={set('diaria')} />
      <Campo rotulo="Comida por dia de trabalho" dica="almoço, lanche, café" valor={c.alimentacao} mudar={set('alimentacao')} />
    </>,
    <>
      <p className="custos-explica">Você usa carro ou moto pra trabalhar?</p>
      <Escolha rotulo="Usa veículo" opcoes={[[true, 'Sim'], [false, 'Não']]} valor={c.temVeiculo}
        escolher={(v) => mudarTudo({ ...c, temVeiculo: v, veiculos: v && !c.veiculos.length ? [veiculoVazio()] : c.veiculos })} />
      {c.temVeiculo === true && (
        <>
          {c.veiculos.map((v, i) => (
            <div className="custos-veiculo" key={i}>
              <div className="custos-veiculo-topo">
                <strong>{c.veiculos.length > 1 ? `Veículo ${i + 1}` : 'Seu veículo'}</strong>
                {c.veiculos.length > 1 && <button type="button" className="botao-link-simples" onClick={() => mudarTudo({ ...c, veiculos: c.veiculos.filter((_, j) => j !== i) })}>Tirar</button>}
              </div>
              <Escolha rotulo="Tipo" opcoes={TIPOS_VEICULO.map((t) => [t.id, t.nome])} valor={v.tipo}
                escolher={(t) => mudarTudo({ ...c, veiculos: c.veiculos.map((x, j) => (j === i ? { ...x, tipo: t, consumo: TIPOS_VEICULO.find((y) => y.id === t).consumo } : x)) })} />
              <Campo rotulo="Faz quantos km com 1 litro?" valor={v.consumo} mudar={setVeic(i, 'consumo')} sufixo="km/l" />
              <Campo rotulo="Quanto ele vale hoje?" dica="pra contar o desgaste" valor={v.valor} mudar={setVeic(i, 'valor')} />
              <Campo rotulo="IPVA + seguro por ano" valor={v.ipvaSeguro} mudar={setVeic(i, 'ipvaSeguro')} />
              <Campo rotulo="Manutenção e pneus por mês" dica="uma média" valor={v.manutencao} mudar={setVeic(i, 'manutencao')} />
              <p className="custos-conta pequena">Parado ele custa <b>{reais(veiculoPorMes(v))}</b> por mês. Rodando, <b>{reais(custoKm(c, v))}</b> por km.</p>
            </div>
          ))}
          {c.veiculos.length < 3 && (
            <button type="button" className="botao botao-somar" onClick={() => mudarTudo({ ...c, veiculos: [...c.veiculos, veiculoVazio('moto')] })}>
              <Icone nome="mais" tamanho={18} /> Tenho outro veículo
            </button>
          )}
          <Campo rotulo="Preço do litro" dica={`média do Brasil: R$ ${COMBUSTIVEL_PADRAO}. Confira no seu posto`} valor={c.combustivel} mudar={set('combustivel')} />
        </>
      )}
    </>,
    <>
      <p className="custos-explica">Depois de pagar tudo (inclusive o seu salário), quanto a mais você quer ganhar?</p>
      <span className="rotulo-escolha">Lucro bom (o normal)</span>
      <Escolha rotulo="Lucro bom" opcoes={[['15', '15%'], ['20', '20%'], ['25', '25%']]} valor={c.lucroBom} escolher={set('lucroBom')} />
      <span className="rotulo-escolha">Lucro máximo (cliente que paga bem)</span>
      <Escolha rotulo="Lucro máximo" opcoes={[['30', '30%'], ['35', '35%'], ['40', '40%']]} valor={c.lucroMax} escolher={set('lucroMax')} />
      <p className="dica pequena">É a parte do valor que o cliente paga que sobra pra você. Ex.: 20% num serviço de R$ 1.000 = R$ 200 de lucro.</p>
    </>,
  ]

  const conteudo = passo === RESUMO ? (
    <>
      <div className="custos-hora">
        <span>Cada hora sua custa</span>
        <strong>{reais(r.horaCheia)}</strong>
        <small>{reais(r.horaTrabalho)} do seu salário + {reais(r.fixoHora)} dos gastos do mês</small>
      </div>
      {r.km.length > 0 && <p className="custos-conta">Cada km rodado: <b>{r.km.map(reais).join(' · ')}</b> (ida e volta o app já conta)</p>}
      <p className="custos-explica">Pronto! Agora em todo orçamento o app mostra <b>3 preços</b>: o mínimo (abaixo dele é prejuízo), um bom ({r.lucroBom}% de lucro) e o máximo ({r.lucroMax}%).</p>
      <p className="custos-titulo-lista">Quer mudar alguma coisa?</p>
      <ul className="custos-lista">
        {PASSOS.map((p, i) => (
          <li key={p.id}><button type="button" onClick={() => setPasso(i)}><span>{p.icone} {p.titulo}</span><Icone nome="avancar" tamanho={18} /></button></li>
        ))}
      </ul>
      <p className="calc-privado">🔒 Só você vê estes números. O cliente nunca vê.</p>
    </>
  ) : telas[passo]

  return (
    <section className={`pagina custos ${naFolha ? 'custos-na-folha' : ''}`}>
      <div className="custos-cabeca">
        <button type="button" className="botao-redondo" onClick={passo > 0 && passo < RESUMO ? () => setPasso(passo - 1) : sair} aria-label="Voltar"><Icone nome="voltar" /></button>
        <div>
          <h1>{passo === RESUMO ? 'Meus custos' : `${PASSOS[passo].icone} ${PASSOS[passo].titulo}`}</h1>
          {passo < RESUMO && <small>Passo {passo + 1} de {PASSOS.length} · tudo opcional</small>}
        </div>
      </div>
      {passo < RESUMO && (
        <div className="custos-bolinhas" aria-hidden="true">{PASSOS.map((p, i) => <span key={p.id} className={i <= passo ? 'feita' : ''} />)}</div>
      )}

      <div className="custos-corpo">{conteudo}</div>

      {createPortal(<div className="custos-rodape">
        {passo < RESUMO ? (
          <>
            <button type="button" className="botao principal grande" onClick={() => ir(c.feito ? RESUMO : passo + 1)}>
              {c.feito ? 'Guardar' : passo === RESUMO - 1 ? 'Terminar' : 'Próximo'}
            </button>
            {!c.feito && <button type="button" className="botao-link-simples" onClick={() => ir(passo + 1)}>Pular esta parte</button>}
          </>
        ) : naFolha ? (
          <button type="button" className="botao principal grande" onClick={aoTerminar}>Voltar pro orçamento</button>
        ) : veioDaConversa() ? (
          <a className="botao principal grande" href="#/conversa">Voltar pra conversa</a>
        ) : (
          <a className="botao principal grande" href="#/novo"><Icone nome="mais" /> Fazer um orçamento</a>
        )}
      </div>, document.body)}
    </section>
  )
}

const veioDaConversa = () => { try { return !!sessionStorage.getItem('of_chat') } catch { return false } }

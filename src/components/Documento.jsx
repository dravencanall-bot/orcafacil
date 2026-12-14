import { Fragment } from 'react'
import { textoAceito } from '../lib/pagamento.js'
import { dinheiro, dataBR, somarDias, totais, lerNumero, porExtenso, formatarTelefone } from '../lib/formato.js'
import { ESTILOS, estiloFinal } from '../lib/estilos.js'
import { parcelaDe, referenciaParcela } from '../lib/parcela.js'
import { planoDe } from '../lib/entrada.js'

export { ESTILOS }

// O "papel" do orçamento/recibo: é o que o cliente vê e o que vira PDF.
// pro: mostra logo, estilo e rodapé personalizados. marca: "Feito com OrçaFechou" no fim.
// convite: link (com o código de indicação de quem fez) que deixa o "Feito com OrçaFechou" clicável.
// O estilo e a cor podem ser escolhidos em cada orçamento (doc.estilo, doc.cor); senão vale o do perfil.
// espiar: mostra um estilo do Pro só como prévia (quem ainda não é Pro, na hora de escolher).
export default function Documento({ doc, perfil, marca = true, pro = false, espiar, convite }) {
  const { subtotal, desconto, total } = totais(doc)
  const recibo = doc.tipo === 'recibo'
  // Recibo de parcela: os itens mostram o serviço todo, mas o recibo vale só pelo que foi pago agora.
  const parcela = parcelaDe(doc)
  // Orçamento com entrada + parcelas combinadas.
  const plano = planoDe(doc)
  const cor = doc.cor || perfil.cor || '#0f766e'
  const estilo = espiar && ESTILOS[espiar] ? espiar : estiloFinal(doc.estilo || perfil.estilo, pro)
  const verFornecedor = doc.mostrarFornecedor !== false
  const validade = doc.validadeDias ? somarDias(doc.data, doc.validadeDias) : null
  const preenchidos = (doc.itens || []).filter((i) => i.desc || lerNumero(i.valor))
  const grupos = [
    { titulo: 'Mão de obra', itens: preenchidos.filter((i) => i.tipo !== 'material') },
    { titulo: 'Materiais', itens: preenchidos.filter((i) => i.tipo === 'material') },
  ].filter((g) => g.itens.length).map((g) => ({ ...g, soma: g.itens.reduce((s, i) => s + lerNumero(i.qtd) * lerNumero(i.valor), 0) }))
  const condicoes = [
    // Recibo é só de valor: mostra só como foi pago (sem garantia, prazo, validade).
    [recibo ? 'Forma de pagamento' : 'Pagamento', doc.pagamento],
    !recibo && ['Aceito', textoAceito(perfil)],
    !recibo && ['Prazo de execução', doc.prazo],
    !recibo && ['Garantia', doc.garantia],
    !recibo && validade && ['Validade', `Até ${dataBR(validade)}`],
  ].filter((c) => c && c[1])

  return (
    <article className={`papel estilo-${estilo}`} style={{ '--cor': cor }}>
      <div className="papel-topo">
        <div className="papel-emissor">
          {pro && perfil.logo && <img src={perfil.logo} alt="" className="papel-logo" />}
          <div>
            <strong className="papel-nome">{perfil.nome || 'Seu nome'}</strong>
            {perfil.profissao && <div>{perfil.profissao}</div>}
            <div className="papel-contato">
              {[formatarTelefone(perfil.telefone), perfil.cidade, perfil.documento && `CPF/CNPJ ${perfil.documento}`].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>
        <div className="papel-tipo">
          <div className="papel-titulo">{recibo ? 'RECIBO' : 'ORÇAMENTO'}</div>
          {parcela?.rotulo && <div className="papel-parcela-selo">{parcela.rotulo}</div>}
          <div>Nº {String(doc.numero || 1).padStart(4, '0')}</div>
          <div>{dataBR(doc.data)}</div>
        </div>
      </div>

      {parcela ? (
        <p className="papel-declaracao">
          Recebi de <strong>{doc.cliente?.nome || '________'}</strong> a quantia de{' '}
          <strong>{dinheiro(parcela.agora)}</strong> ({porExtenso(parcela.agora)}), referente{' '}
          {referenciaParcela(parcela.rotulo)} do serviço abaixo, no valor total de {dinheiro(total)}.
        </p>
      ) : recibo ? (
        <p className="papel-declaracao">
          Recebi de <strong>{doc.cliente?.nome || '________'}</strong> a quantia de{' '}
          <strong>{dinheiro(total)}</strong> ({porExtenso(total)}), referente aos serviços abaixo.
        </p>
      ) : (
        <div className="papel-cliente">
          <span className="rotulo">Cliente</span>
          <strong>{doc.cliente?.nome || '—'}</strong>
          {[doc.cliente?.telefone, doc.cliente?.endereco].filter(Boolean).length > 0 && (
            <div className="papel-contato">{[formatarTelefone(doc.cliente?.telefone), doc.cliente?.endereco].filter(Boolean).join(' · ')}</div>
          )}
        </div>
      )}

      {grupos.map((g) => (
        <div key={g.titulo} className="papel-grupo">
          {grupos.length > 1 && <div className="papel-grupo-titulo">{g.titulo}</div>}
          <table className="papel-itens">
            <thead>
              <tr><th>Descrição</th><th className="num">Qtd</th><th className="num">Valor</th><th className="num">Total</th></tr>
            </thead>
            <tbody>
              {g.itens.map((i, k) => (
                <Fragment key={k}>
                <tr className={`${k % 2 ? 'listra' : ''} ${i.detalhe?.trim() ? 'com-detalhe' : ''}`}>
                  <td>
                    {i.desc}
                    {verFornecedor && i.tipo === 'material' && (i.fornecedor || i.nota?.url) && (
                      <div className="papel-fornecedor">
                        {i.fornecedor && <>Fornecedor: {i.fornecedor}</>}
                        {i.fornecedor && i.nota?.url && ' · '}
                        {i.nota?.url && <a href={i.nota.url} target="_blank" rel="noreferrer">Ver nota fiscal</a>}
                      </div>
                    )}
                  </td>
                  <td className="num">{lerNumero(i.qtd).toLocaleString('pt-BR')}</td>
                  <td className="num">{dinheiro(lerNumero(i.valor))}</td>
                  <td className="num">{dinheiro(lerNumero(i.qtd) * lerNumero(i.valor))}</td>
                </tr>
                {/* Observação do item: linha inteira embaixo, em letra menor (ex.: "Inclui: ..."). */}
                {i.detalhe?.trim() && (
                  <tr className={`linha-detalhe ${k % 2 ? 'listra' : ''}`}><td colSpan={4}><div className="papel-detalhe">{i.detalhe.trim()}</div></td></tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {grupos.length > 1 && <div className="papel-grupo-sub"><span>Subtotal {g.titulo.toLowerCase()}</span><span>{dinheiro(g.soma)}</span></div>}
        </div>
      ))}

      <div className="papel-totais">
        {desconto > 0 && (<>
          <div><span>Subtotal</span><span>{dinheiro(subtotal)}</span></div>
          <div><span>Desconto</span><span>− {dinheiro(desconto)}</span></div>
        </>)}
        {parcela ? (<>
          <div className="papel-total-servico"><span>Valor total</span><span>{dinheiro(total)}</span></div>
          {parcela.antes > 0 && <div><span>Já pago antes</span><span>{dinheiro(parcela.antes)}</span></div>}
          <div className="papel-total"><span>Valor{parcela.rotulo ? <small className="papel-ref"> referente {referenciaParcela(parcela.rotulo)}</small> : ' recebido'}</span><span>{dinheiro(parcela.agora)}</span></div>
          {parcela.falta > 0
            ? <div className="papel-falta"><span>Falta pagar</span><span>{dinheiro(parcela.falta)}</span></div>
            : <div className="papel-quitado"><span>Serviço quitado</span><span>✓</span></div>}
        </>) : (
          <div className="papel-total"><span>Total</span><span>{dinheiro(total)}</span></div>
        )}
        {plano && (<>
          <div className="papel-entrada"><span>Entrada</span><span>{dinheiro(plano.entrada)}</span></div>
          {plano.resto > 0 && <div className="papel-restante"><span>Restante</span><span>{plano.vezes}x de {dinheiro(plano.parcela)}</span></div>}
        </>)}
      </div>

      {condicoes.length > 0 && (
        <div className="papel-condicoes">
          {condicoes.map(([r, v]) => <div key={r} className="papel-cond"><span className="rotulo">{r}</span>{v}</div>)}
        </div>
      )}
      {doc.obs && <p className="papel-obs"><span className="rotulo">Observações</span>{doc.obs}</p>}

      {recibo && (
        <div className="papel-assinatura">
          <div className="linha-assinatura" />
          <div>{perfil.nome}</div>
          <div className="papel-contato">{perfil.cidade}{perfil.cidade ? ', ' : ''}{dataBR(doc.data)}</div>
        </div>
      )}

      {pro && perfil.rodape && <p className="papel-rodape-proprio">{perfil.rodape}</p>}
      {marca && (convite
        ? <footer className="papel-rodape convite"><a href={convite} target="_blank" rel="noopener">Feito com <strong>OrçaFechou</strong> · Faça o seu grátis em {new URL(convite).host}</a></footer>
        : <footer className="papel-rodape">Feito com OrçaFechou</footer>)}
    </article>
  )
}

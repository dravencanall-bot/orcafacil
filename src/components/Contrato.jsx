import { clausulas, partes, formatarDocumento, esconderDocumento } from '../lib/contrato.js'
import { dataBR } from '../lib/formato.js'

// A folha do contrato (o cliente lê no link, o profissional vê no app; sai no PDF junto com o orçamento).
// aceite: { em, nome, cpf } quando o cliente já aceitou. esconderCpf: na página pública, mostra só o meio do CPF.
export default function Contrato({ doc, perfil, aceite, esconderCpf = false }) {
  const p = partes(doc, perfil)
  const cor = doc.cor || perfil.cor || '#0f766e'
  const cpf = aceite?.cpf ? (esconderCpf ? esconderDocumento(aceite.cpf) : formatarDocumento(aceite.cpf)) : ''
  const quando = aceite?.em ? new Date(aceite.em) : null
  return (
    <article className="papel contrato-folha" style={{ '--cor': cor }}>
      <h2 className="contrato-titulo">Contrato de prestação de serviço</h2>
      <p className="contrato-sub">Referente ao orçamento nº {String(doc.numero || 1).padStart(4, '0')} · {dataBR(doc.data)}</p>
      <div className="contrato-partes">
        <div><span className="rotulo">Contratado (quem faz o serviço)</span>{p.contratado}</div>
        <div><span className="rotulo">Contratante (cliente)</span>{p.contratante}{cpf && ` · CPF/CNPJ ${cpf}`}</div>
      </div>
      <ol className="contrato-clausulas">
        {clausulas(doc, perfil, aceite?.em).map((c) => (
          <li key={c.id}><strong>{c.titulo}.</strong> {c.texto}</li>
        ))}
      </ol>
      {quando ? (
        <div className="contrato-aceite">
          <span aria-hidden="true">✅</span>
          <span>
            <strong>Aceito pelo link por {aceite.nome || 'o cliente'}{cpf ? `, CPF/CNPJ ${cpf}` : ''}</strong>
            em {quando.toLocaleDateString('pt-BR')} às {quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.
          </span>
        </div>
      ) : (
        <div className="contrato-assinaturas">
          <div><div className="linha-assinatura" />{perfil.nome || 'Contratado'}</div>
          <div><div className="linha-assinatura" />{doc.cliente?.nome || 'Contratante'}</div>
        </div>
      )}
    </article>
  )
}

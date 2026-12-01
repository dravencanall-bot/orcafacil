import { useState } from 'react'
import { aceitarTermos, sair } from '../lib/conta.js'

// Aparece uma vez para quem já tinha conta antes dos termos (ou quando a versão dos termos muda).
export default function AceitarTermos() {
  const [aceito, setAceito] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const continuar = async (e) => {
    e.preventDefault()
    if (!aceito) return setErro('Marque a caixa para continuar.')
    setEnviando(true); setErro('')
    try {
      await aceitarTermos()
    } catch (err) {
      setErro('Não deu certo: ' + err.message)
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={continuar} className="formulario entrar">
      <h1>Termos de Uso e Privacidade</h1>
      <p className="dica">
        Criamos os Termos de Uso e a Política de Privacidade do OrçaFechou. Eles explicam, em linguagem simples, como o app
        funciona, como são os planos e como cuidamos dos seus dados e dos dados dos seus clientes.
      </p>
      <label className="aceite">
        <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} />
        <span>Li e aceito os <a href="/#/termos" target="_blank" rel="noreferrer">Termos de Uso</a> e a <a href="/#/privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a>.</span>
      </label>
      {erro && <p className="erro">{erro}</p>}
      <button className="botao principal grande" disabled={enviando}>{enviando ? 'Aguarde...' : 'Continuar'}</button>
      <div className="trocar-modo">
        <button type="button" className="botao-link-simples" onClick={() => sair()}>Sair da conta</button>
      </div>
    </form>
  )
}

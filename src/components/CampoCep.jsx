import { useRef, useState } from 'react'
import { buscarCep } from '../lib/cep.js'
import { formatarCep, soDigitos } from '../lib/formato.js'

// Campo de CEP: quando completa os 8 números, busca rua, bairro e cidade sozinho.
export default function CampoCep({ rotulo = 'CEP', aoAchar, className = '' }) {
  const [cep, setCep] = useState('')
  const [situacao, setSituacao] = useState('') // '' | buscando | achou | nao-achou | erro
  const ultimo = useRef('')
  const mudar = async (txt) => {
    const f = formatarCep(txt)
    setCep(f)
    const d = soDigitos(f)
    if (d.length !== 8) { setSituacao(''); return }
    if (d === ultimo.current) return
    ultimo.current = d
    setSituacao('buscando')
    try {
      const e = await buscarCep(d)
      if (ultimo.current !== d) return
      if (!e) { setSituacao('nao-achou'); return }
      setSituacao('achou')
      aoAchar(e)
    } catch {
      if (ultimo.current === d) { setSituacao('erro'); ultimo.current = '' }
    }
  }
  return (
    <label className={`campo-cep ${className}`}>
      {rotulo}
      <input value={cep} onChange={(e) => mudar(e.target.value)} inputMode="numeric" placeholder="00000-000" autoComplete="postal-code" maxLength={9} />
      {situacao === 'buscando' && <small className="dica">Procurando...</small>}
      {situacao === 'achou' && <small className="aviso-ok">✓ Endereço achado</small>}
      {situacao === 'nao-achou' && <small className="erro">CEP não encontrado. Confira ou escreva o endereço.</small>}
      {situacao === 'erro' && <small className="erro">Sem internet. Escreva o endereço.</small>}
    </label>
  )
}

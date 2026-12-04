import { lerNumero } from '../lib/formato.js'

// Quantidade: aceita "1.000" (mil) e "2,5" (dois e meio). Ponto digitado no fim vira vírgula
// (teclado que só tem ponto), a não ser que pareça milhar. Botões − e + para quem não gosta de digitar.
function mascaraQtd(txt) {
  let s = String(txt ?? '').replace(/[^\d.,]/g, '')
  if (!s) return ''
  const k = s.indexOf(',')
  if (k >= 0) {
    const inteiro = s.slice(0, k).replace(/\./g, '').replace(/^0+(?=\d)/, '') || '0'
    return `${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${s.slice(k + 1).replace(/[.,]/g, '').slice(0, 3)}`
  }
  // Sem vírgula: só pontos de milhar ("1.000") ou número inteiro.
  s = s.replace(/\./g, '').replace(/^0+(?=\d)/, '').slice(0, 9)
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

const mostrar = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 3 })

export default function CampoQtd({ valor, mudar, ...resto }) {
  const atual = String(valor ?? '')
  const aoMudar = (e) => {
    let t = e.target.value
    const digitouUm = t.length === atual.length + 1
    // "2." vira "2," (decimal). "1.000" continua mil porque o ponto já foi colocado pela máscara.
    if (digitouUm && t.endsWith('.') && !t.slice(0, -1).includes(',')) t = t.slice(0, -1) + ','
    else if (t.length > atual.length + 1) t = mostrar(lerNumero(t))
    mudar(mascaraQtd(t))
  }
  const somar = (d) => mudar(mostrar(Math.max(lerNumero(atual) + d, 1)))
  return (
    <div className="campo-qtd">
      <button type="button" onClick={() => somar(-1)} aria-label="Diminuir quantidade" disabled={lerNumero(atual) <= 1}>−</button>
      <input {...resto} value={atual} onChange={aoMudar} inputMode="decimal" autoComplete="off" />
      <button type="button" onClick={() => somar(1)} aria-label="Aumentar quantidade">+</button>
    </div>
  )
}

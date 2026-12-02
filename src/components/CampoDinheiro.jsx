import { lerNumero, mascaraDinheiro, valorNoCampo } from '../lib/formato.js'

// Campo de valor em reais, tipo app de banco: digitou 23000, aparece 23.000 na hora.
// Vírgula = centavos. Se o teclado só tiver ponto, um ponto digitado no fim vira vírgula.
export default function CampoDinheiro({ valor, mudar, ...resto }) {
  const atual = valorNoCampo(valor)
  const aoMudar = (e) => {
    let t = e.target.value
    const digitouUm = t.length === atual.length + 1
    if (digitouUm && t.endsWith('.') && !t.slice(0, -1).includes(',')) t = t.slice(0, -1) + ','
    // Colou um valor inteiro (ex.: "1500.50"): interpreta o número em vez de só tirar os pontos.
    else if (t.length > atual.length + 1 && /[.,]/.test(t)) t = valorNoCampo(lerNumero(t))
    mudar(mascaraDinheiro(t))
  }
  return <input {...resto} value={atual} onChange={aoMudar} inputMode="decimal" autoComplete="off" />
}

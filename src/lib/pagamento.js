// Formas de pagamento que o profissional aceita (aparecem no orçamento e no recibo).
// O app não passa cartão: o profissional usa a maquininha ou o link de pagamento dele.
export const FORMAS = [
  { id: 'pix', nome: 'Pix' },
  { id: 'credito', nome: 'Cartão de crédito' },
  { id: 'debito', nome: 'Cartão de débito' },
  { id: 'dinheiro', nome: 'Dinheiro' },
  { id: 'boleto', nome: 'Boleto' },
  { id: 'transferencia', nome: 'Transferência' },
]

export const formasAceitas = (perfil) => FORMAS.filter((f) => (perfil?.formas || []).includes(f.id)).map((f) => f.nome)

// "Pix, cartão de crédito e dinheiro"
export function textoAceito(perfil) {
  const n = formasAceitas(perfil).map((x, k) => (k ? x.charAt(0).toLowerCase() + x.slice(1) : x))
  if (!n.length) return ''
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} e ${n.at(-1)}`
}

// Só aceita link https de verdade (nada de javascript: ou coisa estranha).
export function linkSeguro(txt) {
  let t = String(txt || '').trim()
  if (!t) return null
  if (!/^https?:\/\//i.test(t)) t = 'https://' + t
  try {
    const u = new URL(t)
    if (u.protocol !== 'https:' || !u.hostname.includes('.')) return null
    return u
  } catch { return null }
}

export const aceitaCartao = (perfil) => ['credito', 'debito'].some((f) => (perfil?.formas || []).includes(f))

// Modelos visuais da folha do orçamento/recibo.
// Dois ficam liberados no grátis; os outros são do Pro (a pessoa pode espiar antes).
export const LISTA_ESTILOS = [
  { id: 'classico', nome: 'Clássico', texto: 'Limpo e organizado', pro: false },
  { id: 'simples', nome: 'Letra grande', texto: 'Fácil de ler no celular', pro: false },
  { id: 'moderno', nome: 'Moderno', texto: 'Topo colorido', pro: true },
  { id: 'elegante', nome: 'Elegante', texto: 'Ar de empresa grande', pro: true },
  { id: 'destaque', nome: 'Destaque', texto: 'Total bem grande', pro: true },
]

export const ESTILOS = Object.fromEntries(LISTA_ESTILOS.map((e) => [e.id, e.nome]))
export const estiloPro = (id) => LISTA_ESTILOS.find((e) => e.id === id)?.pro ?? true

// Qual estilo a folha usa: o escolhido no orçamento, senão o padrão do perfil.
// Estilo do Pro sem Pro volta para o Clássico.
export function estiloFinal(id, pro) {
  if (!ESTILOS[id]) return 'classico'
  return pro || !estiloPro(id) ? id : 'classico'
}

// Cores prontas (grátis). Pro pode qualquer cor em Meus dados.
export const CORES = ['#0f766e', '#1d4ed8', '#b91c1c', '#c2410c', '#7c3aed', '#111827']

// Foto da nota fiscal do material: fica na pasta pública "vitrine" do Supabase,
// dentro da pasta da própria pessoa, com um nome impossível de adivinhar.
// (Não precisa de SQL novo: usa a mesma pasta que a vitrine já criou.)
import { supabase, nuvemAtiva } from './supabase.js'
import { reduzirFoto } from './foto.js'
import { novoId } from './dados.js'

export async function enviarNota(arquivo) {
  if (!arquivo?.type?.startsWith('image/')) throw new Error('Mande uma foto da nota (PDF ainda não dá). Dica: tire um print do PDF.')
  const dataUrl = await reduzirFoto(arquivo)
  if (!nuvemAtiva) return { url: dataUrl, caminho: '' }
  const { data: s } = await supabase.auth.getSession()
  const user = s.session?.user
  if (!user) throw new Error('Entre na sua conta de novo.')
  const blob = await (await fetch(dataUrl)).blob()
  const caminho = `${user.id}/notas/${Date.now().toString(36)}-${novoId()}.jpg`
  const { error } = await supabase.storage.from('vitrine').upload(caminho, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(/bucket|not found|policy|security/i.test(error.message || '') ? 'A pasta de fotos ainda não foi ligada no servidor (falta o vitrine.sql).' : 'Não deu para enviar a foto. Confira a internet.')
  return { url: supabase.storage.from('vitrine').getPublicUrl(caminho).data.publicUrl, caminho }
}

export async function apagarNota(caminho) {
  if (!caminho || !nuvemAtiva) return
  await supabase.storage.from('vitrine').remove([caminho]).catch(() => {})
}

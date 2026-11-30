// Orçamento por foto com IA: prepara as fotos no aparelho e pede a sugestão ao servidor.
import { supabase, nuvemAtiva } from './supabase.js'

export const MAX_FOTOS = 6
const LADO = 1280 // pixels no lado maior: nítido para a IA e leve para mandar

function desenhar(fonte, largura, altura) {
  const escala = Math.min(1, LADO / Math.max(largura, altura))
  const c = document.createElement('canvas')
  c.width = Math.round(largura * escala)
  c.height = Math.round(altura * escala)
  c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.78)
}

// Foto do celular (pode ter 12 MB) -> JPEG pequeno em texto (data URL).
export async function reduzirFoto(arquivo) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
      const url = desenhar(bmp, bmp.width, bmp.height)
      bmp.close?.()
      return url
    } catch { /* cai no jeito antigo abaixo */ }
  }
  const src = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise((ok, falha) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => falha(new Error('Não consegui abrir essa foto.'))
      i.src = src
    })
    return desenhar(img, img.naturalWidth, img.naturalHeight)
  } finally {
    URL.revokeObjectURL(src)
  }
}

// Vídeo -> algumas fotos tiradas ao longo dele (a IA olha as fotos, não o vídeo inteiro).
export async function quadrosDoVideo(arquivo, quantos = 4) {
  const src = URL.createObjectURL(arquivo)
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  v.src = src
  const esperar = (evento) => new Promise((ok, falha) => {
    const t = setTimeout(() => falha(new Error('O vídeo demorou demais para abrir. Tente tirar fotos.')), 15000)
    v.addEventListener(evento, () => { clearTimeout(t); ok() }, { once: true })
    v.addEventListener('error', () => { clearTimeout(t); falha(new Error('Não consegui abrir esse vídeo. Tente tirar fotos.')) }, { once: true })
  })
  try {
    await esperar('loadeddata')
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 1
    const quadros = []
    for (let k = 0; k < quantos; k++) {
      v.currentTime = Math.min(dur - 0.05, (dur * (k + 0.5)) / quantos)
      await esperar('seeked')
      if (v.videoWidth) quadros.push(desenhar(v, v.videoWidth, v.videoHeight))
    }
    if (!quadros.length) throw new Error('Não consegui tirar fotos desse vídeo. Tente tirar fotos.')
    return quadros
  } finally {
    URL.revokeObjectURL(src)
  }
}

export async function usoDaIA() {
  if (!nuvemAtiva) return null
  const r = await supabase.rpc('ia_uso')
  return r.error ? null : r.data
}

export async function pedirOrcamento({ fotos, texto, cidade, profissao }) {
  if (!nuvemAtiva) throw new Error('O orçamento por foto precisa de conta online.')
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Entre na sua conta de novo.')
  let r
  try {
    r = await fetch('/api/orcar-foto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ fotos, texto, cidade, profissao }),
    })
  } catch {
    throw new Error('Sem internet. Confira a conexão e tente de novo.')
  }
  const corpo = await r.json().catch(() => ({}))
  if (!r.ok) {
    const e = new Error(corpo.erro || (r.status === 413 ? 'Fotos pesadas demais. Mande menos fotos.' : 'Não deu certo agora. Tente de novo.'))
    e.codigo = corpo.codigo
    throw e
  }
  return corpo
}

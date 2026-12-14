// Prévia do link do orçamento no WhatsApp (título, descrição e imagem).
// O WhatsApp não roda o app: ele só lê as etiquetas <meta property="og:..."> do HTML.
// Por isso o link novo (/o/<código>) passa por aqui antes de abrir o orçamento.
import { inflateSync, deflateSync } from 'node:zlib'
import { createHash } from 'node:crypto'

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SUPABASE_CHAVE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY

// Código do orçamento: só letras minúsculas e números (igual ao novoId do app).
export const codigoValido = (id) => /^[a-z0-9]{6,40}$/.test(String(id || ''))

// Busca o orçamento público (a mesma função que a página do cliente usa).
export async function buscarDoc(id) {
  if (!SUPABASE_URL || !SUPABASE_CHAVE || !codigoValido(id)) return null
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/doc_publico`, {
      method: 'POST',
      headers: { apikey: SUPABASE_CHAVE, Authorization: `Bearer ${SUPABASE_CHAVE}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ doc_id: id }),
      signal: AbortSignal.timeout(5000),
    })
    if (!r.ok) return null
    const dados = await r.json()
    return dados && dados.doc ? dados : null
  } catch {
    return null
  }
}

// Igual ao lerNumero do app (aceita 1.570,00 · 1570.5 · 1.570).
const numero = (txt) => {
  if (typeof txt === 'number') return txt
  let s = String(txt || '').trim().replace(/[^\d.,-]/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = parseFloat(s)
  return isNaN(n) ? 0 : n
}

export function total(doc) {
  const sub = (doc.itens || []).reduce((s, i) => s + numero(i.qtd) * numero(i.valor), 0)
  return Math.max(sub - Math.min(numero(doc.desconto), sub), 0)
}

const reais = (v) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// A logo só serve se for uma imagem de verdade (nada de SVG, que pode ter código).
export function lerLogo(perfil) {
  const m = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(perfil?.logo || ''))
  if (!m) return null
  const bytes = Buffer.from(m[2], 'base64')
  if (bytes.length < 100 || bytes.length > 600_000) return null
  return { tipo: m[1] === 'jpg' ? 'jpeg' : m[1], bytes, versao: createHash('sha1').update(m[2]).digest('hex').slice(0, 10) }
}

// Monta título, descrição e imagem. Só quem é Pro ganha a logo e fica sem a marca OrçaFechou.
export function montarPrevia(dados, origem, id) {
  const padrao = {
    titulo: 'OrçaFechou — orçamento e recibo pelo WhatsApp',
    descricao: 'Toque para ver o orçamento.',
    imagem: `${origem}/og.png`, grande: true,
  }
  if (!dados) return padrao
  const { doc, perfil = {}, pro } = dados
  const recibo = doc.tipo === 'recibo'
  const nome = String(perfil.nome || '').trim().slice(0, 80)
  const num = String(doc.numero || 1).padStart(4, '0')
  // Recibo de parcela: a prévia mostra o que foi pago agora, não o total do serviço.
  const parcela = recibo && doc.parcela?.ligada ? Math.min(Math.max(numero(doc.parcela.valor), 0), total(doc)) : null
  const valor = parcela ?? total(doc)
  const titulo = `${recibo ? 'Recibo' : 'Orçamento'} nº ${num}${nome ? ` · ${nome}` : ''}`
  const acao = recibo ? 'Toque para ver o recibo.' : 'Toque para ver e aprovar.'
  const descricao = `${valor > 0 ? `${recibo ? 'Valor' : 'Total'} ${reais(valor)} · ` : ''}${acao}`
  const logo = pro ? lerLogo(perfil) : null
  if (logo) return { titulo, descricao, imagem: `${origem}/o/${id}/logo.png?v=${logo.versao}`, grande: false }
  return { titulo, descricao: pro ? descricao : `${descricao} Feito no OrçaFechou.`, imagem: padrao.imagem, grande: true }
}

// ---------- logo em PNG com fundo branco ----------
// O app salva a logo como PNG com transparência. No WhatsApp o transparente pode ficar preto,
// então aqui ela ganha fundo branco e vira um quadrado (o WhatsApp não corta as pontas).

const TABELA = new Int32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
function crc32(buf) {
  let c = -1
  for (const b of buf) c = TABELA[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}
function pedaco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii')
  const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length)
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, dados])))
  return Buffer.concat([tam, t, dados, crc])
}

// Lê um PNG RGBA/RGB de 8 bits sem entrelaçamento (é o que o canvas do navegador gera).
function lerPng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) return null
  let pos = 8, w = 0, h = 0, cor = 0
  const idat = []
  while (pos < buf.length) {
    const tam = buf.readUInt32BE(pos), tipo = buf.toString('ascii', pos + 4, pos + 8)
    const dados = buf.subarray(pos + 8, pos + 8 + tam)
    if (tipo === 'IHDR') {
      w = dados.readUInt32BE(0); h = dados.readUInt32BE(4); cor = dados[9]
      if (dados[8] !== 8 || dados[12] !== 0 || (cor !== 6 && cor !== 2)) return null
    } else if (tipo === 'IDAT') idat.push(dados)
    else if (tipo === 'IEND') break
    pos += 12 + tam
  }
  if (!w || !h || w > 2000 || h > 2000) return null
  const bpp = cor === 6 ? 4 : 3, linha = w * bpp
  const cru = inflateSync(Buffer.concat(idat))
  const px = Buffer.alloc(linha * h)
  for (let y = 0; y < h; y++) {
    const f = cru[y * (linha + 1)], ini = y * (linha + 1) + 1
    for (let x = 0; x < linha; x++) {
      const v = cru[ini + x]
      const a = x >= bpp ? px[y * linha + x - bpp] : 0
      const b = y ? px[(y - 1) * linha + x] : 0
      const c = x >= bpp && y ? px[(y - 1) * linha + x - bpp] : 0
      let p = v
      if (f === 1) p = v + a
      else if (f === 2) p = v + b
      else if (f === 3) p = v + ((a + b) >> 1)
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); p = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) }
      px[y * linha + x] = p & 0xff
    }
  }
  return { w, h, bpp, px }
}

export function logoComFundoBranco(bytes, minimo = 300) {
  try {
    const img = lerPng(bytes)
    if (!img) return null
    const lado = Math.max(img.w, img.h, minimo)
    const dx = (lado - img.w) >> 1, dy = (lado - img.h) >> 1
    const linha = lado * 3 + 1
    const saida = Buffer.alloc(linha * lado, 255)
    for (let y = 0; y < lado; y++) saida[y * linha] = 0 // filtro "nenhum"
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      const i = (y * img.w + x) * img.bpp
      const al = img.bpp === 4 ? img.px[i + 3] / 255 : 1
      const o = (y + dy) * linha + 1 + (x + dx) * 3
      for (let k = 0; k < 3; k++) saida[o + k] = Math.round(img.px[i + k] * al + 255 * (1 - al))
    }
    const ihdr = Buffer.alloc(13)
    ihdr.writeUInt32BE(lado, 0); ihdr.writeUInt32BE(lado, 4); ihdr[8] = 8; ihdr[9] = 2
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      pedaco('IHDR', ihdr), pedaco('IDAT', deflateSync(saida)), pedaco('IEND', Buffer.alloc(0)),
    ])
  } catch {
    return null
  }
}

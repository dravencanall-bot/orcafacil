// Imagem da prévia do link: a logo da empresa (só Pro), com fundo branco.
// Sem logo ou sem Pro, usa a imagem padrão do OrçaFechou.
import { buscarDoc, codigoValido, lerLogo, logoComFundoBranco } from './_previa.js'

export default async function handler(req, res) {
  const id = String(req.query.id || '').toLowerCase()
  const dados = codigoValido(id) ? await buscarDoc(id) : null
  const logo = dados?.pro ? lerLogo(dados.perfil) : null
  if (!logo) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60')
    return res.redirect(302, '/og.png')
  }
  const png = logo.tipo === 'png' ? logoComFundoBranco(logo.bytes) : null
  res.setHeader('Content-Type', png ? 'image/png' : `image/${logo.tipo}`)
  // O endereço muda quando a logo muda (?v=...), então pode guardar por bastante tempo.
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800')
  res.status(200).send(png || logo.bytes)
}

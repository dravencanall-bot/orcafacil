// Link do orçamento com a cara da empresa: orcafechou.vercel.app/o/<código>
// Devolve uma página com a prévia (logo, nome da empresa, valor) para o WhatsApp
// e manda a pessoa na hora para o orçamento de sempre (/#/o/<código>).
import { buscarDoc, codigoValido, escapar, montarPrevia } from './_previa.js'

export default async function handler(req, res) {
  const id = String(req.query.id || '').toLowerCase()
  const origem = `https://${req.headers['x-forwarded-host'] || req.headers.host || 'orcafechou.vercel.app'}`
  const destino = codigoValido(id) ? `/#/o/${id}` : '/'
  const p = montarPrevia(codigoValido(id) ? await buscarDoc(id) : null, origem, id)
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapar(p.titulo)}</title>
<meta name="robots" content="noindex">
<meta property="og:title" content="${escapar(p.titulo)}">
<meta property="og:description" content="${escapar(p.descricao)}">
<meta property="og:image" content="${escapar(p.imagem)}">
${p.grande ? '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : ''}
<meta property="og:url" content="${escapar(origem + '/o/' + (codigoValido(id) ? id : ''))}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${escapar(p.grande ? 'OrçaFechou' : p.titulo.split(' · ')[1] || 'Orçamento')}">
<meta name="twitter:card" content="${p.grande ? 'summary_large_image' : 'summary'}">
<meta name="theme-color" content="#0f766e">
<meta http-equiv="refresh" content="0;url=${escapar(destino)}">
<script>location.replace(${JSON.stringify(destino)})</script>
</head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:40px">
<p>Abrindo o orçamento…</p>
<p><a href="${escapar(destino)}">Toque aqui se não abrir</a></p>
</body>
</html>`
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  // Guarda 1 minuto na Vercel: se a pessoa trocar a logo, a prévia nova aparece logo.
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300')
  res.status(200).send(html)
}

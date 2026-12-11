// Diminui a foto da logo (fica leve pra salvar e pra mandar no orçamento).
export function reduzirImagem(arquivo, tamanho = 240) {
  return new Promise((ok) => {
    const img = new Image()
    img.onload = () => {
      const escala = Math.min(1, tamanho / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      ok(c.toDataURL('image/png'))
    }
    img.src = URL.createObjectURL(arquivo)
  })
}

import { useEffect, useRef, useState } from 'react'
import '../vitrine.css'
import Icone from '../components/Icone.jsx'
import { linkWhatsApp } from '../lib/formato.js'
import { vitrinePublica, contarNaVitrine, vitrineVazia } from '../lib/vitrine.js'
import { linkConvite } from '../lib/indicacao.js'

// Vitrine de exemplo (orcafechou.vercel.app/#/vitrine-exemplo): para mostrar a quem ainda não usa o app.
const IMG = '/exemplo-vitrine/'
export const EXEMPLO_VITRINE = {
  endereco: 'exemplo',
  pro: true,
  fechados: 37,
  perfil: { nome: 'Marcos Pinturas', profissao: 'Pintor residencial e predial', telefone: '', cidade: 'Canoas - RS', cor: '#c2410c', logo: '' },
  dados: {
    ...vitrineVazia,
    titulo: 'Pintura caprichada, sem sujeira e no prazo combinado.',
    sobre: 'Trabalho com pintura há 12 anos em Canoas e região. Cuido de tudo: protejo os móveis, preparo a parede, pinto e deixo a casa limpa no fim. Orçamento sem compromisso, com fotos e valores claros.',
    anos: '12',
    capa: { url: IMG + 'capa.svg' },
    fotos: [
      { id: 'a', tipo: 'antesdepois', antes: { url: IMG + 'antes.svg' }, depois: { url: IMG + 'depois.svg' }, legenda: 'Sala com infiltração: tratamento + pintura nova' },
      { id: 'b', tipo: 'foto', url: IMG + 'fachada.svg', legenda: 'Fachada completa em 4 dias' },
      { id: 'c', tipo: 'foto', url: IMG + 'quarto.svg', legenda: 'Parede de destaque no quarto' },
      { id: 'd', tipo: 'foto', url: IMG + 'grafiato.svg', legenda: 'Textura grafiato' },
    ],
    servicos: [
      { id: '1', nome: 'Pintura interna', preco: 'a partir de R$ 18/m²', descricao: 'Massa corrida, lixa e 2 demãos de tinta.' },
      { id: '2', nome: 'Pintura de fachada', preco: 'a partir de R$ 25/m²', descricao: 'Com andaime, lavagem e selador.' },
      { id: '3', nome: 'Tratamento de infiltração', preco: 'sob avaliação', descricao: 'Resolve a causa antes de pintar, para não voltar.' },
      { id: '4', nome: 'Textura e grafiato', preco: 'a partir de R$ 30/m²', descricao: '' },
    ],
    diferenciais: ['Orçamento sem compromisso', 'Garantia no serviço', 'Limpeza depois do serviço', 'Aceita Pix', 'Parcela no cartão'],
    atende: 'Canoas, Esteio, Sapucaia e Porto Alegre',
    horario: 'Segunda a sábado, das 7h às 18h',
    instagram: 'marcospinturas',
  },
}

const iniciais = (n = '') => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?'
const urlDe = (f) => (f?.tipo === 'antesdepois' ? f.depois?.url : f?.url)
const arroba = (i = '') => i.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '')

// Arrasta o meio para ver o antes e o depois.
export function AntesDepois({ antes, depois, cor }) {
  const [pos, setPos] = useState(50)
  return (
    <div className="vt-ad" style={{ '--pos': `${pos}%`, '--cor': cor }}>
      <img src={depois} alt="Depois" loading="lazy" draggable="false" />
      <img src={antes} alt="Antes" loading="lazy" draggable="false" className="vt-ad-antes" />
      <span className="vt-ad-rotulo antes">ANTES</span>
      <span className="vt-ad-rotulo depois">DEPOIS</span>
      <div className="vt-ad-linha"><span className="vt-ad-pegador"><Icone nome="voltar" tamanho={16} /><Icone nome="avancar" tamanho={16} /></span></div>
      <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Arraste para comparar antes e depois" />
    </div>
  )
}

function Galeria({ fotos, inicio, fechar }) {
  const [i, setI] = useState(inicio)
  const toque = useRef(null)
  const f = fotos[i]
  const ir = (d) => setI((x) => (x + d + fotos.length) % fotos.length)
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') fechar(); if (e.key === 'ArrowRight') ir(1); if (e.key === 'ArrowLeft') ir(-1) }
    window.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = '' }
  })
  return (
    <div className="vt-galeria" role="dialog" aria-label="Fotos dos trabalhos"
      onTouchStart={(e) => { toque.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (toque.current ?? 0); if (Math.abs(d) > 50 && f.tipo !== 'antesdepois') ir(d < 0 ? 1 : -1) }}>
      <button className="vt-galeria-fechar" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" /></button>
      <div className="vt-galeria-foto">
        {f.tipo === 'antesdepois' ? <AntesDepois antes={f.antes?.url} depois={f.depois?.url} /> : <img src={f.url} alt={f.legenda || 'Trabalho'} />}
      </div>
      {f.legenda && <p className="vt-galeria-legenda">{f.legenda}</p>}
      {fotos.length > 1 && (
        <div className="vt-galeria-nav">
          <button onClick={() => ir(-1)} aria-label="Anterior"><Icone nome="voltar" /></button>
          <span>{i + 1} de {fotos.length}</span>
          <button onClick={() => ir(1)} aria-label="Próxima"><Icone nome="avancar" /></button>
        </div>
      )}
    </div>
  )
}

// Folha "Pedir orçamento": o cliente já chega no WhatsApp com o pedido organizado.
function PedirOrcamento({ perfil, servicos, inicial, fechar, aoEnviar }) {
  const [escolhidos, setEscolhidos] = useState(inicial ? [inicial] : [])
  const [detalhes, setDetalhes] = useState('')
  const [nome, setNome] = useState('')
  const [bairro, setBairro] = useState('')
  const alternar = (n) => setEscolhidos((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]))
  const primeiro = (perfil.nome || '').split(' ')[0]
  const texto = [
    `Olá${primeiro ? ', ' + primeiro : ''}! Vi sua vitrine e quero um orçamento.`,
    '',
    escolhidos.length ? `*Serviço:* ${escolhidos.join(', ')}` : '',
    detalhes.trim() ? `*O que preciso:* ${detalhes.trim()}` : '',
    bairro.trim() ? `*Local:* ${bairro.trim()}` : '',
    nome.trim() ? `*Meu nome:* ${nome.trim()}` : '',
  ].filter((l, k) => l || k === 1).join('\n').trim()
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = '' } }, [])
  return (
    <div className="vt-folha-fundo" onClick={fechar}>
      <form className="vt-folha" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); aoEnviar(); window.open(linkWhatsApp(perfil.telefone, texto), '_blank') }}>
        <div className="vt-folha-puxador" />
        <div className="vt-folha-topo">
          <strong>Pedir orçamento</strong>
          <button type="button" className="vt-icone-botao" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" /></button>
        </div>
        <p className="vt-folha-dica">Conte o que você precisa. A mensagem vai pronta para o WhatsApp de {perfil.nome || 'profissional'}.</p>
        {servicos.length > 0 && (
          <>
            <span className="vt-rotulo">Qual serviço?</span>
            <div className="vt-chips-escolha">
              {servicos.map((s) => (
                <button type="button" key={s.id || s.nome} className={escolhidos.includes(s.nome) ? 'ativo' : ''} onClick={() => alternar(s.nome)}>
                  {escolhidos.includes(s.nome) && <Icone nome="check" tamanho={14} />}{s.nome}
                </button>
              ))}
            </div>
          </>
        )}
        <label className="vt-rotulo">O que precisa ser feito?
          <textarea value={detalhes} onChange={(e) => setDetalhes(e.target.value)} rows={3} maxLength={500} placeholder="Ex.: pintar sala e cozinha, mais ou menos 40 m²" />
        </label>
        <div className="vt-duas">
          <label className="vt-rotulo">Seu nome<input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} autoComplete="name" /></label>
          <label className="vt-rotulo">Bairro / cidade<input value={bairro} onChange={(e) => setBairro(e.target.value)} maxLength={80} /></label>
        </div>
        <button className="vt-botao-zap" disabled={!perfil.telefone}><Icone nome="zap" /> Enviar no WhatsApp</button>
      </form>
    </div>
  )
}

export function PaginaVitrine({ v, exemplo = false }) {
  const { perfil, dados, pro, fechados } = v
  const cor = perfil.cor || '#0f766e'
  const fotos = (dados.fotos || []).filter((f) => urlDe(f))
  const servicos = (dados.servicos || []).filter((s) => s.nome?.trim())
  const capa = dados.capa?.url || urlDe(fotos[0])
  const [galeria, setGaleria] = useState(null)
  const [pedir, setPedir] = useState(null) // null | '' | nome do serviço
  const [aviso, setAviso] = useState('')
  const insta = arroba(dados.instagram)
  // O botão fixo embaixo só aparece depois que o botão de cima sai da tela.
  const botaoTopo = useRef(null)
  const [barra, setBarra] = useState(false)
  useEffect(() => {
    const el = botaoTopo.current
    if (!el || typeof IntersectionObserver === 'undefined') { setBarra(true); return }
    const o = new IntersectionObserver(([e]) => setBarra(!e.isIntersecting && e.boundingClientRect.top < 0))
    o.observe(el)
    return () => o.disconnect()
  }, [])

  const numeros = [
    Number(dados.anos) > 0 && { n: dados.anos, t: Number(dados.anos) === 1 ? 'ano de experiência' : 'anos de experiência' },
    fechados >= 3 && { n: fechados, t: 'orçamentos aprovados' },
    fotos.length > 0 && { n: fotos.length, t: fotos.length === 1 ? 'trabalho na vitrine' : 'trabalhos na vitrine' },
  ].filter(Boolean)

  const abrirPedido = (servico = '') => {
    if (exemplo) { setAviso('Na vitrine de verdade, o cliente toca aqui e o pedido chega pronto no seu WhatsApp.'); setTimeout(() => setAviso(''), 4000); return }
    setPedir(servico)
  }
  const compartilhar = async () => {
    const url = exemplo ? `${location.origin}/#/vitrine-exemplo` : `${location.origin}/${v.endereco}`
    try {
      if (navigator.share) { await navigator.share({ title: perfil.nome, text: dados.titulo || perfil.profissao || '', url }); return }
      await navigator.clipboard.writeText(url)
      setAviso('Link copiado!')
    } catch { return }
    setTimeout(() => setAviso(''), 2500)
  }

  return (
    <div className="vt" style={{ '--cor': cor }}>
      {exemplo && <div className="vt-faixa-exemplo"><strong>Exemplo.</strong> Assim fica a sua vitrine. <a href="/">Criar a minha</a></div>}
      <header className="vt-capa" style={capa ? undefined : { background: `linear-gradient(135deg, ${cor}, #0f172a)` }}>
        {capa && <img src={capa} alt="" className="vt-capa-img" />}
        <div className="vt-capa-sombra" />
        <button className="vt-vidro" onClick={compartilhar} aria-label="Compartilhar"><Icone nome="compartilhar" tamanho={20} /></button>
      </header>

      <div className="vt-corpo">
        <section className="vt-perfil">
          <div className="vt-avatar">{perfil.logo ? <img src={perfil.logo} alt="" /> : <span>{iniciais(perfil.nome)}</span>}</div>
          <h1>{perfil.nome}</h1>
          {perfil.profissao && <p className="vt-profissao">{perfil.profissao}</p>}
          {perfil.cidade && <p className="vt-cidade"><Icone nome="local" tamanho={16} /> {perfil.cidade}</p>}
          {dados.titulo && <p className="vt-titulo">“{dados.titulo}”</p>}
          {perfil.telefone || exemplo ? (
            <button ref={botaoTopo} className="vt-botao-zap grande" onClick={() => abrirPedido('')}><Icone nome="zap" /> Pedir orçamento</button>
          ) : null}
        </section>

        {numeros.length > 0 && (
          <section className={`vt-numeros n${numeros.length}`}>
            {numeros.map((x) => <div key={x.t}><strong>{x.n}</strong><span>{x.t}</span></div>)}
          </section>
        )}

        {fotos.length > 0 && (
          <section className="vt-secao">
            <h2>Trabalhos feitos</h2>
            <div className="vt-grade">
              {fotos.map((f, k) => f.tipo === 'antesdepois' ? (
                <figure key={f.id || k} className="vt-item largo">
                  <AntesDepois antes={f.antes.url} depois={f.depois.url} cor={cor} />
                  {f.legenda && <figcaption>{f.legenda}</figcaption>}
                </figure>
              ) : (
                <figure key={f.id || k} className="vt-item">
                  <button onClick={() => setGaleria(k)} aria-label={`Ver foto: ${f.legenda || 'trabalho'}`}><img src={f.url} alt={f.legenda || 'Trabalho'} loading="lazy" /></button>
                  {f.legenda && <figcaption>{f.legenda}</figcaption>}
                </figure>
              ))}
            </div>
          </section>
        )}

        {dados.sobre && (
          <section className="vt-secao">
            <h2>Sobre</h2>
            <p className="vt-sobre">{dados.sobre}</p>
          </section>
        )}

        {dados.diferenciais?.length > 0 && (
          <section className="vt-secao">
            <h2>Por que me chamar</h2>
            <ul className="vt-diferenciais">
              {dados.diferenciais.map((d) => <li key={d}><span><Icone nome="check" tamanho={14} /></span>{d}</li>)}
            </ul>
          </section>
        )}

        {servicos.length > 0 && (
          <section className="vt-secao">
            <h2>Serviços</h2>
            <ul className="vt-servicos">
              {servicos.map((s) => (
                <li key={s.id || s.nome}>
                  <div>
                    <strong>{s.nome}</strong>
                    {s.descricao && <p>{s.descricao}</p>}
                    {s.preco && <span className="vt-preco">{s.preco}</span>}
                  </div>
                  {(perfil.telefone || exemplo) && <button onClick={() => abrirPedido(s.nome)}>Pedir</button>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {(dados.atende || dados.horario || insta) && (
          <section className="vt-secao vt-info">
            {dados.atende && <p><span><Icone nome="local" tamanho={18} /></span><span><small>Onde atendo</small>{dados.atende}</span></p>}
            {dados.horario && <p><span><Icone nome="relogio" tamanho={18} /></span><span><small>Horário</small>{dados.horario}</span></p>}
            {insta && <p><span><Icone nome="instagram" tamanho={18} /></span><span><small>Instagram</small><a href={`https://instagram.com/${insta}`} target="_blank" rel="noreferrer">@{insta}</a></span></p>}
          </section>
        )}

        {!pro && (
          <a className="vt-propaganda" href={linkConvite(v.indicacao)}>
            <img src="/icon.svg" alt="" width="28" height="28" />
            <span>Você é profissional? <strong>Crie sua vitrine grátis no OrçaFechou</strong></span>
          </a>
        )}
      </div>

      {(perfil.telefone || exemplo) && (
        <div className={`vt-barra ${barra ? 'visivel' : ''}`} aria-hidden={!barra}>
          <button className="vt-botao-zap" onClick={() => abrirPedido('')}><Icone nome="zap" /> Pedir orçamento</button>
        </div>
      )}
      {aviso && <div className="vt-aviso" role="status">{aviso}</div>}
      {galeria !== null && <Galeria fotos={fotos} inicio={galeria} fechar={() => setGaleria(null)} />}
      {pedir !== null && (
        <PedirOrcamento perfil={perfil} servicos={servicos} inicial={pedir} fechar={() => setPedir(null)}
          aoEnviar={() => { contarNaVitrine(v.endereco, 'pedido'); setPedir(null) }} />
      )}
    </div>
  )
}

// Página que abre em orcafechou.vercel.app/endereco
export default function Vitrine({ endereco, exemplo }) {
  const [v, setV] = useState(exemplo ? EXEMPLO_VITRINE : undefined)
  useEffect(() => {
    if (exemplo) return
    vitrinePublica(endereco).then((r) => {
      setV(r)
      if (!r) return
      try {
        if (!sessionStorage.getItem('of_vt_' + endereco)) { sessionStorage.setItem('of_vt_' + endereco, '1'); contarNaVitrine(endereco, 'visita') }
      } catch { contarNaVitrine(endereco, 'visita') }
    })
  }, [endereco, exemplo])
  useEffect(() => {
    if (v?.perfil?.nome) document.title = `${v.perfil.nome}${v.perfil.profissao ? ' · ' + v.perfil.profissao : ''}`
  }, [v])

  if (v === undefined) return <div className="vt vt-carregando"><div className="vt-esqueleto-capa" /><div className="vt-esqueleto-avatar" /></div>
  if (!v) {
    return (
      <div className="vt vt-nao-achou">
        <img src="/icon.svg" alt="" width="56" height="56" />
        <h1>Vitrine não encontrada</h1>
        <p>Confira se o endereço está certo ou peça o link de novo para o profissional.</p>
        <a className="vt-botao-zap" href="/">Conhecer o OrçaFechou</a>
      </div>
    )
  }
  return <PaginaVitrine v={v} exemplo={exemplo} />
}

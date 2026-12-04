import { useEffect, useRef, useState } from 'react'
import '../vitrine.css'
import Icone from '../components/Icone.jsx'
import Cadeado from '../components/Cadeado.jsx'
import { usePro } from '../lib/pro.js'
import { lerPerfil, novoId } from '../lib/dados.js'
import { lerCatalogo } from '../lib/catalogo.js'
import { dinheiro, lerNumero, linkWhatsApp } from '../lib/formato.js'
import { avisar } from '../lib/avisos.js'
import { nuvemAtiva } from '../lib/supabase.js'
import {
  minhaVitrine, salvarVitrine, enderecoLivre, enviarFoto, apagarFotos, vitrineVazia, DIFERENCIAIS,
  FOTOS_GRATIS, FOTOS_PRO, limparEndereco, enderecoValido, linkVitrine, enderecoCurto,
  sugestaoTitulo, sugestaoSobre, vitrineInicial,
} from '../lib/vitrine.js'

// Serviços do catálogo viram serviços da vitrine (com "a partir de R$ ...").
const doCatalogo = () => lerCatalogo()
  .filter((i) => i.tipo !== 'material' && i.desc?.trim())
  .slice(0, 12)
  .map((i) => ({ id: novoId(), nome: i.desc.trim(), preco: lerNumero(i.valor) > 0 ? `a partir de ${dinheiro(lerNumero(i.valor))}` : '', descricao: '' }))

function useEndereco(inicial, atual) {
  const [endereco, setEndereco] = useState(inicial)
  const [situacao, setSituacao] = useState('') // '' | conferindo | livre | ocupado | invalido | erro
  useEffect(() => {
    if (!endereco || endereco === atual) { setSituacao(''); return }
    if (!enderecoValido(endereco)) { setSituacao('invalido'); return }
    setSituacao('conferindo')
    const t = setTimeout(() => enderecoLivre(endereco).then((ok) => setSituacao(ok ? 'livre' : 'ocupado'), () => setSituacao('erro')), 450)
    return () => clearTimeout(t)
  }, [endereco, atual])
  return [endereco, (txt) => setEndereco(limparEndereco(txt)), situacao]
}

function CampoEndereco({ valor, mudar, situacao }) {
  return (
    <>
      <div className="vte-endereco">
        <span>{location.host}/</span>
        <input value={valor} onChange={(e) => mudar(e.target.value)} placeholder="seu-nome" autoCapitalize="off" autoCorrect="off" spellCheck="false" maxLength={40} aria-label="Endereço da vitrine" />
      </div>
      {situacao === 'conferindo' && <p className="dica">Conferindo...</p>}
      {situacao === 'livre' && <p className="aviso">✓ Esse endereço está livre</p>}
      {situacao === 'ocupado' && <p className="erro">Esse já é de outra pessoa. Tente outro (ex.: com sua cidade no fim).</p>}
      {situacao === 'invalido' && <p className="erro">Use de 3 a 40 letras, números ou traço (sem espaço e sem acento).</p>}
      {situacao === 'erro' && <p className="erro">Não deu para conferir. Veja a internet.</p>}
    </>
  )
}

// Primeira vez: escolher o endereço e criar.
function Criar({ aoCriar }) {
  const perfil = lerPerfil()
  const [endereco, mudar, situacao] = useEndereco(limparEndereco(perfil.nome), null)
  const [criando, setCriando] = useState(false)
  const [erro, setErro] = useState('')
  const criar = async () => {
    setErro(''); setCriando(true)
    try {
      const v = await salvarVitrine({ endereco, publicada: true, dados: { ...vitrineVazia, ...vitrineInicial(perfil), servicos: doCatalogo() } })
      aoCriar(v)
    } catch (e) { setErro(e.message); setCriando(false) }
  }
  return (
    <section className="pagina vte">
      <div className="vte-hero">
        <span className="vte-hero-icone"><Icone nome="loja" tamanho={30} /></span>
        <h1>Sua vitrine na internet</h1>
        <p>Uma página bonita só sua, pra mandar no WhatsApp, colocar na bio do Instagram e no status.</p>
        <ul>
          <li><Icone nome="check" tamanho={16} /><span>Fotos dos seus trabalhos, com <strong>antes e depois</strong></span></li>
          <li><Icone nome="check" tamanho={16} /><span>Seus serviços e preços</span></li>
          <li><Icone nome="check" tamanho={16} /><span>Botão <strong>Pedir orçamento</strong>: o cliente chega no seu WhatsApp com o pedido pronto</span></li>
        </ul>
        <a href="#/vitrine-exemplo" target="_blank" rel="noreferrer" className="vte-ver-exemplo">Ver um exemplo →</a>
        <p className="vte-facil">⏱️ Leva 1 minuto: você escolhe o endereço, <strong>o app já escreve os textos</strong> e depois é só pôr as fotos.</p>
      </div>
      <div className="formulario">
        <fieldset>
          <legend>Escolha o endereço da sua vitrine</legend>
          <CampoEndereco valor={endereco} mudar={mudar} situacao={situacao} />
          <p className="dica">Dá pra mudar depois.</p>
        </fieldset>
      </div>
      {erro && <p className="erro">{erro}</p>}
      <button className="botao principal grande" onClick={criar} disabled={criando || !enderecoValido(endereco) || ['ocupado', 'conferindo'].includes(situacao)}>
        {criando ? 'Criando...' : 'Criar minha vitrine agora'}
      </button>
    </section>
  )
}

function MiniaturaTrabalho({ f, mudarLegenda, tirar }) {
  return (
    <div className={`vte-trabalho ${f.enviando ? 'enviando' : ''}`}>
      <div className="vte-trabalho-foto">
        {f.tipo === 'antesdepois' ? (
          <div className="vte-par">
            <span><img src={f.antes?.url || f.antes?.previa} alt="Antes" /><b>Antes</b></span>
            <span><img src={f.depois?.url || f.depois?.previa} alt="Depois" /><b>Depois</b></span>
          </div>
        ) : <img src={f.url || f.previa} alt="" />}
        {f.enviando && <span className="vte-carregando">Enviando...</span>}
        <button type="button" className="vte-tirar" onClick={tirar} aria-label="Tirar este trabalho"><Icone nome="fechar" tamanho={16} /></button>
      </div>
      <input value={f.legenda || ''} onChange={(e) => mudarLegenda(e.target.value)} placeholder="Legenda (opcional)" maxLength={90} />
    </div>
  )
}

// "Falta pouco": mostra o que ainda falta e leva direto pro lugar certo.
function Falta({ itens }) {
  const feitos = itens.filter((i) => i.feito).length
  if (feitos === itens.length) return <p className="vte-pronta">✅ Sua vitrine está completa! Agora é mandar o link pros clientes.</p>
  const ir = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <div className="cartao vte-falta primeiros-passos">
      <div className="pp-topo"><strong>Sua vitrine está {Math.round((feitos / itens.length) * 100)}% pronta</strong><span>{feitos} de {itens.length}</span></div>
      <div className="barra-uso"><div style={{ width: `${(feitos / itens.length) * 100}%` }} /></div>
      <ul>
        {itens.map((i) => (
          <li key={i.id} className={i.feito ? 'feito' : ''}>
            {i.feito ? <span><span className="pp-bola"><Icone nome="check" tamanho={14} /></span>{i.texto}</span>
              : <button type="button" onClick={() => ir(i.id)}><span className="pp-bola" />{i.texto}<Icone nome="avancar" tamanho={16} /></button>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function MinhaVitrine() {
  const pro = usePro()
  const perfil = lerPerfil()
  const [fase, setFase] = useState('carregando') // carregando | erro | criar | editar
  const [erroCarregar, setErroCarregar] = useState('')
  const [v, setV] = useState(null)
  const [dados, setDados] = useState(vitrineVazia)
  const [publicada, setPublicada] = useState(true)
  const [endereco, mudarEndereco, situacao] = useEndereco('', v?.endereco)
  const [novoDiferencial, setNovoDiferencial] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [vezes, setVezes] = useState({ titulo: 0, sobre: 0 })
  const [esperandoDepois, setEsperandoDepois] = useState(null) // trabalho "antes e depois" esperando a 2ª foto
  const apagar = useRef([])
  const inputFotos = useRef(null)
  const inputAntes = useRef(null)
  const inputDepois = useRef(null)
  const inputCapa = useRef(null)

  const abrir = (r) => {
    setV(r); setDados({ ...vitrineVazia, ...r.dados }); setPublicada(r.publicada); mudarEndereco(r.endereco); setFase('editar')
  }
  useEffect(() => {
    if (!nuvemAtiva) return
    minhaVitrine().then((r) => (r ? abrir(r) : setFase('criar')), (e) => { setErroCarregar(e.message); setFase('erro') })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!nuvemAtiva) return <p className="vazio">A vitrine precisa de conta online.</p>
  if (fase === 'carregando') return <p className="vazio">Abrindo sua vitrine...</p>
  if (fase === 'erro') return <div className="pagina"><p className="erro">{erroCarregar}</p><button className="botao" onClick={() => location.reload()}>Tentar de novo</button></div>
  if (fase === 'criar') return <Criar aoCriar={(r) => { abrir(r); avisar('Vitrine criada! Agora coloque as fotos 📸') }} />

  const set = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }))
  const limite = pro ? FOTOS_PRO : FOTOS_GRATIS
  const trabalhos = dados.fotos || []
  const cheio = trabalhos.length >= limite
  const enviando = trabalhos.some((f) => f.enviando) || dados.capa?.enviando
  const mudarTrabalho = (id, fn) => setDados((d) => ({ ...d, fotos: d.fotos.map((f) => (f.id === id ? fn(f) : f)) }))
  const tirarTrabalho = (f) => {
    apagar.current.push(f.caminho, f.antes?.caminho, f.depois?.caminho)
    setDados((d) => ({ ...d, fotos: d.fotos.filter((x) => x.id !== f.id) }))
  }

  const subir = async (arquivo) => {
    try { return await enviarFoto(arquivo) } catch (e) { avisar(e.message, { tipo: 'erro', tempo: 5000 }); return null }
  }

  const adicionarFotos = async (lista) => {
    const arquivos = [...lista].slice(0, Math.max(limite - trabalhos.length, 0))
    if (lista.length > arquivos.length) avisar(pro ? `Cabem ${FOTOS_PRO} trabalhos na vitrine.` : `No grátis cabem ${FOTOS_GRATIS} trabalhos. Com o Pro, até ${FOTOS_PRO}.`, { tipo: 'erro', tempo: 4000 })
    const novos = arquivos.map((a) => ({ id: novoId(), tipo: 'foto', enviando: true, previa: URL.createObjectURL(a), arquivo: a, legenda: '' }))
    setDados((d) => ({ ...d, fotos: [...d.fotos, ...novos.map(({ arquivo: _a, ...f }) => f)] }))
    for (const n of novos) {
      const r = await subir(n.arquivo)
      setDados((d) => ({ ...d, fotos: r ? d.fotos.map((f) => (f.id === n.id ? { id: f.id, tipo: 'foto', url: r.url, caminho: r.caminho, legenda: f.legenda } : f)) : d.fotos.filter((f) => f.id !== n.id) }))
    }
  }

  const escolherAntes = (arquivo) => {
    if (!arquivo) return
    const id = novoId()
    setDados((d) => ({ ...d, fotos: [...d.fotos, { id, tipo: 'antesdepois', enviando: true, antes: { previa: URL.createObjectURL(arquivo) }, depois: { previa: '' }, legenda: '' }] }))
    setEsperandoDepois({ id, arquivo })
  }
  const escolherDepois = async (arquivo) => {
    const par = esperandoDepois
    setEsperandoDepois(null)
    if (!par) return
    if (!arquivo) { setDados((d) => ({ ...d, fotos: d.fotos.filter((f) => f.id !== par.id) })); return }
    mudarTrabalho(par.id, (f) => ({ ...f, depois: { previa: URL.createObjectURL(arquivo) } }))
    const [a, b] = await Promise.all([subir(par.arquivo), subir(arquivo)])
    if (!a || !b) {
      apagarFotos([a?.caminho, b?.caminho])
      setDados((d) => ({ ...d, fotos: d.fotos.filter((f) => f.id !== par.id) }))
      return
    }
    mudarTrabalho(par.id, (f) => ({ id: f.id, tipo: 'antesdepois', antes: a, depois: b, legenda: f.legenda }))
  }

  const trocarCapa = async (arquivo) => {
    if (!arquivo) return
    const antiga = dados.capa?.caminho
    set('capa', { previa: URL.createObjectURL(arquivo), enviando: true })
    const r = await subir(arquivo)
    set('capa', r)
    if (r && antiga) apagar.current.push(antiga)
  }

  const mudarServico = (id, campo, valor) => set('servicos', dados.servicos.map((s) => (s.id === id ? { ...s, [campo]: valor } : s)))
  const puxarCatalogo = () => {
    const ja = new Set(dados.servicos.map((s) => s.nome.trim().toLowerCase()))
    const novos = doCatalogo().filter((s) => !ja.has(s.nome.toLowerCase()))
    if (!novos.length) return avisar('Os serviços do catálogo já estão aqui.')
    set('servicos', [...dados.servicos, ...novos])
  }
  const alternarDiferencial = (d) => set('diferenciais', dados.diferenciais.includes(d) ? dados.diferenciais.filter((x) => x !== d) : [...dados.diferenciais, d])
  const somarDiferencial = () => {
    const t = novoDiferencial.trim()
    if (t && !dados.diferenciais.includes(t)) set('diferenciais', [...dados.diferenciais, t])
    setNovoDiferencial('')
  }

  const salvar = async () => {
    setErro('')
    if (!enderecoValido(endereco)) return setErro('O endereço da vitrine não é válido.')
    if (situacao === 'ocupado') return setErro('Esse endereço já é de outra pessoa. Escolha outro.')
    setSalvando(true)
    try {
      const limpo = {
        ...dados,
        capa: dados.capa?.url ? { url: dados.capa.url, caminho: dados.capa.caminho } : null,
        fotos: trabalhos.filter((f) => !f.enviando),
        servicos: dados.servicos.filter((s) => s.nome.trim()).map((s) => ({ ...s, nome: s.nome.trim() })),
        instagram: dados.instagram.trim().replace(/^@/, ''),
      }
      const r = await salvarVitrine({ endereco, dados: limpo, publicada })
      apagarFotos(apagar.current); apagar.current = []
      setV(r)
      avisar(publicada ? 'Vitrine salva e no ar! 🎉' : 'Vitrine salva (escondida).')
    } catch (e) { setErro(e.message) }
    setSalvando(false)
  }

  const escrever = (campo) => {
    const n = vezes[campo] + (dados[campo] ? 1 : 0)
    set(campo, campo === 'titulo' ? sugestaoTitulo(perfil, n) : sugestaoSobre(perfil, dados.anos, n))
    setVezes((x) => ({ ...x, [campo]: n }))
  }
  const falta = [
    { id: 'vte-fotos', texto: 'Pôr pelo menos 1 foto de trabalho', feito: trabalhos.some((f) => !f.enviando) },
    { id: 'vte-textos', texto: 'Frase de destaque', feito: !!dados.titulo.trim() },
    { id: 'vte-servicos', texto: 'Dizer os serviços que você faz', feito: dados.servicos.some((x) => x.nome.trim()) },
    { id: 'vte-porque', texto: 'Por que te chamar', feito: dados.diferenciais.length > 0 },
    { id: 'vte-onde', texto: 'Onde você atende', feito: !!dados.atende.trim() },
  ]

  const link = linkVitrine(v.endereco)
  const compartilharZap = () => window.open(linkWhatsApp('', `Conheça meu trabalho: fotos, serviços e orçamento pelo WhatsApp 👇\n${link}`), '_blank')
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado! Cole na bio do Instagram 😉') } catch { prompt('Copie o link:', link) }
  }

  return (
    <section className="pagina vte formulario">
      <h1>Minha vitrine</h1>

      <div className="vte-link" style={{ '--cor': perfil.cor || '#0f766e' }}>
        <div className="vte-link-topo">
          <span className={`vte-status ${v.publicada ? 'no-ar' : ''}`}>{v.publicada ? '● No ar' : '○ Escondida'}</span>
          <a href={link} target="_blank" rel="noreferrer" className="vte-link-url">{enderecoCurto(v.endereco)}</a>
        </div>
        <div className="vte-numeros">
          <div><strong>{v.visitas || 0}</strong><span>visitas</span></div>
          <div><strong>{v.pedidos || 0}</strong><span>pedidos de orçamento</span></div>
        </div>
        <div className="vte-link-botoes">
          <a className="botao" href={link} target="_blank" rel="noreferrer"><Icone nome="olho" tamanho={18} /> Ver</a>
          <button type="button" className="botao" onClick={copiar}><Icone nome="link" tamanho={18} /> Copiar</button>
          <button type="button" className="botao whatsapp" onClick={compartilharZap}><Icone nome="zap" tamanho={18} /> Mandar</button>
        </div>
      </div>

      <Falta itens={falta} />

      <fieldset id="vte-fotos">
        <legend>📸 Fotos dos seus trabalhos <span className="vte-contador">{trabalhos.length} de {limite}</span></legend>
        <p className="dica">É o que mais convence o cliente. Use <strong>antes e depois</strong> sempre que puder: o cliente arrasta e vê a diferença.</p>
        {trabalhos.length > 0 && (
          <div className="vte-trabalhos">
            {trabalhos.map((f) => <MiniaturaTrabalho key={f.id} f={f} mudarLegenda={(t) => mudarTrabalho(f.id, (x) => ({ ...x, legenda: t }))} tirar={() => tirarTrabalho(f)} />)}
          </div>
        )}
        {esperandoDepois && (
          <div className="vte-passo">
            <strong>Agora a foto do DEPOIS</strong>
            <div className="acoes-linha">
              <button type="button" className="botao principal" onClick={() => inputDepois.current.click()}>Escolher foto do depois</button>
              <button type="button" className="botao" onClick={() => escolherDepois(null)}>Cancelar</button>
            </div>
          </div>
        )}
        {!cheio && !esperandoDepois && (
          <div className="vte-adicionar">
            <button type="button" className="botao" onClick={() => inputFotos.current.click()}><Icone nome="camera" tamanho={18} /> Fotos</button>
            <button type="button" className="botao principal" onClick={() => inputAntes.current.click()}><Icone nome="imagem" tamanho={18} /> Antes e depois</button>
          </div>
        )}
        {cheio && !pro && <Cadeado compacto recurso="vitrine" titulo={`Até ${FOTOS_PRO} trabalhos com o Pro`} />}
        <input ref={inputFotos} type="file" accept="image/*" multiple hidden onChange={(e) => { adicionarFotos(e.target.files); e.target.value = '' }} />
        <input ref={inputAntes} type="file" accept="image/*" hidden onChange={(e) => { escolherAntes(e.target.files[0]); e.target.value = '' }} />
        <input ref={inputDepois} type="file" accept="image/*" hidden onChange={(e) => { escolherDepois(e.target.files[0]); e.target.value = '' }} />
      </fieldset>

      <fieldset id="vte-textos">
        <legend>✍️ Apresentação</legend>
        <div className="vte-rotulo-escrever"><span>Frase de destaque</span><button type="button" className="vte-escrever" onClick={() => escrever('titulo')}>✨ Escrever pra mim</button></div>
        <input value={dados.titulo} onChange={(e) => set('titulo', e.target.value)} maxLength={120} placeholder="Ex.: Pintura caprichada, sem sujeira e no prazo." aria-label="Frase de destaque" />
        <div className="vte-rotulo-escrever"><span>Sobre você</span><button type="button" className="vte-escrever" onClick={() => escrever('sobre')}>✨ Escrever pra mim</button></div>
        <textarea rows={5} value={dados.sobre} onChange={(e) => set('sobre', e.target.value)} maxLength={700} placeholder="Há quanto tempo trabalha, como cuida do serviço, o que te diferencia..." aria-label="Sobre você" />
        <p className="dica">Toque em “Escrever pra mim” e depois ajuste do seu jeito.</p>
        <label className="curto">Anos de experiência<input value={dados.anos} onChange={(e) => set('anos', e.target.value.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" placeholder="Ex.: 10" /></label>
      </fieldset>

      <fieldset id="vte-servicos">
        <legend>🛠️ Serviços que você faz</legend>
        {dados.servicos.map((s) => (
          <div key={s.id} className="vte-servico">
            <div className="vte-servico-linha">
              <input value={s.nome} onChange={(e) => mudarServico(s.id, 'nome', e.target.value)} placeholder="Nome do serviço" maxLength={60} aria-label="Nome do serviço" />
              <button type="button" className="botao-x" onClick={() => set('servicos', dados.servicos.filter((x) => x.id !== s.id))} aria-label="Tirar serviço">×</button>
            </div>
            <input value={s.preco} onChange={(e) => mudarServico(s.id, 'preco', e.target.value)} placeholder="Preço (opcional). Ex.: a partir de R$ 80" maxLength={50} aria-label="Preço" />
            <input value={s.descricao} onChange={(e) => mudarServico(s.id, 'descricao', e.target.value)} placeholder="Detalhe (opcional)" maxLength={140} aria-label="Detalhe" />
          </div>
        ))}
        <div className="acoes-linha" style={{ marginTop: 10 }}>
          <button type="button" className="botao" onClick={() => set('servicos', [...dados.servicos, { id: novoId(), nome: '', preco: '', descricao: '' }])} disabled={dados.servicos.length >= 15}>+ Serviço</button>
          {lerCatalogo().length > 0 && <button type="button" className="botao" onClick={puxarCatalogo}>Puxar do catálogo</button>}
        </div>
      </fieldset>

      <fieldset id="vte-porque">
        <legend>⭐ Por que te chamar</legend>
        <p className="dica">Toque nos que valem pra você.</p>
        <div className="vt-chips-escolha vte-chips">
          {[...DIFERENCIAIS, ...dados.diferenciais.filter((d) => !DIFERENCIAIS.includes(d))].map((d) => (
            <button type="button" key={d} className={dados.diferenciais.includes(d) ? 'ativo' : ''} onClick={() => alternarDiferencial(d)}>
              {dados.diferenciais.includes(d) && <Icone nome="check" tamanho={14} />}{d}
            </button>
          ))}
        </div>
        <div className="vte-servico-linha" style={{ marginTop: 10 }}>
          <input value={novoDiferencial} onChange={(e) => setNovoDiferencial(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); somarDiferencial() } }} placeholder="Outro (ex.: Trabalho com seguro)" maxLength={40} />
          <button type="button" className="botao" onClick={somarDiferencial}>Pôr</button>
        </div>
      </fieldset>

      <fieldset id="vte-onde">
        <legend>📍 Onde e quando</legend>
        <label>Onde atende<input value={dados.atende} onChange={(e) => set('atende', e.target.value)} maxLength={120} placeholder="Ex.: Canoas, Esteio e Porto Alegre" /></label>
        <label>Horário<input value={dados.horario} onChange={(e) => set('horario', e.target.value)} maxLength={80} placeholder="Ex.: Segunda a sábado, das 7h às 18h" /></label>
        <label>Instagram (opcional)<input value={dados.instagram} onChange={(e) => set('instagram', e.target.value)} maxLength={60} placeholder="@seuperfil" autoCapitalize="off" /></label>
        <p className="dica">Nome, profissão, cidade, WhatsApp e logo vêm de <a href="#/perfil">Meus dados</a>.</p>
      </fieldset>

      <fieldset>
        <legend>🖼️ Foto de capa <small className="opcional">(opcional)</small></legend>
        <button type="button" className="vte-capa" onClick={() => inputCapa.current.click()} style={{ '--cor': perfil.cor || '#0f766e' }}>
          {dados.capa?.url || dados.capa?.previa ? <img src={dados.capa.url || dados.capa.previa} alt="Capa" /> : <span><Icone nome="imagem" tamanho={28} />Toque para escolher a foto de capa</span>}
          {dados.capa?.enviando && <span className="vte-carregando">Enviando...</span>}
        </button>
        <p className="dica">Uma foto bonita de um trabalho seu. Se não escolher, usamos a primeira foto dos trabalhos.</p>
        <input ref={inputCapa} type="file" accept="image/*" hidden onChange={(e) => { trocarCapa(e.target.files[0]); e.target.value = '' }} />
      </fieldset>

      <fieldset>
        <legend>Endereço e publicação</legend>
        <CampoEndereco valor={endereco} mudar={mudarEndereco} situacao={situacao} />
        {endereco !== v.endereco && <p className="dica">Atenção: o link antigo para de funcionar.</p>}
        <label className="vte-interruptor">
          <input type="checkbox" checked={publicada} onChange={(e) => setPublicada(e.target.checked)} />
          <span>Vitrine no ar (qualquer pessoa com o link pode ver)</span>
        </label>
      </fieldset>

      {!pro && <Cadeado recurso="vitrine" />}

      {erro && <p className="erro">{erro}</p>}
      <div className="barra-fixa">
        <a className="botao" href={link} target="_blank" rel="noreferrer">Ver</a>
        <button type="button" className="botao principal grande" onClick={salvar} disabled={salvando || enviando}>{salvando ? 'Salvando...' : enviando ? 'Enviando fotos...' : 'Salvar'}</button>
      </div>
    </section>
  )
}

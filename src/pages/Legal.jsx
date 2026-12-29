import { useEffect, useState } from 'react'
import { supabase, nuvemAtiva, PLANOS } from '../lib/supabase.js'
import { linkWhatsApp, dinheiro } from '../lib/formato.js'
import { RESPONSAVEL, VERSAO_TERMOS } from '../lib/legal.js'

// Termos de Uso (#/termos) e Política de Privacidade (#/privacidade).
// Abrem sem precisar de conta. Mudou algo importante? Troque a VERSAO_TERMOS em src/lib/legal.js.

const dataVersao = VERSAO_TERMOS.split('-').reverse().join('/')

function useWhatsSuporte() {
  const [zap, setZap] = useState('')
  useEffect(() => {
    if (!nuvemAtiva) return
    supabase.from('config').select('whatsapp').eq('id', 1).maybeSingle().then(({ data }) => setZap(data?.whatsapp || ''), () => {})
  }, [])
  return zap
}

export function Contato() {
  const zap = useWhatsSuporte()
  return (
    <ul>
      {RESPONSAVEL.email && <li>E-mail: <a href={`mailto:${RESPONSAVEL.email}`}>{RESPONSAVEL.email}</a></li>}
      {zap && <li>WhatsApp: <a href={linkWhatsApp(zap, 'Olá! Tenho uma dúvida sobre o OrçaFechou.')} target="_blank" rel="noreferrer">falar com o suporte</a></li>}
      {!RESPONSAVEL.email && !zap && <li>Pelos canais de atendimento informados no app.</li>}
    </ul>
  )
}

const quem = () => `${RESPONSAVEL.nome}${RESPONSAVEL.documento ? `, ${RESPONSAVEL.documento}` : ''}, ${RESPONSAVEL.local}`

function Moldura({ titulo, outro, children }) {
  const voltar = () => (history.length > 1 ? history.back() : (location.hash = '/'))
  return (
    <article className="legal">
      <button type="button" className="botao-link-simples voltar-legal" onClick={voltar}>← Voltar</button>
      <h1>{titulo}</h1>
      <p className="dica">Versão de {dataVersao}</p>
      {children}
      <p className="legal-rodape"><a href={outro.href}>{outro.texto}</a></p>
    </article>
  )
}

export function Termos() {
  const m = PLANOS?.mensal, a = PLANOS?.anual
  return (
    <Moldura titulo="Termos de Uso" outro={{ href: '#/privacidade', texto: 'Ler a Política de Privacidade' }}>
      <p className="legal-resumo">
        <strong>Resumo:</strong> o OrçaFechou é uma ferramenta para você montar e mandar orçamentos e recibos.
        Os preços, o serviço e o combinado com o seu cliente são seus. O Pix do cliente cai direto na sua conta:
        o app não recebe nem guarda esse dinheiro. O plano grátis tem limite por mês e o Pro é pago por Pix, sem débito automático.
      </p>

      <h2>1. Quem somos e o que é o app</h2>
      <p>
        O OrçaFechou (orcafechou.vercel.app) é mantido por {quem()} (&quot;nós&quot;). É um aplicativo na internet que ajuda
        profissionais autônomos e pequenos negócios (&quot;você&quot;) a criar orçamentos e recibos, enviar pelo WhatsApp,
        acompanhar quem abriu e aprovou, e mostrar ao cliente uma chave Pix e um QR Code para pagamento.
      </p>
      <p>Ao criar a conta e marcar &quot;Li e aceito&quot;, você concorda com estes Termos e com a Política de Privacidade. Se não concordar, não use o app.</p>

      <h2>2. Quem pode usar</h2>
      <ul>
        <li>Pessoas com 18 anos ou mais, ou empresas representadas por quem tenha poderes para isso.</li>
        <li>Você deve informar um e-mail seu e verdadeiro e guardar sua senha. Tudo que for feito com a sua conta é responsabilidade sua. Se achar que alguém entrou nela, troque a senha e fale com a gente.</li>
      </ul>

      <h2>3. Planos e pagamento</h2>
      <ul>
        <li><strong>Grátis:</strong> permite criar um número limitado de orçamentos por mês. O limite atual aparece na tela &quot;Seja Pro&quot; da sua conta. Recibos e os recursos básicos continuam liberados.</li>
        <li>
          <strong>Pro:</strong> orçamentos ilimitados e recursos extras, pelos valores mostrados na tela &quot;Seja Pro&quot;
          {m && a ? ` (hoje ${dinheiro(m.valor)} por mês ou ${dinheiro(a.valor)} por ano)` : ''}.
        </li>
        <li>O pagamento do Pro é feito por Pix, de uma vez, pelo período escolhido. <strong>Não há débito automático nem fidelidade</strong>: se não renovar, a conta volta para o plano grátis no fim do período, sem perder os orçamentos já feitos.</li>
        <li>Enquanto o pagamento for conferido manualmente, a liberação do Pro pode levar algumas horas (em geral no mesmo dia). Para conferir, podemos pedir o comprovante.</li>
        <li><strong>Direito de arrependimento:</strong> como a compra é feita pela internet, você pode desistir em até 7 dias depois do pagamento e receber o valor de volta, como manda o Código de Defesa do Consumidor (art. 49). Basta pedir pelos nossos contatos.</li>
        <li>Preços, limites e recursos dos planos podem mudar. Mudanças de preço não afetam um período que você já pagou. Quem assinou pelo preço de lançamento mantém esse valor ao renovar, como explica o <a href="#/contrato-pro">Contrato do Pro</a>.</li>
      </ul>

      <h2>4. O que é responsabilidade sua</h2>
      <ul>
        <li>Os preços, descrições, prazos, garantias e condições que você coloca nos orçamentos e recibos, e o serviço que você presta.</li>
        <li>A sua relação com o seu cliente: combinado, cobrança, entrega, garantia, reclamações e devoluções. O OrçaFechou não faz parte desse negócio.</li>
        <li>Conferir a sua chave Pix. O pagamento do seu cliente vai direto para a conta da chave que você cadastrou. Nós não recebemos, não guardamos e não temos como estornar esse dinheiro.</li>
        <li>Impostos, nota fiscal, MEI e demais obrigações do seu negócio. O recibo do app é um comprovante simples e <strong>não substitui a nota fiscal</strong> quando ela for obrigatória.</li>
        <li>Ter autorização para usar os dados dos seus clientes (nome, telefone, endereço) e usá-los só para atender esse cliente. Veja a Política de Privacidade.</li>
      </ul>

      <h2>5. Sugestões automáticas (voz, foto e calculadora)</h2>
      <p>
        O app pode sugerir itens e valores a partir do que você fala, de fotos (com inteligência artificial, no Pro) ou da
        calculadora de preço e lucro. <strong>Essas sugestões são estimativas e podem errar.</strong> Confira tudo antes de mandar
        ao cliente: o valor final é decisão sua.
      </p>

      <h2>6. O que não é permitido</h2>
      <ul>
        <li>Usar o app para enganar pessoas, aplicar golpes, cobrar valores falsos ou se passar por outra pessoa ou empresa.</li>
        <li>Colocar conteúdo ilegal, ofensivo ou que viole direitos de outras pessoas (inclusive logos e marcas que não são suas).</li>
        <li>Tentar invadir, copiar, sobrecarregar ou burlar os limites do app.</li>
      </ul>
      <p>Se isso acontecer, podemos suspender ou encerrar a conta, avisando sempre que possível.</p>

      <h2>7. Funcionamento do app</h2>
      <ul>
        <li>Trabalhamos para o app ficar no ar e seus dados seguros, mas podem acontecer falhas, pausas para manutenção ou problemas de internet e de serviços de terceiros. Por isso, guarde cópia do que for importante (em &quot;Meus dados&quot; dá para baixar uma cópia de segurança).</li>
        <li>Nós respondemos pelos danos que causarmos, nos termos da lei. Não respondemos por negócios entre você e seus clientes, por valores que você cobrou ou deixou de cobrar, nem por falhas causadas por você, pelo seu aparelho ou pela sua internet.</li>
        <li>O nome OrçaFechou, a marca e o código do app são nossos. Os seus orçamentos, sua logo e seus dados continuam seus.</li>
      </ul>

      <h2>8. Cancelar e excluir a conta</h2>
      <p>
        Você pode parar de usar quando quiser. Para excluir a conta e os dados, peça pelos contatos abaixo. Também podemos encerrar
        o app no futuro; nesse caso, avisaremos com pelo menos 30 dias de antecedência para você baixar seus dados, e devolveremos
        proporcionalmente o valor de períodos pagos e não usados.
      </p>

      <h2>9. Mudanças nestes Termos</h2>
      <p>Se mudarmos algo importante, avisaremos no app e pediremos que você aceite a nova versão. A data da versão fica no topo da página.</p>

      <h2>10. Lei e foro</h2>
      <p>Estes Termos seguem as leis do Brasil. Eventuais disputas podem ser resolvidas no foro da sua cidade, quando você for consumidor, como prevê o Código de Defesa do Consumidor.</p>

      <h2>11. Contato</h2>
      <Contato />
    </Moldura>
  )
}

export function Privacidade() {
  return (
    <Moldura titulo="Política de Privacidade" outro={{ href: '#/termos', texto: 'Ler os Termos de Uso' }}>
      <p className="legal-resumo">
        <strong>Resumo:</strong> guardamos só o necessário para o app funcionar. Não vendemos seus dados, não mostramos anúncios
        e não usamos ferramentas de rastreamento. Os dados dos seus clientes são seus: só usamos para mostrar o orçamento a quem você mandou.
        Você pode pedir uma cópia ou a exclusão dos seus dados quando quiser.
      </p>
      <p>Esta Política explica como o OrçaFechou trata dados pessoais, de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>

      <h2>1. Quem é o responsável</h2>
      <p>
        O responsável (controlador) pelos dados da sua conta é {quem()}. Os canais de contato, inclusive para assuntos de
        proteção de dados, estão no fim desta página.
      </p>
      <p>
        <strong>Dados dos seus clientes:</strong> quando você coloca nome, telefone, endereço ou outros dados de um cliente
        no orçamento, quem decide sobre esses dados é você (controlador). O OrçaFechou apenas guarda e mostra esses dados a seu
        pedido (operador). Se o seu cliente pedir algo sobre os dados dele, ele deve falar com você; se precisar, ajudamos.
      </p>

      <h2>2. Quais dados guardamos</h2>
      <ul>
        <li><strong>Conta:</strong> e-mail e senha (a senha é guardada embaralhada, ninguém consegue ler), data de criação e a data em que você aceitou estes termos.</li>
        <li><strong>Seus dados profissionais:</strong> nome ou nome do negócio, profissão, WhatsApp, cidade, CPF/CNPJ (opcional), chave Pix e nome do recebedor, logo e cor.</li>
        <li><strong>Orçamentos, recibos e catálogo:</strong> tudo que você digita neles, incluindo os dados de clientes que você colocar.</li>
        <li><strong>Movimento do orçamento:</strong> quando o cliente abre o link (data e hora) e quando aprova (data, hora e o nome que ele digitar). Não guardamos o IP nem a localização de quem abre.</li>
        <li><strong>Plano:</strong> pedidos de Pro, plano, valor, datas e situação do pagamento. Se você mandar comprovante pelo WhatsApp, ele fica na conversa do WhatsApp.</li>
        <li><strong>Uso da IA de fotos (Pro):</strong> quantas vezes você usou no mês e o custo, para controlar o limite.</li>
      </ul>
      <p>
        <strong>Só no seu aparelho:</strong> a calculadora de preço e lucro (seus gastos e margens) e algumas preferências ficam
        guardadas apenas no navegador do seu celular ou computador e não são enviadas para nós.
      </p>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Fazer o app funcionar: criar sua conta, guardar e sincronizar seus orçamentos, gerar o link e o Pix para o cliente (execução do contrato).</li>
        <li>Controlar o plano grátis e o Pro e conferir pagamentos (execução do contrato e obrigações legais).</li>
        <li>Segurança, prevenção de fraude e de abuso (legítimo interesse).</li>
        <li>Falar com você sobre a sua conta, o plano e mudanças importantes. Se um dia mandarmos novidades e promoções, você poderá pedir para não receber.</li>
      </ul>
      <p>Não vendemos nem alugamos dados. Não usamos seus dados nem os dos seus clientes para anúncios.</p>

      <h2>4. Com quem os dados são compartilhados</h2>
      <p>Só com serviços que fazem o app funcionar, cada um para a sua parte:</p>
      <ul>
        <li><strong>Supabase:</strong> banco de dados e login (servidores no Brasil, em São Paulo).</li>
        <li><strong>Vercel:</strong> hospedagem do site (servidores que podem ficar fora do Brasil).</li>
        <li><strong>Anthropic:</strong> só quando você usa os recursos com IA (orçamento por foto, áudio que a IA arruma e o &quot;Fala que eu monto&quot;). As fotos e o texto vão para a IA gerar a sugestão; nós não guardamos as fotos. A Anthropic fica nos Estados Unidos.</li>
        <li><strong>Reconhecimento de voz do seu celular:</strong> quando você usa &quot;Falar o orçamento&quot;, o áudio é transformado em texto pelo próprio navegador (Google, Apple ou outro, conforme o aparelho), segundo as regras de privacidade deles. Nós recebemos só o texto, e o áudio não é guardado pelo app.</li>
        <li><strong>WhatsApp:</strong> quando você toca em enviar pelo WhatsApp, a mensagem sai pelo seu próprio WhatsApp.</li>
        <li><strong>Seu cliente:</strong> quem tem o link de um orçamento vê o que está nele (seus dados profissionais, chave Pix, itens, valores e dados do cliente). Mande o link só para quem deve ver.</li>
        <li><strong>Autoridades:</strong> quando a lei ou uma ordem judicial exigir.</li>
      </ul>
      <p>
        Alguns desses serviços ficam fora do Brasil. Nesses casos, a transferência acontece porque é necessária para prestar o
        serviço que você pediu e com empresas que adotam medidas de segurança, conforme a LGPD.
      </p>

      <h2>5. Cookies e armazenamento no aparelho</h2>
      <p>
        Não usamos cookies de propaganda nem ferramentas de rastreamento. O app guarda no seu aparelho apenas o necessário para
        funcionar: o login, uma cópia dos seus orçamentos para abrir mais rápido e preferências. Ao sair da conta, essa cópia é apagada do aparelho.
      </p>

      <h2>6. Por quanto tempo guardamos</h2>
      <ul>
        <li>Enquanto sua conta existir.</li>
        <li>Quando você pedir a exclusão, apagamos a conta e os dados em até 15 dias. Podemos manter apenas o que a lei obriga (por exemplo, registros de pagamento) e pelo prazo que ela exigir.</li>
        <li>Orçamentos que você apagar saem da conta na hora.</li>
      </ul>

      <h2>7. Segurança</h2>
      <p>
        Usamos conexão protegida (HTTPS), senha embaralhada e regras no banco de dados para que cada conta só veja o que é dela.
        Nenhum sistema é 100% seguro: se acontecer um incidente que possa trazer risco a você, avisaremos você e a ANPD, como manda a lei.
      </p>

      <h2>8. Seus direitos</h2>
      <p>Pela LGPD, você pode, a qualquer momento e sem custo:</p>
      <ul>
        <li>confirmar se tratamos seus dados e ter acesso a eles;</li>
        <li>corrigir dados errados ou desatualizados (a maioria você mesmo corrige em &quot;Meus dados&quot;);</li>
        <li>pedir uma cópia dos seus dados (em &quot;Meus dados&quot; você já baixa uma cópia de segurança);</li>
        <li>pedir a exclusão dos dados e da conta;</li>
        <li>saber com quem compartilhamos e revogar consentimentos;</li>
        <li>reclamar na Autoridade Nacional de Proteção de Dados (ANPD), em gov.br/anpd.</li>
      </ul>
      <p>Para pedir, use os contatos abaixo. Respondemos em até 15 dias.</p>

      <h2>9. Menores de idade</h2>
      <p>O app é para maiores de 18 anos. Não criamos contas para menores de propósito.</p>

      <h2>10. Mudanças nesta Política</h2>
      <p>Se mudarmos algo importante, avisaremos no app e pediremos que você aceite a nova versão.</p>

      <h2>11. Contato</h2>
      <Contato />
    </Moldura>
  )
}

// Modelos prontos: o profissional escolhe a profissão e o orçamento já vem montado.
// Os valores são REFERÊNCIA (média de mercado no RS, dez/2026), só pra não começar do zero:
// a tela sempre pede pra conferir e trocar pelo preço da pessoa.
// Se o serviço já foi usado antes, o app puxa o último preço que ela cobrou.
//
// Pra adicionar uma profissão: copie um bloco, mude o id (único), o nome e os itens.
// "busca" são outras palavras que a pessoa pode digitar pra achar (sinônimos, apelidos).
// detalhe (opcional): a observação que aparece embaixo do item, em letra menor (ex.: "Inclui: ...").
const s = (desc, valor = '', qtd = '1', detalhe) => ({ desc, qtd, valor, tipo: 'servico', ...(detalhe ? { detalhe } : {}) })
const m = (desc, valor = '', qtd = '1', detalhe) => ({ desc, qtd, valor, tipo: 'material', ...(detalhe ? { detalhe } : {}) })

export const GRUPOS = [
  { id: 'ar', nome: 'Ar e refrigeração', icone: '❄️' },
  { id: 'eletrica', nome: 'Elétrica e segurança', icone: '⚡' },
  { id: 'hidraulica', nome: 'Hidráulica e gás', icone: '🚿' },
  { id: 'obra', nome: 'Construção e reforma', icone: '🧱' },
  { id: 'acabamento', nome: 'Pintura e acabamento', icone: '🎨' },
  { id: 'madeira', nome: 'Móveis, metal e vidro', icone: '🪚' },
  { id: 'casa', nome: 'Casa e limpeza', icone: '🧽' },
  { id: 'jardim', nome: 'Jardim, piscina e pragas', icone: '🌿' },
  { id: 'eletro', nome: 'Conserto de aparelhos', icone: '🔌' },
  { id: 'auto', nome: 'Carro e moto', icone: '🚗' },
  { id: 'transporte', nome: 'Frete e mudança', icone: '🚚' },
  { id: 'beleza', nome: 'Beleza e estética', icone: '💇' },
  { id: 'saude', nome: 'Saúde e bem-estar', icone: '💆' },
  { id: 'eventos', nome: 'Festas e eventos', icone: '🎉' },
  { id: 'comida', nome: 'Comida e doces', icone: '🍰' },
  { id: 'criativo', nome: 'Foto, vídeo e design', icone: '📸' },
  { id: 'tecnologia', nome: 'Informática e internet', icone: '💻' },
  { id: 'servicos', nome: 'Aulas, pets e outros', icone: '📚' },
]

export const MODELOS = [
  // ───── Ar e refrigeração
  {
    id: 'ar-instalacao', grupo: 'ar', icone: '❄️', nome: 'Ar-condicionado: instalação', profissao: 'Instalação e manutenção de ar-condicionado',
    busca: 'climatizacao split refrigeracao instalador ar condicionado', destaque: true,
    itens: [
      s('Instalação de ar-condicionado split 12.000 BTUs', '450'),
      s('Infraestrutura (passagem de tubulação e dreno)', '150'),
      m('Tubulação de cobre isolada (metro)', '75', '3'),
      m('Suporte para condensadora', '90'),
      m('Cabo elétrico PP (metro)', '8', '5'),
      m('Mangueira de dreno (metro)', '6', '3'),
    ],
    garantia: '90 dias na instalação (não inclui defeito de fábrica do aparelho)',
    prazo: '1 dia',
    obs: 'Ponto elétrico e disjuntor exclusivos por conta do cliente, se ainda não houver.\nFuro em parede de concreto ou acima de 3 m pode ter custo adicional.',
  },
  {
    id: 'ar-limpeza', grupo: 'ar', icone: '❄️', nome: 'Ar-condicionado: limpeza', profissao: 'Instalação e manutenção de ar-condicionado',
    busca: 'higienizacao split limpeza ar condicionado',
    itens: [s('Limpeza completa (higienização) split até 12.000 BTUs', '180'), s('Aplicação de bactericida', '40')],
    garantia: '30 dias no serviço', prazo: 'Cerca de 2 horas por aparelho',
    obs: 'Recomendado a cada 6 meses para economia de energia e saúde.',
  },
  {
    id: 'ar-manutencao', grupo: 'ar', icone: '❄️', nome: 'Ar-condicionado: conserto', profissao: 'Instalação e manutenção de ar-condicionado',
    busca: 'recarga gas split conserto ar condicionado',
    itens: [s('Visita técnica e diagnóstico', '100'), s('Recarga de gás refrigerante', '250'), m('Gás refrigerante (kg)', '90')],
    garantia: '90 dias no serviço e nas peças trocadas', prazo: '1 dia',
    obs: 'Se o orçamento for aprovado, o valor da visita é descontado.',
  },
  {
    id: 'refrigeracao', grupo: 'ar', icone: '🧊', nome: 'Geladeira e freezer', profissao: 'Técnico de refrigeração',
    busca: 'refrigeracao geladeira freezer frigobar expositor camara fria',
    itens: [s('Visita técnica e diagnóstico', '90'), s('Troca de compressor / recarga de gás', '380'), m('Peças (relé, termostato, filtro)', '120')],
    garantia: '90 dias no serviço e nas peças', prazo: '1 a 2 dias', obs: '',
  },

  // ───── Elétrica e segurança
  {
    id: 'eletrica', grupo: 'eletrica', icone: '⚡', nome: 'Eletricista', profissao: 'Eletricista',
    busca: 'eletrica luz tomada disjuntor fiacao chuveiro quadro', destaque: true,
    itens: [s('Troca de disjuntor', '80', '1', 'Inclui: desligar o quadro, trocar o disjuntor e testar o circuito.'), s('Instalação de tomada', '60', '2'), m('Disjuntor', '35'), m('Tomada 10A', '18', '2')],
    garantia: '90 dias no serviço', prazo: '1 dia', obs: '',
  },
  {
    id: 'eletrica-quadro', grupo: 'eletrica', icone: '⚡', nome: 'Eletricista: quadro e fiação', profissao: 'Eletricista',
    busca: 'eletrica quadro distribuicao fiacao refazer instalacao eletrica padrao ceee rge',
    itens: [s('Montagem de quadro de distribuição', '450'), s('Troca de fiação (por ponto)', '45', '10'), m('Quadro de distribuição 12 disjuntores', '180'), m('Cabo flexível 2,5 mm (rolo 100 m)', '260')],
    garantia: '1 ano no serviço', prazo: '2 dias', obs: 'Ligação no padrão da concessionária não incluída.',
  },
  {
    id: 'eletrica-chuveiro', grupo: 'eletrica', icone: '⚡', nome: 'Eletricista: chuveiro e iluminação', profissao: 'Eletricista',
    busca: 'chuveiro resistencia luminaria lustre led spot iluminacao ventilador de teto',
    itens: [s('Instalação de chuveiro', '90'), s('Instalação de luminária / lustre', '70', '3'), s('Instalação de ventilador de teto', '120'), m('Fita/perfil de LED e materiais', '150')],
    garantia: '90 dias no serviço', prazo: '1 dia', obs: '',
  },
  {
    id: 'energia-solar', grupo: 'eletrica', icone: '☀️', nome: 'Energia solar', profissao: 'Instalador de energia solar',
    busca: 'placa solar fotovoltaica painel solar inversor',
    itens: [s('Projeto e homologação na concessionária', '1500'), s('Instalação do sistema (por placa)', '180', '10'), m('Placa solar 550 W', '750', '10'), m('Inversor', '3800'), m('Estrutura, cabos e proteção', '1800')],
    garantia: '1 ano na instalação (placas e inversor com garantia do fabricante)', prazo: '30 a 60 dias com homologação', obs: '',
  },
  {
    id: 'cameras', grupo: 'eletrica', icone: '📹', nome: 'Câmeras de segurança', profissao: 'Instalador de câmeras e segurança eletrônica',
    busca: 'cftv camera seguranca monitoramento dvr alarme',
    itens: [s('Instalação de câmera (por ponto)', '120', '4'), s('Configuração no celular', '100'), m('Câmera Full HD', '180', '4'), m('Gravador DVR 4 canais', '450'), m('HD 1 TB', '380'), m('Cabos, conectores e fonte', '200')],
    garantia: '90 dias na instalação (equipamentos com garantia do fabricante)', prazo: '1 dia', obs: '',
  },
  {
    id: 'alarme', grupo: 'eletrica', icone: '🚨', nome: 'Alarme e cerca elétrica', profissao: 'Instalador de alarme e cerca elétrica',
    busca: 'alarme cerca eletrica concertina sensor seguranca',
    itens: [s('Instalação de cerca elétrica (metro)', '18', '40'), s('Instalação de central de alarme', '200'), m('Central de choque', '450'), m('Hastes, fio e isoladores', '600'), m('Sensor de presença', '70', '3')],
    garantia: '90 dias na instalação', prazo: '1 a 2 dias', obs: '',
  },
  {
    id: 'portao', grupo: 'eletrica', icone: '🚪', nome: 'Portão eletrônico', profissao: 'Instalador de portão eletrônico',
    busca: 'motor portao automatico controle remoto interfone',
    itens: [s('Instalação de motor de portão', '350'), s('Programação de controles', '40'), m('Motor de portão deslizante', '1100'), m('Cremalheira (metro)', '35', '4'), m('Controle remoto', '35', '2')],
    garantia: '6 meses na instalação', prazo: '1 dia', obs: '',
  },
  {
    id: 'interfone', grupo: 'eletrica', icone: '🔔', nome: 'Interfone e fechadura', profissao: 'Instalador de interfone e fechadura eletrônica',
    busca: 'interfone porteiro eletronico fechadura digital video porteiro',
    itens: [s('Instalação de interfone / vídeo porteiro', '180'), s('Instalação de fechadura eletrônica', '150'), m('Vídeo porteiro', '650'), m('Fechadura eletrônica', '450')],
    garantia: '90 dias na instalação', prazo: '1 dia', obs: '',
  },

  // ───── Hidráulica e gás
  {
    id: 'encanador', grupo: 'hidraulica', icone: '🚿', nome: 'Encanador', profissao: 'Encanador',
    busca: 'hidraulica bombeiro hidraulico vazamento cano torneira registro', destaque: true,
    itens: [s('Conserto de vazamento', '150', '1', 'Inclui: achar o vazamento, trocar a peça e testar.'), s('Troca de torneira/registro', '80'), m('Peças e conexões', '60')],
    garantia: '90 dias no serviço', prazo: '1 dia', obs: '',
  },
  {
    id: 'desentupidor', grupo: 'hidraulica', icone: '🪠', nome: 'Desentupidora', profissao: 'Desentupidora',
    busca: 'desentupimento esgoto pia vaso ralo fossa caixa de gordura',
    itens: [s('Desentupimento de pia / ralo', '150'), s('Desentupimento de vaso sanitário', '180'), s('Limpeza de caixa de gordura', '220')],
    garantia: '30 dias no serviço', prazo: 'No mesmo dia', obs: 'Se for preciso quebrar piso ou parede, o valor é combinado antes.',
  },
  {
    id: 'caixa-dagua', grupo: 'hidraulica', icone: '💧', nome: 'Limpeza de caixa d\'água', profissao: 'Limpeza de caixa d\'água',
    busca: 'caixa dagua reservatorio cisterna higienizacao',
    itens: [s('Limpeza e higienização de caixa d\'água até 1.000 L', '200'), s('Troca de boia', '60'), m('Boia e materiais', '45')],
    garantia: '30 dias no serviço', prazo: 'Cerca de 3 horas', obs: 'Recomendado a cada 6 meses.',
  },
  {
    id: 'gas', grupo: 'hidraulica', icone: '🔥', nome: 'Gás e aquecedor', profissao: 'Instalador de gás e aquecedor',
    busca: 'gas encanado aquecedor a gas fogao botijao gn glp',
    itens: [s('Instalação de aquecedor a gás', '350'), s('Teste de estanqueidade (vazamento)', '150'), m('Tubulação e conexões de gás', '250'), m('Registro e regulador', '90')],
    garantia: '6 meses no serviço', prazo: '1 dia', obs: '',
  },
  {
    id: 'limpa-fossa', grupo: 'hidraulica', icone: '🚛', nome: 'Limpa-fossa', profissao: 'Limpa-fossa',
    busca: 'fossa septica sumidouro caminhao limpa fossa esgotamento',
    itens: [s('Esgotamento de fossa até 5.000 L', '550'), s('Taxa de deslocamento', '80')],
    garantia: '', prazo: 'Agendamento em até 2 dias', obs: '',
  },

  // ───── Construção e reforma
  {
    id: 'pedreiro', grupo: 'obra', icone: '🧱', nome: 'Pedreiro', profissao: 'Pedreiro',
    busca: 'pedreiro obra reboco alvenaria muro construcao mestre de obras', destaque: true,
    itens: [s('Assentamento de piso (m²)', '45', '20', 'Inclui: nivelar, assentar e rejuntar. Não inclui tirar o piso antigo.'), s('Reboco de parede (m²)', '35', '10'), m('Argamassa (saco)', '32', '10')],
    garantia: '6 meses na mão de obra', prazo: '5 dias', obs: '',
  },
  {
    id: 'pedreiro-muro', grupo: 'obra', icone: '🧱', nome: 'Pedreiro: muro e alvenaria', profissao: 'Pedreiro',
    busca: 'muro parede tijolo bloco alvenaria baldrame',
    itens: [s('Levantamento de muro (m²)', '75', '20'), s('Reboco dos dois lados (m²)', '35', '40'), m('Tijolo / bloco (milheiro)', '1100'), m('Cimento (saco 50 kg)', '38', '10'), m('Areia e brita (m³)', '160', '3')],
    garantia: '1 ano na mão de obra', prazo: '7 a 10 dias', obs: '',
  },
  {
    id: 'azulejista', grupo: 'obra', icone: '🟫', nome: 'Azulejista / piso', profissao: 'Azulejista',
    busca: 'piso ceramica porcelanato azulejo revestimento assentador rejunte',
    itens: [s('Assentamento de porcelanato (m²)', '60', '25'), s('Rodapé (metro)', '15', '20'), m('Argamassa AC-III (saco)', '45', '10'), m('Rejunte e niveladores', '120')],
    garantia: '1 ano na mão de obra', prazo: '4 dias', obs: 'Piso comprado pelo cliente. Sobra recomendada de 10%.',
  },
  {
    id: 'reforma-banheiro', grupo: 'obra', icone: '🛁', nome: 'Reforma de banheiro', profissao: 'Reformas em geral',
    busca: 'reforma banheiro box revestimento vaso pia',
    itens: [s('Demolição e retirada de entulho', '600'), s('Troca de revestimento parede e piso (m²)', '70', '20'), s('Hidráulica do banheiro', '800'), s('Instalação de louças e metais', '350'), m('Argamassa, rejunte e impermeabilizante', '700')],
    garantia: '1 ano na mão de obra', prazo: '10 a 15 dias', obs: 'Revestimentos, louças e metais por conta do cliente, se não listados.',
  },
  {
    id: 'reforma-geral', grupo: 'obra', icone: '🏠', nome: 'Reformas em geral', profissao: 'Reformas em geral',
    busca: 'reforma faz tudo marido de aluguel obra pequenos reparos manutencao predial',
    itens: [s('Mão de obra (diária)', '280', '5'), s('Ajudante (diária)', '160', '5'), m('Materiais', '1500'), s('Retirada de entulho', '350')],
    garantia: '6 meses na mão de obra', prazo: '5 dias úteis', obs: '',
  },
  {
    id: 'marido-aluguel', grupo: 'obra', icone: '🔧', destaque: true, nome: 'Marido de aluguel / faz-tudo', profissao: 'Marido de aluguel',
    busca: 'faz tudo pequenos reparos quadro cortina varal prateleira instalar',
    itens: [s('Instalação de suporte de TV', '120'), s('Instalação de cortina / persiana', '80'), s('Pequenos reparos (hora)', '70', '2'), m('Buchas, parafusos e materiais', '40')],
    garantia: '90 dias no serviço', prazo: '1 dia', obs: '',
  },
  {
    id: 'gesseiro', grupo: 'obra', icone: '⬜', nome: 'Gesso e drywall', profissao: 'Gesseiro',
    busca: 'gesso drywall forro sanca rebaixamento parede de gesso',
    itens: [s('Forro de gesso (m²)', '65', '20'), s('Sanca de gesso (metro)', '55', '12'), m('Placas, perfis e massa', '900')],
    garantia: '1 ano na mão de obra', prazo: '3 a 5 dias', obs: '',
  },
  {
    id: 'telhado', grupo: 'obra', icone: '🪜', nome: 'Telhado e calhas', profissao: 'Telhadista',
    busca: 'telhado telha goteira infiltracao calha rufo cumeeira telhadista',
    itens: [s('Revisão de telhado e troca de telhas (m²)', '35', '30'), s('Instalação de calha (metro)', '45', '12'), m('Telhas', '6', '60'), m('Calha galvanizada (metro)', '55', '12')],
    garantia: '1 ano no serviço', prazo: '2 a 3 dias', obs: 'Serviço depende do tempo (não trabalhamos com chuva).',
  },
  {
    id: 'impermeabilizacao', grupo: 'obra', icone: '💦', nome: 'Impermeabilização', profissao: 'Impermeabilizador',
    busca: 'infiltracao umidade mofo laje manta asfaltica impermeabilizar',
    itens: [s('Impermeabilização de laje (m²)', '55', '40'), s('Tratamento de umidade em parede (m²)', '60', '10'), m('Manta líquida / asfáltica', '1200')],
    garantia: '2 anos no serviço', prazo: '3 dias', obs: '',
  },
  {
    id: 'calheiro-concreto', grupo: 'obra', icone: '🛣️', nome: 'Calçada e concreto', profissao: 'Pedreiro',
    busca: 'calcada contrapiso concreto piso de concreto garagem paver laje',
    itens: [s('Contrapiso / calçada de concreto (m²)', '55', '30'), s('Assentamento de paver (m²)', '40', '30'), m('Concreto usinado (m³)', '520', '3'), m('Paver (m²)', '55', '30')],
    garantia: '1 ano na mão de obra', prazo: '3 a 5 dias', obs: '',
  },
  {
    id: 'demolicao', grupo: 'obra', icone: '🔨', nome: 'Demolição e entulho', profissao: 'Demolição e remoção de entulho',
    busca: 'demolicao entulho cacamba retirada quebrar',
    itens: [s('Demolição (m²)', '40', '20'), s('Carregamento de entulho', '250'), s('Caçamba 4 m³', '380')],
    garantia: '', prazo: '2 dias', obs: '',
  },
  {
    id: 'arquiteto', grupo: 'obra', icone: '📐', nome: 'Projeto (arquiteto/engenheiro)', profissao: 'Arquitetura e engenharia',
    busca: 'arquiteto engenheiro projeto planta art rrt regularizacao laudo',
    itens: [s('Levantamento no local', '400'), s('Projeto arquitetônico (m²)', '45', '80'), s('ART / RRT e aprovação na prefeitura', '1200')],
    garantia: '', prazo: '30 dias', obs: 'Taxas da prefeitura por conta do cliente.',
  },

  // ───── Pintura e acabamento
  {
    id: 'pintura', grupo: 'acabamento', icone: '🎨', nome: 'Pintura', profissao: 'Pintor',
    busca: 'pintor pintura parede tinta casa apartamento', destaque: true,
    itens: [s('Pintura de parede (m²)', '18', '30', 'Inclui: 2 demãos, proteção do piso e dos móveis e limpeza no final.'), s('Preparação: lixa e massa corrida', '250'), m('Tinta acrílica 18 L', '320', '1', 'Cor escolhida pelo cliente. Acabamento fosco.'), m('Massa corrida, lixa e fita', '120')],
    garantia: '6 meses na mão de obra', prazo: '3 dias', obs: 'Móveis devem estar afastados ou cobertos antes do início.',
  },
  {
    id: 'pintura-fachada', grupo: 'acabamento', icone: '🎨', nome: 'Pintura de fachada', profissao: 'Pintor',
    busca: 'fachada externa muro predio textura grafiato andaime',
    itens: [s('Lavagem com hidrojateamento (m²)', '8', '80'), s('Pintura externa 2 demãos (m²)', '22', '80'), s('Aluguel de andaime', '350'), m('Tinta acrílica premium 18 L', '420', '3'), m('Selador e fundo preparador', '220')],
    garantia: '1 ano na mão de obra', prazo: '5 a 7 dias', obs: 'Serviço depende do tempo.',
  },
  {
    id: 'textura', grupo: 'acabamento', icone: '🖌️', nome: 'Textura e grafiato', profissao: 'Pintor',
    busca: 'textura grafiato cimento queimado efeito decorativo',
    itens: [s('Aplicação de textura / grafiato (m²)', '30', '30'), m('Textura acrílica (balde 25 kg)', '160', '3')],
    garantia: '1 ano na mão de obra', prazo: '3 dias', obs: '',
  },
  {
    id: 'papel-parede', grupo: 'acabamento', icone: '🧻', nome: 'Papel de parede', profissao: 'Instalador de papel de parede',
    busca: 'papel de parede adesivo vinilico parede decorada',
    itens: [s('Aplicação de papel de parede (rolo)', '70', '4'), m('Papel de parede (rolo)', '120', '4'), m('Cola e materiais', '50')],
    garantia: '6 meses na aplicação', prazo: '1 dia', obs: '',
  },
  {
    id: 'piso-madeira', grupo: 'acabamento', icone: '🪵', nome: 'Piso laminado e vinílico', profissao: 'Instalador de pisos',
    busca: 'piso laminado vinilico taco sinteco raspagem assoalho',
    itens: [s('Instalação de piso laminado / vinílico (m²)', '35', '30'), s('Rodapé (metro)', '15', '25'), m('Manta e acessórios', '250')],
    garantia: '1 ano na instalação', prazo: '2 dias', obs: 'Piso comprado pelo cliente.',
  },
  {
    id: 'raspagem', grupo: 'acabamento', icone: '✨', nome: 'Raspagem e sinteco', profissao: 'Raspagem de piso',
    busca: 'raspagem sinteco taco parquet assoalho verniz bona',
    itens: [s('Raspagem e aplicação de verniz (m²)', '45', '30'), m('Verniz / sinteco', '450')],
    garantia: '1 ano no serviço', prazo: '3 dias', obs: 'O local deve ficar vazio e fechado por 48 h.',
  },
  {
    id: 'marmoraria', grupo: 'acabamento', icone: '🪨', nome: 'Marmoraria (granito)', profissao: 'Marmoraria',
    busca: 'granito marmore pia bancada soleira peitoril quartzo',
    itens: [s('Bancada de granito (metro linear)', '650', '2'), s('Instalação', '250'), m('Cuba inox', '280'), m('Soleiras / peitoris (metro)', '120', '3')],
    garantia: '1 ano na instalação', prazo: '7 a 10 dias', obs: 'Medida final tirada no local.',
  },

  // ───── Móveis, metal e vidro
  {
    id: 'marceneiro', grupo: 'madeira', icone: '🪚', nome: 'Marceneiro (móveis sob medida)', profissao: 'Marceneiro',
    busca: 'marcenaria moveis planejados sob medida armario cozinha roupeiro mdf',
    itens: [
      s('Projeto 3D', '300', '1', 'Inclui: medição no local, projeto em 3D e até 2 ajustes antes de fabricar.'),
      s('Armário de cozinha em MDF (metro linear)', '1600', '3', 'Inclui: armários de cima e de baixo, MDF 15 mm branco, portas com dobradiça com amortecedor e puxadores.'),
      s('Dormitório infantil', '4500', '1', 'Inclui: cama, guarda-roupa 3 portas, criado-mudo e escrivaninha em MDF branco, puxadores e corrediças.'),
      s('Instalação', '600', '1', 'Montagem e fixação de todos os móveis no local, com nivelamento e limpeza no final.'),
      m('Ferragens (corrediças e dobradiças)', '650', '1', 'Corrediças telescópicas e dobradiças com amortecedor.'),
    ],
    garantia: '1 ano nos móveis', prazo: '30 dias', obs: '',
  },
  {
    id: 'carpinteiro', grupo: 'madeira', icone: '🪵', nome: 'Carpinteiro', profissao: 'Carpinteiro',
    busca: 'carpintaria madeira deck pergolado estrutura telhado porta',
    itens: [s('Deck de madeira (m²)', '180', '12'), s('Pergolado (m²)', '220', '10'), m('Madeira tratada', '2200'), m('Parafusos, verniz e acessórios', '350')],
    garantia: '1 ano na mão de obra', prazo: '7 dias', obs: '',
  },
  {
    id: 'montador', grupo: 'madeira', icone: '🛠️', nome: 'Montador de móveis', profissao: 'Montador de móveis',
    busca: 'montagem moveis guarda roupa cama armario desmontagem',
    itens: [s('Montagem de guarda-roupa', '220'), s('Montagem de cama / cômoda', '120'), s('Montagem de painel de TV', '100'), s('Desmontagem', '80')],
    garantia: '90 dias na montagem', prazo: '1 dia', obs: '',
  },
  {
    id: 'serralheiro', grupo: 'madeira', icone: '⚙️', nome: 'Serralheiro', profissao: 'Serralheiro',
    busca: 'serralheria portao grade ferro solda metalon corrimao estrutura metalica',
    itens: [s('Portão de ferro sob medida (m²)', '550', '6'), s('Grade de janela (m²)', '380', '2'), s('Instalação', '300'), m('Pintura com fundo anticorrosivo', '250')],
    garantia: '1 ano na mão de obra', prazo: '10 dias', obs: '',
  },
  {
    id: 'vidraceiro', grupo: 'madeira', icone: '🪟', nome: 'Vidraceiro', profissao: 'Vidraceiro',
    busca: 'vidracaria vidro box janela espelho temperado sacada',
    itens: [s('Box de vidro temperado 8 mm (m²)', '420', '2'), s('Espelho sob medida (m²)', '320', '1'), s('Instalação', '150'), m('Kit de ferragens', '250')],
    garantia: '1 ano na instalação', prazo: '7 dias', obs: '',
  },
  {
    id: 'esquadrias', grupo: 'madeira', icone: '🪟', nome: 'Esquadrias de alumínio', profissao: 'Esquadrias de alumínio',
    busca: 'esquadria janela porta aluminio pvc fechamento sacada',
    itens: [s('Janela de alumínio de correr (m²)', '750', '2'), s('Porta de alumínio', '1800'), s('Instalação', '300')],
    garantia: '1 ano na instalação', prazo: '15 a 20 dias', obs: '',
  },
  {
    id: 'tapeceiro', grupo: 'madeira', icone: '🛋️', nome: 'Tapeceiro / estofador', profissao: 'Tapeceiro',
    busca: 'estofador tapecaria reforma de sofa cadeira estofado banco',
    itens: [s('Reforma de sofá 3 lugares', '950'), s('Reforma de cadeira (assento)', '90', '6'), m('Tecido (metro)', '65', '8'), m('Espuma D33', '280')],
    garantia: '6 meses no serviço', prazo: '10 dias', obs: 'Busca e entrega podem ter custo à parte.',
  },
  {
    id: 'chaveiro', grupo: 'madeira', icone: '🔑', nome: 'Chaveiro', profissao: 'Chaveiro',
    busca: 'chave fechadura abertura de porta copia cofre tetra',
    itens: [s('Abertura de porta', '120'), s('Troca de fechadura', '90'), m('Fechadura', '120'), m('Cópia de chave', '15', '3')],
    garantia: '90 dias no serviço', prazo: 'Na hora', obs: '',
  },

  // ───── Casa e limpeza
  {
    id: 'diarista', grupo: 'casa', icone: '🧽', nome: 'Diarista / faxina', profissao: 'Diarista',
    busca: 'faxineira faxina limpeza casa diaria empregada domestica',
    itens: [s('Faxina completa (diária)', '200'), s('Limpeza pós-obra (diária)', '320'), m('Produtos de limpeza', '50')],
    garantia: '', prazo: '1 dia', obs: 'Valor para casa de até 2 quartos.',
  },
  {
    id: 'limpeza-sofa', grupo: 'casa', icone: '🛋️', nome: 'Limpeza de sofá e estofados', profissao: 'Higienização de estofados',
    busca: 'higienizacao estofado sofa colchao tapete carpete impermeabilizacao',
    itens: [s('Higienização de sofá 3 lugares', '180'), s('Higienização de colchão casal', '150'), s('Impermeabilização de sofá', '250')],
    garantia: '', prazo: 'Secagem em 6 a 8 horas', obs: '',
  },
  {
    id: 'limpeza-pos-obra', grupo: 'casa', icone: '🧹', nome: 'Limpeza pós-obra', profissao: 'Limpeza pós-obra',
    busca: 'pos obra limpeza pesada vidros empresa de limpeza',
    itens: [s('Limpeza pós-obra (m²)', '9', '80'), s('Limpeza de vidros e esquadrias', '250'), m('Produtos e equipamentos', '120')],
    garantia: '', prazo: '1 a 2 dias', obs: '',
  },
  {
    id: 'lavagem-alta', grupo: 'casa', icone: '🫧', nome: 'Lavagem de alta pressão', profissao: 'Lavagem com hidrojato',
    busca: 'hidrojato lavadora alta pressao calcada telhado limpeza de pedra',
    itens: [s('Lavagem de calçada / pátio (m²)', '8', '60'), s('Lavagem de telhado (m²)', '10', '80')],
    garantia: '', prazo: '1 dia', obs: '',
  },
  {
    id: 'cuidador', grupo: 'casa', icone: '🧓', nome: 'Cuidador(a) de idosos', profissao: 'Cuidador de idosos',
    busca: 'cuidadora idoso acompanhante plantao home care',
    itens: [s('Plantão 12 horas', '220', '10'), s('Plantão noturno', '240', '4')],
    garantia: '', prazo: 'Mensal', obs: '',
  },
  {
    id: 'baba', grupo: 'casa', icone: '🧸', nome: 'Babá', profissao: 'Babá',
    busca: 'baba cuidadora de criancas bercarista',
    itens: [s('Diária (8 horas)', '180', '5'), s('Hora extra', '30')],
    garantia: '', prazo: 'Semanal', obs: '',
  },
  {
    id: 'passadeira', grupo: 'casa', icone: '👕', nome: 'Passadeira / lavanderia', profissao: 'Passadeira',
    busca: 'passar roupa lavar roupa lavanderia',
    itens: [s('Passar roupa (peça)', '3,50', '40'), s('Lavar e passar (kg)', '18', '5')],
    garantia: '', prazo: '2 dias', obs: '',
  },
  {
    id: 'cortinas', grupo: 'casa', icone: '🪟', nome: 'Cortinas e persianas', profissao: 'Cortinas e persianas',
    busca: 'cortina persiana rolo blackout trilho varao decoracao',
    itens: [s('Persiana rolô blackout (m²)', '220', '3'), s('Cortina de tecido sob medida (metro)', '180', '4'), s('Instalação', '120')],
    garantia: '6 meses na instalação', prazo: '10 dias', obs: '',
  },

  // ───── Jardim, piscina e pragas
  {
    id: 'jardineiro', grupo: 'jardim', icone: '🌿', nome: 'Jardinagem', profissao: 'Jardineiro',
    busca: 'jardineiro grama poda roçada paisagismo corte de grama',
    itens: [s('Corte de grama (m²)', '2', '200'), s('Poda de arbustos', '150'), s('Retirada de resíduos', '100'), m('Adubo e terra', '80')],
    garantia: '', prazo: '1 dia', obs: '',
  },
  {
    id: 'paisagismo', grupo: 'jardim', icone: '🌳', nome: 'Paisagismo', profissao: 'Paisagista',
    busca: 'paisagismo jardim projeto plantio grama em placa',
    itens: [s('Projeto de paisagismo', '600'), s('Plantio de grama em placa (m²)', '12', '50'), m('Grama esmeralda (m²)', '14', '50'), m('Mudas e plantas', '800'), m('Terra vegetal (m³)', '150', '2')],
    garantia: '30 dias no plantio', prazo: '3 dias', obs: '',
  },
  {
    id: 'poda-arvore', grupo: 'jardim', icone: '🪓', nome: 'Poda e corte de árvore', profissao: 'Poda de árvores',
    busca: 'arvore poda corte remocao toco motosserra',
    itens: [s('Poda de árvore de médio porte', '400'), s('Remoção de árvore', '900'), s('Retirada dos galhos', '250')],
    garantia: '', prazo: '1 dia', obs: 'Licença ambiental, se necessária, por conta do cliente.',
  },
  {
    id: 'piscina', grupo: 'jardim', icone: '🏊', nome: 'Piscineiro', profissao: 'Piscineiro',
    busca: 'piscina limpeza tratamento agua verde filtro bomba',
    itens: [s('Limpeza semanal de piscina (mês)', '350'), s('Recuperação de água verde', '300'), m('Cloro e produtos', '180')],
    garantia: '', prazo: 'Mensal', obs: '',
  },
  {
    id: 'dedetizacao', grupo: 'jardim', icone: '🪳', nome: 'Dedetização', profissao: 'Dedetizadora',
    busca: 'dedetizacao barata cupim rato desratizacao pragas formiga',
    itens: [s('Dedetização de casa até 100 m²', '280'), s('Descupinização', '450'), s('Desratização', '250')],
    garantia: '3 meses', prazo: '1 dia', obs: 'Sair do local por 4 horas após a aplicação.',
  },

  // ───── Conserto de aparelhos
  {
    id: 'eletrodomesticos', grupo: 'eletro', icone: '🔌', nome: 'Conserto de eletrodomésticos', profissao: 'Técnico de eletrodomésticos',
    busca: 'maquina de lavar lava e seca microondas fogao forno conserto assistencia tecnica',
    itens: [s('Visita técnica e diagnóstico', '90'), s('Conserto de máquina de lavar', '250'), m('Peças', '150')],
    garantia: '90 dias no serviço e nas peças', prazo: '1 a 3 dias', obs: 'Visita descontada se aprovar o conserto.',
  },
  {
    id: 'celular', grupo: 'eletro', icone: '📱', nome: 'Conserto de celular', profissao: 'Técnico de celular',
    busca: 'celular tela bateria iphone samsung assistencia smartphone conector',
    itens: [s('Troca de tela', '120'), m('Tela (peça)', '280'), s('Troca de bateria', '60'), m('Bateria', '110')],
    garantia: '90 dias no serviço e na peça', prazo: '1 dia', obs: 'Garantia não cobre queda ou contato com água.',
  },
  {
    id: 'tv-eletronicos', grupo: 'eletro', icone: '📺', nome: 'Conserto de TV e eletrônicos', profissao: 'Técnico em eletrônica',
    busca: 'tv televisao som eletronica placa conserto',
    itens: [s('Diagnóstico', '80'), s('Conserto de placa / troca de LEDs', '280'), m('Peças', '180')],
    garantia: '90 dias', prazo: '5 dias', obs: '',
  },
  {
    id: 'antena', grupo: 'eletro', icone: '📡', nome: 'Antena e instalação de TV', profissao: 'Antenista',
    busca: 'antena digital parabolica sky suporte tv instalar tv',
    itens: [s('Instalação de antena digital', '150'), s('Instalação de TV na parede', '120'), m('Antena + cabo', '120'), m('Suporte articulado', '150')],
    garantia: '90 dias', prazo: '1 dia', obs: '',
  },

  // ───── Carro e moto
  {
    id: 'mecanico', grupo: 'auto', icone: '🚗', nome: 'Mecânico', profissao: 'Mecânico',
    busca: 'mecanica carro oficina revisao freio suspensao embreagem',
    itens: [s('Troca de pastilhas de freio (mão de obra)', '120'), m('Pastilhas de freio', '180'), s('Troca de óleo e filtro', '60'), m('Óleo (litro)', '45', '4'), m('Filtro de óleo', '40')],
    garantia: '90 dias no serviço e nas peças', prazo: '1 dia', obs: '',
  },
  {
    id: 'auto-eletrica', grupo: 'auto', icone: '🔋', nome: 'Auto elétrica', profissao: 'Auto eletricista',
    busca: 'auto eletrica bateria alternador motor de arranque farol som automotivo',
    itens: [s('Diagnóstico elétrico', '100'), s('Revisão de alternador', '250'), m('Bateria 60 Ah', '520')],
    garantia: '90 dias no serviço', prazo: '1 dia', obs: '',
  },
  {
    id: 'funilaria', grupo: 'auto', icone: '🚘', nome: 'Funilaria e pintura', profissao: 'Funileiro e pintor automotivo',
    busca: 'funilaria lataria pintura automotiva amassado para choque martelinho de ouro',
    itens: [s('Funilaria e pintura (por peça)', '550', '2'), s('Martelinho de ouro', '250'), m('Tinta e verniz automotivo', '350')],
    garantia: '6 meses na pintura', prazo: '5 dias', obs: '',
  },
  {
    id: 'estetica-auto', grupo: 'auto', icone: '🧼', nome: 'Estética automotiva / lavagem', profissao: 'Estética automotiva',
    busca: 'lava car lavagem polimento cristalizacao higienizacao interna vitrificacao detalhamento',
    itens: [s('Lavagem completa', '80'), s('Higienização interna', '250'), s('Polimento e cristalização', '450')],
    garantia: '', prazo: '1 dia', obs: '',
  },
  {
    id: 'insulfilm', grupo: 'auto', icone: '🕶️', nome: 'Insulfilm e película', profissao: 'Instalador de película',
    busca: 'insulfilm pelicula vidro carro janela residencial',
    itens: [s('Película no carro (completo)', '300'), s('Película residencial (m²)', '120', '4')],
    garantia: '1 ano', prazo: 'Na hora', obs: '',
  },
  {
    id: 'moto', grupo: 'auto', icone: '🏍️', nome: 'Mecânico de moto', profissao: 'Mecânico de motos',
    busca: 'moto motocicleta oficina relacao kit transmissao revisao',
    itens: [s('Revisão completa', '180'), s('Troca de kit relação (mão de obra)', '80'), m('Kit relação', '220'), m('Óleo (litro)', '40', '1')],
    garantia: '90 dias', prazo: '1 dia', obs: '',
  },
  {
    id: 'guincho', grupo: 'auto', icone: '🛻', nome: 'Guincho / reboque', profissao: 'Guincho',
    busca: 'guincho reboque socorro mecanico plataforma',
    itens: [s('Saída do guincho', '150'), s('Quilômetro rodado', '5', '30')],
    garantia: '', prazo: 'Até 1 hora', obs: '',
  },

  // ───── Frete e mudança
  {
    id: 'frete', grupo: 'transporte', icone: '🚚', nome: 'Frete e mudança', profissao: 'Fretes e mudanças',
    busca: 'frete carreto mudanca caminhao transporte entrega',
    itens: [s('Frete (até 20 km)', '250'), s('Ajudante para carregar', '120', '2'), s('Desmontagem e montagem de móveis', '200'), m('Plástico bolha e caixas', '80')],
    garantia: '', prazo: '1 dia', obs: '',
  },
  {
    id: 'motoboy', grupo: 'transporte', icone: '🛵', nome: 'Motoboy / entregas', profissao: 'Motoboy',
    busca: 'motoboy entrega delivery tele entrega moto frete documentos',
    itens: [s('Entrega (até 10 km)', '25', '10'), s('Quilômetro adicional', '2', '20')],
    garantia: '', prazo: 'Mesmo dia', obs: '',
  },
  {
    id: 'transporte-escolar', grupo: 'transporte', icone: '🚐', nome: 'Transporte escolar / van', profissao: 'Transporte escolar',
    busca: 'van escolar transporte escolar excursao viagem',
    itens: [s('Transporte escolar (mensalidade)', '450'), s('Viagem / excursão (diária da van)', '900')],
    garantia: '', prazo: 'Mensal', obs: '',
  },

  // ───── Beleza e estética
  {
    id: 'cabeleireiro', grupo: 'beleza', icone: '💇', nome: 'Cabeleireiro(a)', profissao: 'Cabeleireiro',
    busca: 'cabelo salao corte escova progressiva coloracao luzes mechas',
    itens: [s('Corte feminino', '70'), s('Escova', '50'), s('Progressiva', '250'), s('Coloração / mechas', '280')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'barbeiro', grupo: 'beleza', icone: '💈', nome: 'Barbeiro', profissao: 'Barbeiro',
    busca: 'barbearia barba corte masculino degrade',
    itens: [s('Corte masculino', '45'), s('Barba', '35'), s('Pacote mensal (4 cortes)', '150')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'manicure', grupo: 'beleza', icone: '💅', nome: 'Manicure e unhas', profissao: 'Manicure',
    busca: 'unha manicure pedicure alongamento gel fibra esmaltacao',
    itens: [s('Mão e pé', '60'), s('Alongamento em gel', '150'), s('Manutenção do alongamento', '90')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'maquiagem', grupo: 'beleza', icone: '💄', nome: 'Maquiagem e penteado', profissao: 'Maquiadora',
    busca: 'maquiadora maquiagem penteado noiva madrinha formatura make',
    itens: [s('Maquiagem social', '180'), s('Penteado', '150'), s('Taxa de deslocamento', '50'), s('Pacote noiva (com teste)', '1200')],
    garantia: '', prazo: 'Data do evento', obs: 'Reserva da data com 30% de sinal.',
  },
  {
    id: 'sobrancelha', grupo: 'beleza', icone: '👁️', nome: 'Sobrancelha e cílios', profissao: 'Designer de sobrancelhas',
    busca: 'sobrancelha design henna micropigmentacao cilios extensao lash lifting',
    itens: [s('Design de sobrancelha com henna', '50'), s('Extensão de cílios', '160'), s('Micropigmentação de sobrancelha', '550')],
    garantia: 'Retoque da micropigmentação em 30 dias', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'depilacao', grupo: 'beleza', icone: '🌸', nome: 'Depilação', profissao: 'Depiladora',
    busca: 'depilacao cera laser',
    itens: [s('Perna inteira', '70'), s('Virilha', '50'), s('Axila', '25')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'estetica', grupo: 'beleza', icone: '🧴', nome: 'Estética facial e corporal', profissao: 'Esteticista',
    busca: 'esteticista limpeza de pele drenagem linfatica massagem modeladora peeling',
    itens: [s('Limpeza de pele', '150'), s('Drenagem linfática (sessão)', '120', '5'), s('Pacote 10 sessões', '1000')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'tatuador', grupo: 'beleza', icone: '🖋️', nome: 'Tatuador', profissao: 'Tatuador',
    busca: 'tatuagem tattoo piercing',
    itens: [s('Criação do desenho', '100'), s('Tatuagem (sessão)', '600')],
    garantia: 'Retoque grátis em até 30 dias', prazo: 'Com hora marcada', obs: 'Sinal de 30% para reservar a data.',
  },

  // ───── Saúde e bem-estar
  {
    id: 'personal', grupo: 'saude', icone: '🏋️', nome: 'Personal trainer', profissao: 'Personal trainer',
    busca: 'personal treino academia educador fisico consultoria online',
    itens: [s('Aula avulsa', '100'), s('Plano mensal (2x por semana)', '600'), s('Avaliação física', '120')],
    garantia: '', prazo: 'Mensal', obs: '',
  },
  {
    id: 'massagem', grupo: 'saude', icone: '💆', nome: 'Massoterapia', profissao: 'Massoterapeuta',
    busca: 'massagem massoterapeuta relaxante quick massage ventosa reflexologia',
    itens: [s('Massagem relaxante (1 hora)', '130'), s('Pacote 4 sessões', '460')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'fisioterapia', grupo: 'saude', icone: '🩺', nome: 'Fisioterapia domiciliar', profissao: 'Fisioterapeuta',
    busca: 'fisioterapeuta fisio reabilitacao pilates rpg domicilio',
    itens: [s('Avaliação', '150'), s('Sessão em domicílio', '130', '10')],
    garantia: '', prazo: 'Conforme agenda', obs: '',
  },
  {
    id: 'nutricionista', grupo: 'saude', icone: '🥗', nome: 'Nutricionista', profissao: 'Nutricionista',
    busca: 'nutricao dieta plano alimentar consulta',
    itens: [s('Consulta + plano alimentar', '250'), s('Retorno', '150', '2')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'psicologo', grupo: 'saude', icone: '🧠', nome: 'Psicólogo(a) / terapeuta', profissao: 'Psicólogo',
    busca: 'psicologa terapia terapeuta psicoterapia sessao',
    itens: [s('Sessão de terapia', '180', '4')],
    garantia: '', prazo: 'Mensal', obs: '',
  },

  // ───── Festas e eventos
  {
    id: 'fotografo', grupo: 'criativo', icone: '📸', nome: 'Fotógrafo', profissao: 'Fotógrafo',
    busca: 'fotografia ensaio casamento aniversario book fotos evento',
    itens: [s('Cobertura de evento (até 4 horas)', '1200'), s('Ensaio externo', '450'), m('Álbum impresso', '600')],
    garantia: '', prazo: 'Entrega das fotos em 20 dias', obs: 'Reserva da data com 30% de sinal.',
  },
  {
    id: 'decoracao-festa', grupo: 'eventos', icone: '🎈', nome: 'Decoração de festa', profissao: 'Decoradora de festas',
    busca: 'decoracao festa balao baloes mesa aniversario infantil pegue e monte painel',
    itens: [s('Decoração completa (mesa + painel)', '850'), s('Arco de balões', '350'), s('Montagem e desmontagem', '150')],
    garantia: '', prazo: 'Data da festa', obs: 'Reserva com 50% de sinal.',
  },
  {
    id: 'buffet', grupo: 'eventos', icone: '🍽️', nome: 'Buffet e salgados', profissao: 'Buffet',
    busca: 'buffet salgadinho salgados festa churrasco evento garcom comida',
    itens: [s('Buffet por pessoa', '75', '50'), s('Garçom (evento)', '180', '2'), m('Cento de salgados', '85', '5')],
    garantia: '', prazo: 'Data do evento', obs: 'Número final de convidados até 7 dias antes.',
  },
  {
    id: 'churrasqueiro', grupo: 'eventos', icone: '🍖', nome: 'Churrasqueiro', profissao: 'Churrasqueiro',
    busca: 'churrasco assador evento costela',
    itens: [s('Churrasqueiro (evento até 5 horas)', '350'), m('Carnes (por pessoa)', '55', '30'), m('Carvão e sal', '120')],
    garantia: '', prazo: 'Data do evento', obs: '',
  },
  {
    id: 'dj', grupo: 'eventos', icone: '🎧', nome: 'DJ e som', profissao: 'DJ',
    busca: 'dj som iluminacao festa casamento musica banda musico',
    itens: [s('DJ (5 horas)', '1200'), s('Som e iluminação', '600'), s('Hora extra', '200')],
    garantia: '', prazo: 'Data do evento', obs: '',
  },
  {
    id: 'musico', grupo: 'eventos', icone: '🎸', nome: 'Músico / banda', profissao: 'Músico',
    busca: 'musico banda voz e violao cantor cerimonia show',
    itens: [s('Apresentação (2 horas)', '1000'), s('Cerimônia de casamento', '900'), s('Som', '400')],
    garantia: '', prazo: 'Data do evento', obs: '',
  },
  {
    id: 'aluguel-festa', grupo: 'eventos', icone: '🎪', nome: 'Aluguel p/ festas', profissao: 'Aluguel de itens para festas',
    busca: 'aluguel mesa cadeira tenda brinquedo pula pula cama elastica toalha',
    itens: [s('Jogo de mesa com 4 cadeiras', '12', '10'), s('Toalha', '8', '10'), s('Pula-pula / cama elástica (diária)', '250'), s('Entrega e recolhimento', '80')],
    garantia: '', prazo: 'Data da festa', obs: 'Itens danificados são cobrados à parte.',
  },
  {
    id: 'recreador', grupo: 'eventos', icone: '🤹', nome: 'Recreação infantil', profissao: 'Recreador',
    busca: 'recreacao recreador animador festa infantil pintura facial palhaco personagem',
    itens: [s('Recreador (3 horas)', '350', '2'), s('Pintura facial', '200')],
    garantia: '', prazo: 'Data da festa', obs: '',
  },
  {
    id: 'cerimonial', grupo: 'eventos', icone: '💍', nome: 'Cerimonial / assessoria', profissao: 'Cerimonialista',
    busca: 'cerimonialista assessoria casamento organizacao evento wedding planner',
    itens: [s('Assessoria do dia', '2500'), s('Assistente extra', '350', '2')],
    garantia: '', prazo: 'Data do evento', obs: '',
  },

  // ───── Comida e doces
  {
    id: 'confeiteira', grupo: 'comida', icone: '🍰', nome: 'Bolos e doces', profissao: 'Confeiteira',
    busca: 'confeitaria bolo doces brigadeiro torta docinhos cento festa',
    itens: [m('Bolo decorado (kg)', '95', '3'), m('Cento de docinhos', '120', '2'), m('Topo de bolo', '50'), s('Entrega', '25')],
    garantia: '', prazo: 'Encomendar com 7 dias', obs: 'Sinal de 50% para confirmar a encomenda.',
  },
  {
    id: 'marmita', grupo: 'comida', icone: '🍱', nome: 'Marmitas e congelados', profissao: 'Marmitas',
    busca: 'marmita marmitex congelados fit comida caseira quentinha',
    itens: [m('Marmita (unidade)', '22', '20'), s('Entrega', '10')],
    garantia: '', prazo: 'Semanal', obs: '',
  },
  {
    id: 'cozinheira', grupo: 'comida', icone: '👩‍🍳', nome: 'Cozinheira / personal chef', profissao: 'Cozinheira',
    busca: 'cozinheira chef jantar em casa personal chef',
    itens: [s('Jantar em casa (até 8 pessoas)', '700'), m('Ingredientes', '450')],
    garantia: '', prazo: 'Data combinada', obs: '',
  },

  // ───── Foto, vídeo e design
  {
    id: 'videomaker', grupo: 'criativo', icone: '🎬', nome: 'Vídeo e filmagem', profissao: 'Videomaker',
    busca: 'video filmagem videomaker drone edicao reels casamento',
    itens: [s('Filmagem (até 4 horas)', '1300'), s('Edição do vídeo', '600'), s('Imagens com drone', '400')],
    garantia: '', prazo: 'Entrega em 30 dias', obs: '',
  },
  {
    id: 'designer', grupo: 'criativo', icone: '🖍️', nome: 'Designer / logo', profissao: 'Designer gráfico',
    busca: 'design grafico logo logotipo identidade visual arte post cartao de visita',
    itens: [s('Criação de logo', '600'), s('Identidade visual completa', '1500'), s('Arte para redes sociais (unidade)', '60', '8')],
    garantia: '', prazo: '10 dias', obs: 'Inclui 2 rodadas de ajustes.',
  },
  {
    id: 'social-media', grupo: 'criativo', icone: '📲', nome: 'Social media / marketing', profissao: 'Social media',
    busca: 'social media instagram marketing digital trafego pago anuncio redes sociais',
    itens: [s('Gestão de Instagram (mês, 12 posts)', '900'), s('Gestão de anúncios (mês)', '600')],
    garantia: '', prazo: 'Mensal', obs: 'Valor de anúncio pago à parte, direto na plataforma.',
  },
  {
    id: 'grafica', grupo: 'criativo', icone: '🖨️', nome: 'Gráfica e personalizados', profissao: 'Gráfica rápida',
    busca: 'grafica impressao cartao de visita banner adesivo personalizados camiseta caneca brinde',
    itens: [m('Cartão de visita (1.000 un.)', '120'), m('Banner 1 x 0,8 m', '90'), m('Adesivo (m²)', '80', '2'), s('Criação da arte', '80')],
    garantia: '', prazo: '5 dias úteis', obs: '',
  },

  // ───── Informática e internet
  {
    id: 'informatica', grupo: 'tecnologia', icone: '💻', nome: 'Técnico de informática', profissao: 'Técnico de informática',
    busca: 'computador notebook formatacao pc lento virus conserto ti suporte',
    itens: [s('Formatação com backup', '150'), s('Limpeza interna e troca de pasta térmica', '120'), m('SSD 480 GB', '260')],
    garantia: '90 dias', prazo: '2 dias', obs: '',
  },
  {
    id: 'redes', grupo: 'tecnologia', icone: '📶', nome: 'Redes e Wi-Fi', profissao: 'Técnico de redes',
    busca: 'rede wifi internet roteador cabeamento estruturado repetidor',
    itens: [s('Ponto de rede (cabo)', '90', '4'), s('Configuração de roteador / Wi-Fi', '120'), m('Roteador mesh', '450'), m('Cabo de rede (metro)', '3', '50')],
    garantia: '90 dias', prazo: '1 dia', obs: '',
  },
  {
    id: 'site', grupo: 'tecnologia', icone: '🌐', nome: 'Criação de site', profissao: 'Desenvolvedor de sites',
    busca: 'site landing page loja virtual programador desenvolvedor sistema',
    itens: [s('Site institucional (até 5 páginas)', '1800'), s('Domínio e hospedagem (1 ano)', '350'), s('Manutenção mensal', '150')],
    garantia: '30 dias para ajustes', prazo: '20 dias', obs: '',
  },

  // ───── Aulas, pets e outros
  {
    id: 'professor', grupo: 'servicos', icone: '📚', nome: 'Aulas particulares', profissao: 'Professor particular',
    busca: 'professor aula reforco escolar ingles matematica musica violao idiomas',
    itens: [s('Aula particular (1 hora)', '70', '8'), s('Material didático', '50')],
    garantia: '', prazo: 'Mensal', obs: '',
  },
  {
    id: 'pet', grupo: 'servicos', icone: '🐶', nome: 'Banho e tosa / pet', profissao: 'Banho e tosa',
    busca: 'pet cachorro gato banho tosa dog walker passeador pet sitter adestrador',
    itens: [s('Banho e tosa (porte médio)', '90'), s('Pacote 4 banhos', '260'), s('Leva e traz', '20')],
    garantia: '', prazo: 'Com hora marcada', obs: '',
  },
  {
    id: 'adestrador', grupo: 'servicos', icone: '🦮', nome: 'Adestrador / dog walker', profissao: 'Adestrador',
    busca: 'adestramento cachorro passeio dog walker pet sitter',
    itens: [s('Aula de adestramento', '120', '8'), s('Passeio (30 min)', '35', '10')],
    garantia: '', prazo: 'Conforme agenda', obs: '',
  },
  {
    id: 'costureira', grupo: 'servicos', icone: '🧵', nome: 'Costureira / ajustes', profissao: 'Costureira',
    busca: 'costura ajuste barra conserto roupa bainha zipper modista',
    itens: [s('Barra de calça', '25', '2'), s('Ajuste de cintura', '35'), s('Troca de zíper', '30'), s('Roupa sob medida', '350')],
    garantia: '', prazo: '5 dias', obs: '',
  },
  {
    id: 'sapateiro', grupo: 'servicos', icone: '👞', nome: 'Sapateiro', profissao: 'Sapateiro',
    busca: 'sapato conserto sola salto bolsa',
    itens: [s('Troca de sola', '80'), s('Troca de salto', '45'), s('Conserto de bolsa', '60')],
    garantia: '30 dias', prazo: '5 dias', obs: '',
  },
  {
    id: 'contador', grupo: 'servicos', icone: '🧾', nome: 'Contador / MEI', profissao: 'Contador',
    busca: 'contabilidade contador mei declaracao imposto de renda abertura de empresa',
    itens: [s('Declaração de Imposto de Renda', '250'), s('Abertura de MEI / empresa', '400'), s('Contabilidade mensal', '350')],
    garantia: '', prazo: '10 dias', obs: '',
  },
  {
    id: 'despachante', grupo: 'servicos', icone: '📄', nome: 'Despachante', profissao: 'Despachante',
    busca: 'despachante documento carro transferencia licenciamento cnh',
    itens: [s('Transferência de veículo', '250'), s('Taxas do Detran (repasse)', '300')],
    garantia: '', prazo: '10 dias úteis', obs: 'Taxas oficiais podem mudar.',
  },
  {
    id: 'outro', grupo: 'servicos', icone: '🔧', nome: 'Outro serviço', profissao: '',
    busca: 'outro geral generico qualquer',
    itens: [s('Mão de obra', '300'), m('Material', '150')],
    garantia: '90 dias no serviço', prazo: '1 dia', obs: '',
  },
]

// ───── Busca: sem acento, sem maiúscula, por pedaço de palavra, nome, sinônimos e itens.
export const semAcento = (t = '') => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const GRUPO_NOME = Object.fromEntries(GRUPOS.map((g) => [g.id, g.nome]))
const INDICE = MODELOS.map((mod) => ({
  mod,
  nome: semAcento(`${mod.nome} ${mod.profissao}`),
  extra: semAcento(`${mod.busca || ''} ${GRUPO_NOME[mod.grupo] || ''}`),
  itens: semAcento(mod.itens.map((i) => i.desc).join(' ')),
}))

export function buscarModelos(texto) {
  const palavras = semAcento(texto).split(/[^a-z0-9]+/).filter((p) => p.length > 1)
  if (!palavras.length) return MODELOS_AZ
  return INDICE
    .map((x) => {
      let pontos = 0
      for (const p of palavras) {
        if (x.nome.includes(p)) pontos += 3
        else if (x.extra.includes(p)) pontos += 2
        else if (x.itens.includes(p)) pontos += 1
        else return null // toda palavra tem que achar alguma coisa
      }
      if (x.nome.startsWith(palavras[0])) pontos += 2
      if (x.mod.destaque) pontos += 2 // as mais procuradas sobem
      return { mod: x.mod, pontos }
    })
    .filter(Boolean)
    .sort((a, b) => b.pontos - a.pontos)
    .map((x) => x.mod)
}

// Em ordem alfabética pra achar fácil ("Outro serviço" sempre no fim).
export const MODELOS_AZ = [...MODELOS].sort((a, b) => (a.id === 'outro') - (b.id === 'outro') || a.nome.localeCompare(b.nome, 'pt'))

export const modeloPorId = (id) => MODELOS.find((x) => x.id === id)

// Orçamento de exemplo (página #/exemplo), para mostrar ao profissional como o cliente recebe.
export const EXEMPLO = {
  perfil: {
    nome: 'Clima Frio Instalações', profissao: 'Instalação e manutenção de ar-condicionado',
    telefone: '', cidade: 'Campinas - SP', documento: '', cor: '#1d4ed8', logo: '',
  },
  doc: {
    tipo: 'orcamento', numero: 27, data: null, validadeDias: 15,
    cliente: { nome: 'Carla Mendes', telefone: '', endereco: 'Rua das Flores, 120 - Cambuí' },
    itens: [
      { desc: 'Instalação de ar-condicionado split 12.000 BTUs', qtd: '1', valor: '450', tipo: 'servico' },
      { desc: 'Infraestrutura (passagem de tubulação e dreno)', qtd: '1', valor: '150', tipo: 'servico' },
      { desc: 'Tubulação de cobre isolada (metro)', qtd: '3', valor: '75', tipo: 'material' },
      { desc: 'Suporte para condensadora', qtd: '1', valor: '90', tipo: 'material' },
      { desc: 'Cabo elétrico PP (metro)', qtd: '5', valor: '8', tipo: 'material' },
    ],
    desconto: '35',
    pagamento: '50% na aprovação e 50% ao final, via Pix ou cartão',
    garantia: '90 dias na instalação',
    prazo: '1 dia (agendamento em até 3 dias úteis)',
    obs: 'Ponto elétrico exclusivo por conta do cliente.',
  },
}

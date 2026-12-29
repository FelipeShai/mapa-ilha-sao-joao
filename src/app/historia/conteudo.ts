/**
 * Texto da página de História. Cada [n] no texto vira uma nota que leva à fonte n.
 * Regra: nada entra aqui sem fonte. O que vem só de memória de moradores fica marcado
 * no próprio texto ("segundo relatos", "lembra", "contam").
 */

export interface Fonte {
  n: number;
  tipo: 'Documento oficial' | 'Imprensa' | 'Acadêmico' | 'Memória de moradores' | 'Referência';
  titulo: string;
  onde: string;
  data: string;
  url: string;
}

export const FONTES: Fonte[] = [
  { n: 1, tipo: 'Memória de moradores', titulo: 'Ilha de São João', onde: 'Blog Fotos Urbanas (Na lente dos meus olhos)', data: '31 jul. 2012', url: 'http://nalentedosmeusolhos.blogspot.com/2012/07/ilha-de-sao-joao-ilha-de-sao-joao-e-um.html' },
  { n: 2, tipo: 'Referência', titulo: 'Aratu: significado e etimologia', onde: 'Dicio, Dicionário Online de Português', data: 'consulta em dez. 2026', url: 'https://www.dicio.com.br/aratu' },
  { n: 3, tipo: 'Acadêmico', titulo: 'Padrões de circulação da água no Canal de Cotegipe, Baía de Todos os Santos (M. A. G. Pereira e G. C. Lessa)', onde: 'Revista Brasileira de Geofísica, SciELO', data: 'consulta em dez. 2026', url: 'https://scielo.br/j/rbg/a/JvxsmKLDz8dFktk3YRQdT6H/?lang=en' },
  { n: 4, tipo: 'Imprensa', titulo: 'Trens do Subúrbio já foram de Salvador até Alagoinhas', onde: 'Correio', data: '26 jul. 2020', url: 'https://www.correio24horas.com.br/colunistas/clarissa-pacheco/trens-do-suburbio-ja-foram-de-salvador-ate-alagoinhas-0720' },
  { n: 5, tipo: 'Documento oficial', titulo: 'Simões Filho (BA): histórico e formação administrativa', onde: 'IBGE, Biblioteca', data: 'consulta em dez. 2026', url: 'https://biblioteca.ibge.gov.br/visualizacao/dtb/bahia/simoesfilho.pdf' },
  { n: 6, tipo: 'Imprensa', titulo: 'Quilombo Rio dos Macacos luta desde o Brasil Imperial para sobreviver', onde: 'Correio', data: 'consulta em dez. 2026', url: 'https://www.correio24horas.com.br/noticia/nid/quilombo-rio-dos-macacos-luta-desde-o-brasil-imperial-para-sobreviver/' },
  { n: 7, tipo: 'Documento oficial', titulo: 'Regulamento da Comissão de Construção da Base Naval de Aratu, criada pelo Decreto nº 59.318, de 28 set. 1966', onde: 'Senado Federal, Legislação', data: '1966', url: 'https://legis.senado.leg.br/norma/482011/publicacao/15702861' },
  { n: 8, tipo: 'Imprensa', titulo: 'Incra delimita área quilombola na Bahia alvo de disputa com Marinha', onde: 'Sul21', data: 'ago. 2014', url: 'https://sul21.com.br/noticias/geral/2014/08/incra-delimita-area-quilombola-na-bahia-alvo-de-disputa-com-marinha/' },
  { n: 9, tipo: 'Imprensa', titulo: 'Confira os marcos da história da indústria na Bahia', onde: 'Correio', data: 'maio 2022', url: 'https://www.correio24horas.com.br/estudio-correio/confira-os-marcos-da-historia-da-industria-na-bahia-0522' },
  { n: 10, tipo: 'Documento oficial', titulo: 'VLT do Subúrbio, Parte 2: Relatório de Impacto no Trânsito', onde: 'BID Invest', data: 'dez. 2019', url: 'https://idbinvest.org/sites/default/files/2020-09/BYDS_03_RIT%20VLT_Parte%202.pdf' },
  { n: 11, tipo: 'Memória de moradores', titulo: 'Ilha de São João', onde: 'Blog Ilha de São João', data: '14 set. 2008', url: 'https://ilhadesaojoao.blogspot.com/' },
  { n: 12, tipo: 'Memória de moradores', titulo: 'Descobrindo o bairro Ilha de São João (entrevistas com moradores)', onde: 'Blog de trabalho escolar', data: '20 jul. 2013', url: 'http://ilhadesaojoaosm.blogspot.com/' },
  { n: 13, tipo: 'Imprensa', titulo: 'Ilha de São João: moradores relatam desafios e conquistas da comunidade', onde: 'Bahia no Ar', data: '2 out. 2021', url: 'https://bahianoar.com/ilha-de-sao-joao-moradores-relatam-desafios-e-conquistas-da-comunidade/' },
  { n: 14, tipo: 'Referência', titulo: 'Igreja São João Batista, Ilha de São João', onde: 'GCatholic', data: 'atualizado em dez. 2025', url: 'https://gcatholic.org/churches/brazil/83812' },
  { n: 15, tipo: 'Documento oficial', titulo: 'Simões Filho: Prefeitura entrega nova Escola Enock Pimentel Tourinho', onde: 'Prefeitura de Simões Filho', data: '1 out. 2022', url: 'https://simoesfilho.ba.gov.br/simoes-filho-prefeitura-entrega-nova-escola-enock-pimentel-tourinho/' },
  { n: 16, tipo: 'Imprensa', titulo: 'Moradores da Ilha de São João afirmam estarem sendo expulsos dos seus apartamentos em Simões Filho', onde: 'Mapele News', data: '26 maio 2018', url: 'https://mapelenews.com.br/moradores-da-ilha-de-sao-joao-afirmam-estarem-sendo-expulsos-dos-seus-apartamentos-em-simoes-filho/' },
  { n: 17, tipo: 'Imprensa', titulo: 'Trens do Subúrbio finalizam operação após mais de 160 anos; VLT será implementado', onde: 'Bahia Notícias', data: '13 fev. 2021', url: 'https://www.bahianoticias.com.br/noticia/256628-trens-do-suburbio-finalizam-operacao-apos-mais-de-160-anos-vlt-sera-implementado' },
  { n: 18, tipo: 'Imprensa', titulo: 'VLT de Salvador avança com 43,7 km previstos, integração ao metrô e operação assistida no Subúrbio Ferroviário', onde: 'Jornal Grande Bahia', data: '1 jul. 2026', url: 'https://jornalgrandebahia.com.br/2026/07/vlt-de-salvador-avanca-com-437-km-previstos-integracao-ao-metro-e-operacao-assistida-no-suburbio-ferroviario/' },
  { n: 19, tipo: 'Imprensa', titulo: 'VLT Salvador–Simões Filho: audiência pública decide próximos passos do projeto', onde: 'A Tarde', data: '12 ago. 2025', url: 'https://atarde.com.br/politica/vlt-salvadorsimoes-filho-populacao-debate-projeto-nesta-quarta-1346929' },
  { n: 20, tipo: 'Imprensa', titulo: 'VLT de Salvador ultrapassa 500 mil passageiros e obras avançam nos três trechos', onde: 'Alô Alô Bahia', data: '30 nov. 2026', url: 'https://aloalobahia.com/noticias/2026/11/30/vlt-de-salvador-ultrapassa-500-mil-passageiros-e-obras-avancam-nos-tres-trechos/' },
];

export interface Capitulo {
  id: string;
  numero: string;
  periodo: string;
  titulo: string;
  paragrafos: string[];
}

export const ABERTURA = [
  'Quem chega pela primeira vez procura o mar e não encontra. A Ilha de São João não é uma ilha no mapa oficial: o nome é a forma curta de Parque Residencial Ilha de São João, e a explicação que os moradores repetem é que o terreno é quase todo cercado de mangue, a ponto de parecer ilhado nas marés altas [1].',
  'O mangue também deu nome à vizinhança. Aratu, a palavra tupi para os pequenos caranguejos que vivem nas raízes do manguezal [2], batiza a baía de 24,5 km² que se liga à Baía de Todos os Santos pelo Canal de Cotegipe [3]. É entre essa água, a ferrovia e as fábricas que esta história acontece.',
];

export const CAPITULOS: Capitulo[] = [
  {
    id: 'antes',
    numero: 'I',
    periodo: 'Até os anos 1960',
    titulo: 'Terra de mangue e trilho',
    paragrafos: [
      'Antes dos blocos, havia um sítio, ou fazenda, cujo dono nem os relatos antigos sabem dizer. Segundo a memória registrada por um morador, chegava-se lá de trem, descendo no lugarejo chamado Ponto de Parada, e a mata guardava saguis, jiboias e periquitos [1].',
      'O trem era antigo na região. A ferrovia aberta em 1860 ligava Salvador a Alagoinhas e foi encolhendo com o tempo; em 1972, a viagem ainda ia até Simões Filho [4]. O próprio município é mais novo que os trilhos: o distrito de Água Comprida nasceu em 1953, virou o município de Simões Filho em 1961, separado de Salvador, e foi instalado em 1963 [5].',
      'A terra ao redor da baía não estava vazia. A comunidade quilombola do Rio dos Macacos viveu por quase dois séculos isolada ali, até que, nos anos 1960, começaram as obras da Base Naval de Aratu [6]. A comissão que construiu a base foi criada por decreto em setembro de 1966 [7], e a partir de 1970 a Marinha reuniu as fazendas Aratu e Meireles para o empreendimento [8].',
    ],
  },
  {
    id: 'industria',
    numero: 'II',
    periodo: '1967 a 1982',
    titulo: 'A fábrica chama, o conjunto nasce',
    paragrafos: [
      'Em 1967 foi inaugurado o Centro Industrial de Aratu, o CIA, um dos marcos da indústria baiana [9]. Fábricas pedem gente, e gente precisa de casa: o conjunto da Ilha de São João foi erguido para os trabalhadores do CIA, como registra até um relatório técnico do VLT [10]. Um relato de 2008 vai além e diz que a área antes pertencia à Base Naval [11]; não encontramos documento que confirme isso.',
      'As primeiras famílias entraram nos apartamentos no fim de 1981, e a inauguração oficial veio em meados de 1982, com festa, chacretes e a presença de Antônio Carlos Magalhães, o ACM. Os imóveis foram sorteados no antigo Colégio Teresa de Lisieux, na Avenida ACM [1].',
      'Teófilo Reis, que trabalhou no CIA de 1978 a 1984, conta que comprou um apartamento no bloco 14B da Copa 2 e se mudou em dezembro de 1983 [12]. Gilda Borges chegou no ano seguinte e lembra de um bairro pequeno: uma padaria, o mercadinho Proab, uma farmácia, duas linhas de ônibus para Salvador, um terminal e uma associação de moradores [12].',
    ],
  },
  {
    id: 'bairro',
    numero: 'III',
    periodo: 'Anos 1980 a 2020',
    titulo: 'De conjunto operário a bairro',
    paragrafos: [
      'O plano original não durou. Com o enfraquecimento das indústrias do CIA, o conjunto passou a receber moradores de Salvador, de Simões Filho e de muitos outros lugares [10][12]. Os depoimentos falam de um começo tranquilo e, depois, de anos de rivalidade com o vizinho Aratu e de violência [12].',
      'O bairro se fez com quem ficou. Maria Amélia achou seu apartamento nos classificados há cerca de 40 anos e abriu ali o bar O Redondo de Amélia. Edilai de Novaes, que sonhava morar na Ilha desde criança em Paripe, começou a cozinhar depois de perder o emprego e hoje toca o Cantinho da Moqueca. Lilia Sandes nasceu no bairro [13].',
      'A fé e a escola acompanharam. A Igreja São João Batista é paróquia desde 2007, na Diocese de Camaçari [14]. Os moradores citam a reforma da Escola Idalia Clemente Braga Bertoso e a chegada de um posto de saúde como conquistas [13], e em setembro de 2022 a prefeitura entregou a Escola Enock Pimentel Tourinho totalmente refeita, com laboratório de informática, biblioteca e refeitório [15].',
      'Hoje a Ilha é dividida em três copas, tem ônibus para o centro de Simões Filho e para a Lapa, o Campo Grande e a Pituba, em Salvador, além de posto de saúde, escolas públicas, comércio e igrejas [12].',
    ],
  },
  {
    id: 'casa',
    numero: 'IV',
    periodo: '2018 a 2021',
    titulo: 'A casa em disputa',
    paragrafos: [
      'Morar não foi sempre garantido. Em maio de 2018, moradores denunciaram estar sendo tirados dos apartamentos por pessoas que diziam ter comprado as unidades em leilões da Caixa. As famílias afirmaram que não foram avisadas dos leilões; a Caixa disse ter vendido imóveis com dívidas não negociadas [16].',
      'A resistência também é parte da história. Maria Amélia lembra de uma ameaça de despejo que atingiria cerca de 20% dos moradores: ela juntou a vizinhança, foi até o prefeito e ajudou a evitar a remoção [13].',
    ],
  },
  {
    id: 'trilhos',
    numero: 'V',
    periodo: '2021 a hoje',
    titulo: 'Os trilhos voltam',
    paragrafos: [
      'Em 13 de fevereiro de 2021, o trem do Subúrbio fez a última viagem, depois de mais de 160 anos, para dar lugar ao VLT [17]. O novo sistema escolheu a Ilha como ponta: o Trecho 1 vai da Ilha de São João à Calçada, com 16,66 km e 19 paradas, e teve obras autorizadas e contratos assinados em junho de 2024 [18].',
      'Em agosto de 2025, a audiência pública que discutiu os próximos passos do VLT entre Salvador e Simões Filho aconteceu dentro do bairro, no Centro Comunitário São João Batista [19].',
      'A operação assistida começou em 29 de junho de 2026 e passou de 500 mil passageiros em novembro, ainda longe daqui, entre São Joaquim e Ara Ketu. No trecho que termina na Ilha, a obra chegou a 78% [20]. O trilho que trouxe os primeiros viajantes até o Ponto de Parada está, mais uma vez, a caminho de casa.',
    ],
  },
];

export const MARCOS_TEMPO = [
  { ano: '1860', rotulo: 'Ferrovia Salvador–Alagoinhas', cap: 'antes' },
  { ano: '1961', rotulo: 'Nasce Simões Filho', cap: 'antes' },
  { ano: '1966', rotulo: 'Começa a Base Naval', cap: 'antes' },
  { ano: '1967', rotulo: 'Inaugura o CIA', cap: 'industria' },
  { ano: '1981', rotulo: 'Primeiras famílias', cap: 'industria' },
  { ano: '1982', rotulo: 'Inauguração oficial', cap: 'industria' },
  { ano: '2007', rotulo: 'Paróquia São João Batista', cap: 'bairro' },
  { ano: '2018', rotulo: 'Leilões e despejos', cap: 'casa' },
  { ano: '2021', rotulo: 'Último trem', cap: 'trilhos' },
  { ano: '2024', rotulo: 'Obras do VLT', cap: 'trilhos' },
  { ano: '2026', rotulo: 'VLT em operação', cap: 'trilhos' },
];

/** Divide "texto [1][2] mais" em pedaços de texto e números de nota. */
export type Pedaco = string | number;
export function pedacos(p: string): Pedaco[] {
  // o espaço antes de [n] some: a nota fica colada na palavra, como em livro
  return p.replace(/\s+(?=\[\d+\])/g, '').split(/\[(\d+)\]/).map((s, i) => (i % 2 ? +s : s)).filter((s) => s !== '');
}

'use strict';
/* Etapa 6 — Profissional: sete formações de trabalho reaproveitadas e
   revisadas, uma a uma, com referências adequadas a cada ofício e limites
   de segurança reforçados onde o risco é real: alimento vendido, olho da
   cliente, preço e crédito, dado pessoal, direito de imagem e marca, e
   página publicada. Somente estes sete; nenhum outro curso entra aqui. */

function pegar(arquivo, id) {
  const spec = require(arquivo).find(c => c.id === id);
  if (!spec) throw new Error('curso não encontrado para revisão: ' + id);
  /* Cópia profunda: a revisão vale só para a Etapa 6 e não altera o
     material de origem guardado nos arquivos anteriores. */
  return JSON.parse(JSON.stringify(spec));
}

const marketingConteudo = pegar('./cursos-lote4-digital', 'marketing-conteudo');
const financasNegocio = pegar('./cursos-lote4-digital', 'financas-negocio');
const confeitaria = pegar('./cursos-lote4-casa-beleza', 'confeitaria');
const belezaCilios = pegar('./cursos-lote4-casa-beleza', 'beleza-cilios');
const designCanva = pegar('./cursos-lote4-digital', 'design-canva');
const iaPrompts = pegar('./cursos-lote4-digital', 'ia-prompts');
const programacaoWeb = pegar('./cursos-lote4-idioma-arte-games', 'programacao-web');

/* Referências de apoio já existentes, escolhidas pelo assunto de cada
   ofício: pequeno negócio, dinheiro e serviço público, vigilância
   sanitária e saúde, mídia livre para direito de imagem, documentação
   oficial da web. Referência apoia a leitura; o texto das aulas é
   próprio e nenhuma regra local, preço ou resultado é prometido. */
marketingConteudo.refs = ['sebrae', 'openstax-business', 'wikimedia-commons', 'wikipedia'];
financasNegocio.refs = ['sebrae', 'banco-central', 'openstax-business', 'gov-br'];
confeitaria.refs = ['anvisa', 'sebrae', 'ministerio-saude', 'wikilivros'];
belezaCilios.refs = ['anvisa', 'ministerio-saude', 'sebrae', 'wikipedia'];
designCanva.refs = ['wikimedia-commons', 'sebrae', 'wikipedia', 'wikiversidade'];
iaPrompts.refs = ['wikipedia', 'wikiversidade', 'wikimedia-commons'];
programacaoWeb.refs = ['mdn-web', 'mdn-javascript', 'wikipedia-programacao', 'wikilivros'];

function aulaDe(curso, tituloAula) {
  for (const modulo of curso.modules) {
    const aula = modulo.lessons.find(l => l.t === tituloAula);
    if (aula) return aula;
  }
  throw new Error('aula não encontrada para revisão: ' + tituloAula);
}
function acrescentarTeoria(curso, tituloAula, paragrafo) {
  aulaDe(curso, tituloAula).teoria += '\n\n' + paragrafo;
}
function refsDaAula(curso, tituloAula, refs) {
  aulaDe(curso, tituloAula).refs = refs;
}
/* Troca frase que fala do próprio material por frase que fala do assunto. */
function trocarTexto(curso, de, para) {
  let trocou = false;
  const andar = valor => {
    if (typeof valor === 'string') {
      if (valor.includes(de)) { trocou = true; return valor.split(de).join(para); }
      return valor;
    }
    if (Array.isArray(valor)) return valor.map(andar);
    if (valor && typeof valor === 'object') {
      for (const chave of Object.keys(valor)) valor[chave] = andar(valor[chave]);
    }
    return valor;
  };
  andar(curso);
  if (!trocou) throw new Error('texto não encontrado para revisão: ' + de);
}

trocarTexto(marketingConteudo,
  'Este curso é sobre conteúdo e confiança ao longo do tempo, não sobre anúncio pago nem promessa de resultado:',
  'O foco é conteúdo e confiança ao longo do tempo, não anúncio pago nem promessa de resultado:');
trocarTexto(financasNegocio,
  'O curso ensina conta e hábito, sem promessa de lucro garantido:',
  'Conta e hábito organizam a decisão, sem promessa de lucro garantido:');
trocarTexto(financasNegocio,
  'Este curso não substitui contador nem orientação oficial: ele ensina a chegar à conversa',
  'Linhas gerais não substituem contador nem orientação oficial: o preparo é chegar à conversa');
trocarTexto(iaPrompts,
  'a regra de ouro deste curso é simples:',
  'a regra de ouro é simples:');
trocarTexto(iaPrompts,
  'O curso ensina a comandar e revisar a ferramenta, nunca a aceitar a primeira resposta sem checar:',
  'A prática é comandar e revisar a ferramenta, nunca aceitar a primeira resposta sem checar:');

/* Marketing: oferta clara, sem urgência inventada, e conteúdo que todo
   mundo consegue acompanhar. */
acrescentarTeoria(marketingConteudo,
  'Ética do conteúdo: imagem, música e depoimento',
  'Oferta anunciada também pede clareza completa: preço ou faixa de preço quando ele é divulgado, o que está incluído, prazo, forma de pagamento e condição de cancelamento ou troca, sem letra escondida que muda o combinado depois. Urgência só vale quando é verdadeira, como agenda realmente fechando ou quantidade realmente limitada; contagem regressiva inventada e “últimas vagas” repetida toda semana ensinam o público a desconfiar. Comprar seguidor, curtida ou comentário pronto entra no mesmo problema, porque número falso não vira cliente e ainda suja a leitura das métricas. E conteúdo bom se acompanha: vídeo falado com legenda, imagem importante com descrição em texto e letra legível sobre o fundo incluem quem ouve mal, quem assiste sem som no ônibus e quem enxerga pouco, sem tirar força da peça.');
refsDaAula(marketingConteudo, 'Ética do conteúdo: imagem, música e depoimento',
  ['sebrae', 'wikimedia-commons']);

/* Finanças: preço calculado é hipótese conferida na venda real, e crédito
   não conserta preço abaixo do custo. */
acrescentarTeoria(financasNegocio,
  'Margem e preço: cobrar sem medo e sem ilusão',
  'Preço calculado no papel é hipótese de trabalho, não promessa de resultado: ele se confere na venda real, registrando quanto vendeu, com que desconto, com que taxa e quanto sobrou depois de repor o que foi usado. Quando insumo, taxa de maquininha, frete ou aluguel muda, a conta do preço envelhece e precisa ser refeita antes de a margem sumir em silêncio. Crédito pede o mesmo cuidado redobrado: empréstimo ou parcelamento não conserta preço abaixo do custo, só empurra o buraco para o mês seguinte com juros. Antes de assumir dívida para o negócio, o custo total, o valor da parcela e o efeito dela no fluxo de caixa das próximas semanas precisam caber na conta escrita, e decisão de crédito ou de imposto no caso concreto se confirma em fonte oficial e com orientação profissional qualificada.');
refsDaAula(financasNegocio, 'Impostos e formalização em linhas gerais',
  ['gov-br', 'sebrae', 'banco-central']);

/* Confeitaria: alergênico sem contato cruzado, transporte refrigerado e
   orientação escrita para quem recebe o bolo. */
acrescentarTeoria(confeitaria,
  'Higiene de quem vende: local, utensílios e manipulador',
  'Encomenda para pessoa com alergia pede pergunta direta antes de aceitar: qual ingrediente precisa ficar fora e quão grave é a reação dela. Leite, ovo, trigo, amendoim e castanhas se escondem em recheio, cobertura, confeito e até em produto comprado pronto, então o rótulo de cada insumo entra na conferência. Utensílio, forma, bancada e pano que tocaram o ingrediente proibido precisam de lavagem completa antes de tocar essa encomenda, e a produção dela não divide o mesmo momento com massa comum soltando farinha no ar. Sem separação de verdade e ingrediente conferido, não se promete bolo “livre de” alergênico: promete-se apenas o que foi realmente controlado, dito com clareza para a cliente decidir. Se alguém passar mal depois de comer, com inchaço nos lábios ou na língua, dificuldade para respirar ou desmaio, a ajuda é imediata pelo 192.');
acrescentarTeoria(confeitaria,
  'Precificação completa: tempo, custos fixos e margem de lucro',
  'Tabela de preço envelhece rápido: insumo que subiu, taxa de pagamento nova, entrega mais longe e embalagem trocada comem a margem sem avisar. O hábito profissional é rever a ficha técnica sempre que uma compra relevante mudar de preço e, ao fechar encomenda, somar antes taxa de cartão ou Pix parcelado, custo de entrega e tempo de atendimento no combinado, em vez de descobrir depois que o desconto dado saiu inteiro do lucro. Perda também entra na conta com registro: massa que deu errado, recheio descartado e encomenda cancelada sem sinal mostram onde o preço está apertado. Preço revisado com número real protege a cliente de surpresa e protege quem produz de trabalhar o fim de semana inteiro para empatar.');
refsDaAula(confeitaria, 'Validade, armazenamento e rotulagem: o que a regra local manda',
  ['anvisa', 'sebrae', 'ministerio-saude']);
refsDaAula(confeitaria, 'Precificação completa: tempo, custos fixos e margem de lucro',
  ['sebrae', 'anvisa']);

/* Cílios: descartável contaminado sai de cena, instrumento que caiu volta
   ao processo, e registro de produto sustenta qualquer retorno. */
acrescentarTeoria(belezaCilios,
  'Biossegurança no atendimento: higiene, descartáveis e instrumentos',
  'Durante o atendimento, o cuidado continua valendo: escovinha, pad ou aplicador que caiu no chão, encostou em superfície não limpa ou foi tocado com mão não higienizada está contaminado e vai para o lixo, substituído por um novo, mesmo que o procedimento esteja no meio. Pinça que caiu segue a mesma regra e só volta depois de repetir limpeza e desinfecção ou esterilização conforme o instrumento e a norma local. Produto cosmético entra no atendimento com rótulo, validade e procedência conhecidos; frasco sem identificação, produto fracionado sem nome e data, ou material comprado sem origem confiável não encosta no olho de ninguém. Quem está com ferida aberta, infecção nas mãos ou doença contagiosa aparente também adia o atendimento, porque biossegurança protege os dois lados da maca.');
acrescentarTeoria(belezaCilios,
  'Anamnese, teste de sensibilidade e consentimento informado',
  'Registro completo sustenta o retorno seguro: ficha guardada com sigilo, produto e marca utilizados, data do teste de sensibilidade e do procedimento, desenho e tamanhos aplicados e qualquer relato da cliente nos dias seguintes. Com esse histórico, uma reação pode ser contada com precisão ao profissional de saúde que avaliar a cliente, e a troca de produto numa próxima vez deixa de ser chute. Consentimento assinado não autoriza procedimento contraindicado: se a anamnese mostra alergia conhecida, olho irritado ou cirurgia recente sem liberação, a decisão continua sendo adiar ou recusar, explicando o motivo com calma. Papel nenhum substitui o julgamento de não aplicar quando o risco apareceu.');
refsDaAula(belezaCilios, 'Biossegurança no atendimento: higiene, descartáveis e instrumentos',
  ['anvisa', 'ministerio-saude']);
refsDaAula(belezaCilios, 'Contraindicações e sinais de alerta: quando adiar ou recusar',
  ['anvisa', 'ministerio-saude']);

/* Canva: marca própria sem colidir com a dos outros e modelo pronto sem
   fingir exclusividade. */
acrescentarTeoria(designCanva,
  'Licenças: o que pode usar e o que dá problema',
  'Marca pede conferência própria antes de virar placa, embalagem ou fachada: nome, desenho e combinação de cores muito parecidos com os de outro negócio do mesmo ramo confundem a cliente e podem gerar reclamação de quem já usava aquilo. Pesquisar o nome escolhido nas redes, no mapa da cidade e em busca comum, e mudar cedo quando houver colisão evidente, custa bem menos que trocar tudo depois de impresso. Modelo pronto de biblioteca também tem limite honesto: trocar só o texto de um modelo popular não torna a peça exclusiva, e outra pessoa pode publicar arte quase igual no mesmo dia. Personalizar de verdade é compor com foto própria, paleta e fontes da identidade, mudar estrutura e respiro, e guardar registro da licença de cada elemento usado comercialmente. Bonito, legível, legal e reconhecível como teu: os quatro juntos.');
refsDaAula(designCanva, 'Licenças: o que pode usar e o que dá problema',
  ['wikimedia-commons', 'sebrae']);

/* Prompts: conferir fonte aberta e número recalculado; anonimizar nem
   sempre basta quando os detalhes juntos identificam a pessoa. */
acrescentarTeoria(iaPrompts,
  'A IA erra com confiança: conferir antes de acreditar',
  'Conferência boa tem método curto: abrir a fonte indicada e ler o trecho que sustentaria a afirmação, conferir quem publicou e em que data, e desconfiar de citação perfeita demais que não se localiza em lugar nenhum fora da resposta. Número importante se recalcula com os dados originais, porque conta apresentada com segurança também pode nascer errada. Em tema que afeta saúde, dinheiro, direito ou prazo oficial, uma segunda fonte independente, de preferência oficial, separa informação sólida de repetição do mesmo erro. Vale guardar, junto do texto final, de onde cada fato veio: quando alguém perguntar “quem disse isso?”, a resposta é a fonte conferida, nunca “a IA falou”.');
acrescentarTeoria(iaPrompts,
  'Privacidade: o que nunca colar numa IA',
  'Apagar nome e número nem sempre anonimiza: em negócio pequeno ou cidade pequena, a combinação de bairro, profissão, data, valor e história rara identifica a pessoa mesmo sem nome nenhum. Antes de colar, relê o texto como quem conhece a cliente leria; se der para reconhecer quem é, resume mais, troca detalhe que não muda a tarefa e retira o que só serve de curiosidade. Foto pede o mesmo filtro, porque rosto, fachada, placa e documento aparecem no fundo sem a gente notar. E resposta gerada a partir de caso real se revisa inteira antes de enviar a qualquer pessoa, conferindo se nenhum dado colado voltou no texto final disfarçado de exemplo.');
refsDaAula(iaPrompts, 'Direitos autorais e originalidade ao usar IA',
  ['wikimedia-commons', 'wikipedia']);

/* Web: conta da hospedagem e do domínio protegidas, e página testada com
   texto ampliado e vídeo legendado. */
acrescentarTeoria(programacaoWeb,
  'Segurança básica: texto de visitante não vira código',
  'A conta onde o site mora também é parte da segurança: hospedagem, domínio e serviço de formulário com senha única e forte, verificação em duas etapas ativada quando o serviço oferece, e acesso compartilhado só com quem realmente precisa, retirado quando a ajuda termina. Quem controla essa conta controla a página inteira, o endereço e as mensagens do formulário, então ela recebe o mesmo cuidado de conta de banco, sem senha repetida de rede social. Renovação do domínio em dia e dados de contato atualizados evitam perder o endereço conhecido das clientes por esquecimento. Segurança básica, no fim, é proteger três coisas ao mesmo tempo: quem visita, os dados que ela confia e a chave da própria casa digital.');
acrescentarTeoria(programacaoWeb,
  'Acessibilidade prática: teclado, foco visível e movimento respeitoso',
  'Dois testes fecham a conferência de acessibilidade sem ferramenta cara. O primeiro é ampliar o texto da página até o dobro no navegador e no celular: nada pode cortar, sobrepor botão ou exigir rolagem para o lado para ler preço e horário, porque muita gente navega assim todo dia. O segundo é assistir a qualquer vídeo da página sem som: se a informação importante só existe na fala, legenda ou transcrição em texto precisa acompanhar, servindo também a quem está em ambiente barulhento. Informação que só aparece ao passar o mouse por cima segue o mesmo destino, porque no toque do celular esse gesto não existe; o essencial fica visível ou atrás de botão claro que qualquer pessoa consegue acionar.');
refsDaAula(programacaoWeb, 'Segurança básica: texto de visitante não vira código',
  ['mdn-web', 'mdn-javascript']);
refsDaAula(programacaoWeb, 'Acessibilidade prática: teclado, foco visível e movimento respeitoso',
  ['mdn-web', 'wikipedia-programacao']);

module.exports = [
  marketingConteudo,
  financasNegocio,
  confeitaria,
  belezaCilios,
  designCanva,
  iaPrompts,
  programacaoWeb,
];

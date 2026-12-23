'use strict';
/* Análise convencional de texto próprio (sem IA): padrões observáveis por
   regras e rubrica, cada apontamento com o motivo da correção e respeito ao
   estilo de quem escreve. Não julga ideia nem reescreve pela pessoa; a AXIA,
   quando ligada, complementa com retorno personalizado. */
const CONECTORES = ['porque', 'porém', 'mas', 'entretanto', 'portanto', 'logo', 'assim', 'além disso',
  'por exemplo', 'primeiro', 'depois', 'enquanto', 'apesar', 'contudo', 'ou seja', 'enfim', 'também'];
const INFORMAIS = ['né', 'tá', 'pra', 'pro', 'tipo', 'aí', 'daí', 'kkk', 'vc', 'tbm', 'hj', 'mt'];

function analisarTexto(raw) {
  const text = String(raw || '').slice(0, 12000);
  const limpo = text.trim();
  const palavras = limpo ? limpo.split(/\s+/) : [];
  const frases = limpo.split(/[.!?…]+/).map(s => s.trim()).filter(Boolean);
  const paragrafos = limpo.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const lower = ' ' + limpo.toLowerCase() + ' ';
  const conectoresUsados = CONECTORES.filter(c => lower.includes(' ' + c + ' ') || lower.includes(' ' + c + ','));
  const informais = INFORMAIS.filter(c => new RegExp('(^|\\s)' + c + '(\\s|$|[.,!?])').test(lower));
  const repetidas = [];
  for (let i = 1; i < palavras.length; i++) {
    const a = palavras[i - 1].toLowerCase().replace(/[^\p{L}]/gu, '');
    const b = palavras[i].toLowerCase().replace(/[^\p{L}]/gu, '');
    if (a && a === b && !repetidas.includes(a)) repetidas.push(a);
  }
  const frasesLongas = frases.filter(f => f.split(/\s+/).length > 35).length;
  const semMaiuscula = (limpo.match(/[.!?]\s+[a-zà-ÿ]/g) || []).length;
  const espacosDuplos = (limpo.match(/ {2,}/g) || []).length;
  const virgulas = (limpo.match(/,/g) || []).length;
  const pontuacaoFinal = /[.!?…]["'”)]?$/.test(limpo);

  const apontamentos = [];
  const add = (tipo, titulo, motivo, sugestao) => apontamentos.push({ tipo, titulo, motivo, sugestao });
  if (repetidas.length) add('revisao', 'Palavra repetida seguida: ' + repetidas.join(', '),
    'Repetição seguida costuma ser deslize de digitação e trava a leitura.',
    'Apaga uma das duas e relê a frase em voz alta pra conferir o ritmo.');
  if (semMaiuscula) add('ortografia', 'Frase começando com letra minúscula depois do ponto',
    'Depois de ponto final, a frase nova começa com maiúscula: é o sinal visual de ideia nova.',
    'Procura cada ponto e confere a primeira letra da frase seguinte.');
  if (frasesLongas) add('clareza', frasesLongas + ' frase(s) muito longa(s) (mais de 35 palavras)',
    'Frase longa demais mistura ideias e quem lê se perde no meio.',
    'Quebra em duas frases onde muda a ideia, ou usa vírgula e conector pra respirar.');
  if (palavras.length >= 60 && conectoresUsados.length === 0) add('coesao', 'Nenhum conector ligando as ideias',
    'Conectores (porque, porém, portanto, por exemplo) mostram a relação entre as frases; sem eles o texto vira lista solta.',
    'Testa ligar duas frases com o conector que diz a relação de verdade entre elas.');
  if (palavras.length >= 120 && paragrafos.length === 1) add('organizacao', 'Texto longo em um parágrafo só',
    'Parágrafo marca mudança de assunto ou de etapa do raciocínio; sem quebra, tudo parece uma coisa só.',
    'Quebra onde começa uma ideia nova: apresentação, desenvolvimento e fechamento já ajudam.');
  if (espacosDuplos) add('revisao', 'Espaços duplos no texto',
    'Detalhe de revisão que passa impressão de descuido em texto formal.',
    'Um espaço só entre palavras e depois da pontuação.');
  if (limpo && !pontuacaoFinal) add('pontuacao', 'Texto sem pontuação no final',
    'O ponto final fecha a ideia e avisa que o texto acabou.',
    'Termina com ponto, interrogação ou exclamação, conforme a intenção.');
  if (informais.length) add('registro', 'Marcas de linguagem informal: ' + informais.join(', '),
    'Não é erro em conversa e rede social; em texto formal (trabalho, prova, e-mail) essas marcas pesam contra.',
    'Mantém teu jeito onde cabe; na versão formal, troca pela forma completa equivalente.');
  if (!apontamentos.length && palavras.length >= 20) add('positivo', 'Nenhum padrão problemático detectado',
    'Pelas regras conferidas (pontuação, repetição, conectores, parágrafos), o texto está limpo.',
    'Próximo passo: relê procurando precisão das palavras e força do argumento.');

  return {
    ok: true, metodo: 'analise-convencional-sem-ia',
    limitacao: 'Análise por regras e rubrica sobre padrões observáveis. Não julga a qualidade das ideias nem substitui leitura humana; a AXIA complementa quando ligada.',
    metricas: {
      palavras: palavras.length, frases: frases.length, paragrafos: paragrafos.length,
      palavrasPorFrase: frases.length ? Math.round(palavras.length / frases.length) : 0,
      virgulas, conectoresUsados, marcasInformais: informais,
    },
    padroes: {
      ritmo: frases.length && palavras.length / frases.length > 25 ? 'frases longas: ritmo denso, pede respiro'
        : frases.length && palavras.length / frases.length < 8 ? 'frases curtas: ritmo direto, cuidado pra não picotar a ideia'
        : 'ritmo equilibrado entre frase curta e longa',
      coesao: conectoresUsados.length >= 3 ? 'conectores variados ligando as ideias'
        : conectoresUsados.length ? 'alguns conectores presentes' : 'pouca ligação explícita entre ideias',
      registro: informais.length ? 'tom informal detectado' : 'sem marcas informais detectadas',
    },
    apontamentos,
    preservaEstilo: 'As sugestões corrigem padrão, não personalidade: tua voz, tuas escolhas e teu jeito de dizer continuam teus.',
  };
}
module.exports = { analisarTexto };

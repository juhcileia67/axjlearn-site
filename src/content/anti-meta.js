'use strict';
/* Separação formal: instrução interna de desenvolvimento/planejamento da
   plataforma nunca é conteúdo educacional. Aula ensina o assunto, com
   conceito explicado, exemplo prático do tema e exercício. */
const META_PATTERNS = [
  /\bclaude\b/i, /\baxjlearn\b/i,
  /desenvolvimento d[ao] (plataforma|curso|site|aplicativo)/i,
  /planejamento d[ao] (plataforma|curso|site|aplicativo)/i,
  /instruções internas/i, /etapas internas/i,
  /banco de conteúdo/i, /curadoria/i, /incremento (publicável|do site)/i,
  /corrigid[ao] no servidor/i, /avaliação (final|do módulo)/i,
  /certificado (só|com|de domínio|liberado)/i, /domínio (de|com)? ?70/i, /70 ou mais/i,
  /\bneste curso\b/i, /\bnesta aula\b/i, /rel[êe] (os )?resumos/i,
  /fa[çz]a? a avaliação/i, /marcar (a aula |as aulas )?como feita/i,
  /conteúdo (autoral|guardado|preparado e revisado)/i,
];
const GENERATED_META_PATTERNS = [
  ...META_PATTERNS,
  /\bservidor\b/i, /\bendpoint\b/i, /POST \/api\//i,
  /gerador estrutural/i, /\bfallback\b/i, /sem IA ligada/i, /estrutura guiada/i,
  /será (ensinado|abordado|apresentado|explicado)/i,
  /conteúdo será/i, /o que será ensinado/i,
  /(nesta aula|neste curso|ao longo do curso)[^.]{0,90}\b(vai|irá|aprenderá|verá)\b/i,
  /promessa do que/i, /roteiro do que será/i,
];
function findMeta(text, generated) {
  const s = String(text || '');
  return (generated ? GENERATED_META_PATTERNS : META_PATTERNS)
    .map(p => s.match(p)).filter(Boolean).map(m => m[0]);
}
function collectStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(v => collectStrings(v, out));
  else if (value && typeof value === 'object')
    Object.entries(value).forEach(([k, v]) => {
      if (!['id', 'type', 'imagePrompt', 'provider', 'limitation'].includes(k)) collectStrings(v, out);
    });
  return out;
}
function generatedMetaErrors(value) {
  return [...new Set(collectStrings(value).flatMap(s => findMeta(s, true)))];
}
function hasExample(text) {
  return /(por exemplo|exemplo\s*:|imagine|considere o caso|na prática\s*:)/i.test(String(text || ''));
}
module.exports = { META_PATTERNS, GENERATED_META_PATTERNS, findMeta, generatedMetaErrors, hasExample };

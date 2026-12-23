# AXJLearn Cursos Livres — site standalone

Site do AXJLearn **publicado fora da Muse, no Render, na outra conta da Juciléia**: https://axjlearn.onrender.com (repo `juhcileia67/axjlearn-site`, plano free).
Tudo gratuito: **sem pagamento, sem curso pago, sem checkout, sem assinatura.**

O site e o aplicativo Android são o mesmo AXJLearn, ligados: o progresso, as anotações
e os guias concluídos sincronizam entre os dois depois do pareamento por código.

## O que tem aqui

- **Início** com a logo oficial (exatamente como enviada, sem redesenhar) e identidade
  ameixa/roxo profundo + dourado premium + magenta.
- **Explorar**: 12 cursos gratuitos, com busca e filtro por área.
- **AXIA**: conversa com a professora virtual (precisa ligar no servidor — ver abaixo).
- **Vida real / “Mãe, como faz?”**: 24 guias pesquisáveis do dia a dia (arroz, lavar
  calcinha/cueca, identidade, banco, Pix…), com passo a passo marcável, ouvir em voz
  alta, cuidados e erros comuns.
- **Já estou estudando / Modo Imersão — Meus Estudos**: espaço próprio pra quem
  já estuda em qualquer instituição/modalidade (várias formações ao mesmo
  tempo): instituição, curso, período, disciplinas, professores, grade,
  horários, provas, trabalhos, prazos, notas e metas; biblioteca de materiais
  com arquivo real (foto de livro/quadro/caderno, PDF/apostila, slides,
  documentos, gravação autorizada, vídeo/link, exercícios, avaliações
  anteriores, livro digital, material do professor — exemplos, nunca lista
  fechada); AXIA acadêmica (aula, resumo, mapa mental, flashcards, diagrama
  SVG, questionário, simulado, exercício, revisão espaçada, debate, voz pelo
  navegador); trabalhos/projetos/TCC com orientação sem fazer pela pessoa e
  fontes por links de busca acadêmica; calendário, cronograma automático,
  lembretes na plataforma, calculadora de médias, radar de dificuldades e
  evolução por disciplina. Sincroniza com o Android na mesma conta.
- **Meu Espaço**: XP, mapa do que já aprendeu, anotações e certificado.
- **Comunidade**: grupos de estudo e mural.
- **Conectar o aplicativo Android**: gera código de 6 números para digitar no app.
- **Contas gratuitas** com senha guardada com hash (nunca em texto puro), cookie seguro
  e limite de tentativas nos pontos sensíveis. Também tem **Entrar com Google**
  (Google Identity Services) quando `GOOGLE_CLIENT_ID` estiver cadastrado; sem ele,
  a tela avisa com honestidade e o login por e-mail continua funcionando.
- **API de sincronização** para o Android: perfil, cursos, guias, progresso, anotações,
  projetos e conquistas.

## Como subir na outra conta Render (passo a passo)

1. Cria a conta nova no Render com o **outro e-mail** da Juciléia (render.com → Get Started).
   A senha dessa conta é só dela: **nunca mandar senha pelo chat**.
2. Coloca este pacote num repositório Git dela (GitHub) — ou usa o envio manual de
   arquivos, se preferir. Nenhuma chave vai dentro do código.
3. No Render novo: **New → Blueprint** (ele lê o `render.yaml` daqui) ou
   **New → Web Service** apontando para o repositório, com:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plano: **Free**
4. Em **Environment**, cadastra as variáveis da tabela abaixo.
5. Deploy. O endereço sai algo como `https://axjlearn.onrender.com` (o nome pode variar
   se já existir outro igual).

> Já publicado na outra conta (serviço `axjlearn`, free). A conta Render
> anterior da Juciléia não é usada por este site.

## Variáveis para cadastrar no Render (Environment)

| Variável | Para quê | Valor |
|---|---|---|
| `NODE_ENV` | Modo produção (cookie seguro) | `production` (já vem no render.yaml) |
| `SESSION_SECRET` | Protege as sessões de login | O Blueprint gera sozinho; se criar na mão, inventa um texto longo e secreto |
| `GOOGLE_CLIENT_ID` | Liga o “Entrar com Google” | ID público do cliente OAuth tipo **Web** criado no Google Cloud (não é segredo; nunca colocar o *client secret* aqui) |
| `AXIA_PROVIDER` | Preset da AXIA | `gemini` para a opção gratuita recomendada |
| `AXIA_API_KEY` | Chave do provedor de IA da AXIA | Colar direto no painel do Render, **nunca no chat nem no código** |
| `AXIA_MODEL` | Nome do modelo de IA escolhido | Com Gemini, pode deixar vazio: entra `gemini-3.5-flash-lite` |
| `AXIA_BASE_URL` | Endereço do provedor (opcional) | Com Gemini, pode deixar vazio: entra a base oficial OpenAI-compatível do Google |
| `AXIA_TIMEOUT_MS` | Timeout da chamada ao provedor (opcional) | Padrão `30000` |
| `AXIA_RATE_LIMIT_PER_10MIN` | Limite de chamadas da AXIA por conta/IP em 10 min (opcional) | Padrão `60` |
| `STUDIES_MAX_FILE_MB` | Limite por arquivo de material em Meus Estudos (opcional) | Padrão `10` |
| `STUDIES_USER_QUOTA_MB` | Cota de arquivos por conta em Meus Estudos (opcional) | Padrão `60` |
| `DATABASE_URL` | PostgreSQL opcional (persistência definitiva) | Ao cadastrar, a migração do JSON é automática na subida — ver seção Persistência |

Sem chave, o site abre e funciona inteiro e a AXIA responde em
`fallback-local` honesto, dizendo exatamente qual variável falta
(ver Contrato da API). Nada é fingido.

### Ligar a AXIA de graça com Gemini (passo a passo simples)

1. Entra em **aistudio.google.com/apikey** com tua conta Google.
2. Toca em **Create API key** (criar chave). No free tier não precisa cartão.
3. Copia a chave, mas **não manda no chat**.
4. No **Render → serviço axjlearn → Environment**, cadastra:
   - `AXIA_PROVIDER` = `gemini`
   - `AXIA_API_KEY` = cola a chave direto lá
5. Salva e espera o Render republicar. Modelo econômico
   `gemini-3.5-flash-lite` e endereço oficial do Google entram sozinhos.
6. Confere em `/api/health`: `axia.configured:true` e
   `axia.provider:"gemini"`. Se estiver `fallback-local`, ainda não ligou.

O free tier tem limites por projeto e as regras podem mudar; confere os
limites atuais no AI Studio. Não envie dados sensíveis pela camada gratuita.


## Entrar com Google (site e aplicativo)

O botão oficial do Google aparece na tela de conta quando `GOOGLE_CLIENT_ID`
estiver cadastrado no Render. Sem essa variável, o site mostra “Entrar com
Google está sendo ligado” e o login por e-mail/senha segue normal.

### O que a Juciléia faz uma vez no Google Cloud

1. Entra em **console.cloud.google.com** com a conta Google dela e cria (ou
   escolhe) um projeto, ex.: **AXJLearn**.
2. Em **APIs e serviços → Tela de consentimento OAuth**: tipo **Externo**, nome
   do app **AXJLearn**, e-mail de suporte dela; salva e publica o app.
3. Em **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**:
   tipo **Aplicativo da Web**, nome **AXJLearn site**.
4. Em **Origens JavaScript autorizadas**, adiciona exatamente:
   `https://axjlearn.onrender.com`
   (sem barra no final). Não precisa de URI de redirecionamento para este fluxo.
5. Copia o **ID do cliente** (termina em `.apps.googleusercontent.com`) e cadastra
   no Render em **Environment → GOOGLE_CLIENT_ID**. O *client secret* não é usado
   aqui e não deve ser mandado pelo chat nem colocado no código.

Depois disso, quem já tem conta com o mesmo e-mail verificado entra na mesma
conta (sem duplicar). Vindo do aplicativo (`?from=app`), depois de entrar o
site gera o código de pareamento e mostra **“Voltar pro aplicativo”**
(`axjlearn://pair?code=...`).

## Limites honestos do plano gratuito

- **O serviço “dorme”** depois de um tempo sem visita no plano free: a primeira abertura
  pode demorar uns 30–60 segundos. É normal do Render gratuito.
- **Banco em arquivo**: contas e progresso ficam num JSON com escrita atômica,
  backup `.bak` e migração de schema (ver Persistência). No plano free, esse
  arquivo **ainda pode sumir num reinício/deploy novo** — contas criadas podem
  se perder. Caminho definitivo: PostgreSQL via `DATABASE_URL`.
- **Banda**: o site é leve de propósito (sem bibliotecas pesadas, logo única em cache),
  para não repetir o susto de banda dos outros sites.
- **Google rápido e cache sem mistura**: o Client ID público já vai embutido na página,
  o script do Google carrega em paralelo com preconnect/preload, o botão nasce como
  esqueleto premium e as chaves JWKS aquecem na subida do servidor. HTML revalida;
  JS/CSS versionados (`ASSET_VERSION` em `server.js`, hoje `20261222-8`) são imutáveis
  e comprimidos com Brotli/gzip. A cada publicação com JS/CSS novos, suba a versão.

## Ligação com o aplicativo Android

1. No site, a pessoa entra na conta e toca em **Celular → Gerar código de conexão**.
2. No aplicativo Android, em **Conectar ao site**, digita o código de 6 números
   (vale 10 minutos).
3. O servidor devolve um token do aparelho; a partir daí o app sincroniza por:
   - `GET /api/sync` — baixa perfil + estado (progresso, salvos, anotações, projetos,
     conquistas, mural)
   - `PUT /api/sync` — envia o estado atualizado
   - Autenticação: `Authorization: Bearer <token do aparelho>`
4. Antes do pareamento, o site mostra “nenhum aparelho conectado”. Sem fingimento.

## Rodar e testar no computador

```bash
npm start        # abre em http://localhost:3000
npm test         # suíte completa: provedor mock, fallback sem chave, sync/conversas/memória, certificado, Google, migração, Meus Estudos, expansão Parte 1, Parte 2 (modos/projetos/trilhas) + DOM das abas
```

Não precisa instalar nada além do Node 18+: o servidor não tem dependências.

## Estrutura

```
server.js            servidor + API (contas, Google, pareamento, sync, conversas, memória, AXIA multimodal)
src/studies.js       Meus Estudos: CRUD, materiais/arquivos, planejamento, AXIA acadêmica
src/expansion.js     Expansão Parte 1: diagnóstico, perfil inteligente, mapa, radar
src/parte2.js        Expansão Parte 2: modos de aula, Aprender Fazendo, trilhas
public/index.html    página do site
public/styles.css    identidade visual
public/app.js        telas e comportamento
public/estudos.js    área Meus Estudos (Modo Imersão)
public/catalog.js    cursos, guias “Mãe, como faz?” e grupos
public/assets/logo-axjlearn.jpg   logo oficial, arquivo exato enviado
render.yaml          receita de publicação no Render
.env.example         nomes das variáveis (sem valores)
test/smoke.js        teste local
```

Desenvolvido por AXJ Creative.


## Bolha da AXIA, regra de ensino e certificado

- Logada, a pessoa vê a bolha flutuante da AXIA no site: arrastável, minimizável, expansível e fechável, com conversa sem sair do curso/guia.
- Em curso, aula, exercício ou avaliação, a AXIA não dá resposta na lata: guia com perguntas, dicas progressivas e pede a tentativa. Em conversa do dia a dia, fora de curso, responde direto.
- Certificado só com aprendizagem demonstrada: avaliação final (perguntas, 70 pontos) + desafio/projeto (30 pontos), domínio mínimo de 70. Abaixo disso, mostra o que revisar e permite tentar de novo. O registro fica no servidor; o cliente não forja aprovação.

## Contrato da API (site e Android — fixo)

Autenticação: cookie de sessão do site **ou** `Authorization: Bearer <token do
aparelho>` do pareamento — os dois valem para a mesma conta em `/api/state`,
`/api/sync`, `/api/conversations` e `/api/memory`. Os endpoints da AXIA também
aceitam visitante, mas a memória autorizada só entra com conta logada e ligada.

### AXIA real (multimodal)

Provedor compatível com OpenAI (`POST {AXIA_BASE_URL}/chat/completions`, com
visão via `image_url`), configurado só por variável de ambiente:
`AXIA_API_KEY` + `AXIA_MODEL` (+ `AXIA_BASE_URL` opcional, `AXIA_TIMEOUT_MS`,
`AXIA_RATE_LIMIT_PER_10MIN`). Personalidade da AXIA, admitir incerteza,
contexto completo da conversa enviada e memória autorizada injetada **só** se
a pessoa ligou em `/api/memory`.

Sem `AXIA_API_KEY` e/ou `AXIA_MODEL`, **nada é fingido**: `/api/health` traz
`axia: {configured:false, provider:"fallback-local", missing:[...], limitation}`
dizendo exatamente qual variável falta, e cada endpoint responde
`provider:"fallback-local"` com `limitation` — genérico, sem roteiro de
assuntos. Erro/timeout do provedor volta honesto (502/504), sem resposta falsa.

Regra de ensino: `context.mode:"curso"` nunca entrega a resposta pronta da
atividade (guia com perguntas/dicas); `mode:"conversa"` (cotidiano) responde
direto. Exemplos citados são exemplos, nunca lista fechada.

- `POST /api/axia/chat`
  `{messages:[{role,content}], context:{mode:"curso"|"conversa",courseTitle,lessonTitle,goal}, attachments:[{kind:"image"|"document",name,mime,dataUrl?,text?}]}`
  → `{ok,text,reply,provider:"axia"|"fallback-local",limitation?}`
  (`reply` é alias legado do site; o legado `{contexto:{modo,curso,aula}}`
  também segue aceito). Imagem (PNG/JPEG/WebP/GIF, ~4 MB, máx. 4 anexos) vai
  como `image_url`; documento entra como texto limitado (20 mil caracteres
  por documento, 40 mil no total). Validação de tipo/tamanho e rate limit.
- `POST /api/axia/stream` — mesmo corpo → SSE `text/event-stream` com eventos
  `{"type":"delta","text"}`, `{"type":"done","provider","limitation"?}` ou
  `{"type":"error","message","limitation"}`. Se o provedor não entregar
  streaming, a resposta vem de uma vez com `limitation` avisando.
- `POST /api/axia/vision`
  `{imageDataUrl,question,context:{activity,step,goal}}`
  → `{ok,text,target:{x,y,label,shape:"arrow"|"circle"|"highlight"}|null,stepComplete,confidence,provider,limitation?}`
  com `x`/`y`/`confidence` normalizados 0..1 e validados/clampados no
  servidor. Sem IA ou com resposta inválida: `target:null`, `confidence:0`,
  limitação clara — nenhum alvo inventado.
- `POST /api/learning/plan`
  `{goal,level?,mode?,timeAvailable?,interests?}`
  → `{ok,plan:{title,diagnosticQuestions[],modules:[{title,lessons:[{title,objective,material,exercise}]}],project,assessment:{criteria[]},experiences[]},provider,limitation?}`
  para **qualquer** assunto. Com IA: JSON estruturado validado no servidor.
  Sem IA (ou JSON inválido): gerador estrutural genérico baseado no objetivo
  digitado, marcado `fallback-local` com a limitação.

### Ecossistema / sincronização

- `GET|POST /api/conversations`, `GET|PUT|DELETE /api/conversations/:id` —
  conversas no servidor por conta (`id,title,messages,context,createdAt,
  updatedAt`). PUT com `updatedAt` mais antigo que o do servidor não
  sobrescreve: devolve a versão mais nova com `limitation`.
- `GET|PUT /api/memory` — `{enabled,items[]}` (máx. 100 itens de 500
  caracteres). Só é injetada na AXIA com `enabled:true`.
- `GET|PUT /api/sync` (e `/api/state`) — perfil, progresso, cursos criados
  (`createdCourses`), anotações (`notes`), materiais (`materials`),
  preferências (`preferences`), projetos, salvos, conquistas, mural,
  certificados, conversas e memória. Merge por `updatedAt` em união: campo
  ausente nunca apaga o guardado, estado antigo perde nos conflitos mas os
  itens novos dele entram. Avaliações e certificados são registros só do
  servidor: certificado apenas depois de aprendizagem demonstrada na
  avaliação (perguntas 70 + desafio 30, domínio mínimo 70); o cliente não
  forja aprovação mandando estado pronto.

### Meus Estudos / Modo Imersão (site e Android, mesma conta)

Autenticação igual ao resto: cookie de sessão **ou** `Authorization: Bearer
<token do aparelho>`. Tudo é por conta; item de outra conta é 404. Schema v3 acrescentou `studies` e a v4 acrescenta `expansion` (Parte 1) por conta sem tocar em contas/dados existentes.
Exemplos de `type`/`kind`/`level` são exemplos: os campos aceitam texto livre.

Modelo `studies`: `{settings, formations[], subjects[], events[], grades[],
materials[], projects[], reviews[], mastery[], artifacts[], goals[],
sessions[], deleted[] (tombstones), updatedAt, limits}`.

- `formations`: `id, institution, course, level, period, year, shift,
  startDate, endDate, goals[], notes, archived, createdAt, updatedAt` — várias
  simultâneas (faculdade, escola, técnico, pós, livre…).
- `subjects`: `id, formationId, name, teacher, code, room,
  schedule[{weekday 0=dom..6=sáb, start "HH:MM", end, room}], goals[], notes,
  grading{scale, passing, note}, archived`.
- `events`: `id, formationId, subjectId, type (prova/trabalho/atividade/
  aula/prazo/…), title, description, dueAt, startAt, endAt, priority
  (baixa|media|alta|urgente), status (pendente|fazendo|feito|entregue|
  cancelado), weight, score, maxScore, remindAt, reminderMinutes, notes`.
  Datas em milissegundos desde epoch (aceita ISO na entrada).
- `grades`: `id, formationId, subjectId, eventId, title, score, maxScore,
  weight, date, notes`.
- `materials`: `id, formationId, subjectId, kind, title, description, source,
  author, url, tags[], authorized, extractedText (até 60 mil caracteres),
  textState, storageState (arquivo-guardado|link|texto|metadados), limitation,
  mime, size, originalName, file{stored,size,mime,ext,sha256}|null, fileUrl`.
- `projects`: `id, formationId, subjectId, type (trabalho/projeto/TCC/…),
  title, brief (enunciado), deadline, status, structure[{id,title,notes,done}],
  sources[{title,url,notes,accessedAt}], draft, notes`.
- `reviews`: `id, formationId, subjectId, materialId, topic, dueAt,
  intervalDays, ease, repetitions, lastResult, lastAt, status`.
- `mastery`: `id, formationId, subjectId, topic, status
  (dominado|revisar|nao-compreendeu|em-progresso), confidence, notes`.
- `artifacts`: `id, formationId, subjectId, materialId, projectId, kind,
  title, provider (axia|fallback-local), limitation,
  content{text, items[], flashcards[{front,back}],
  questions[{prompt,hint,options[]}] (nunca gabarito), nodes[{label,children[]}],
  edges[{from,to,label}], links[{label,url}], svg}`.
- `goals`: `id, formationId, subjectId, title, scope
  (diaria|semanal|mensal|semestre), targetMinutes, doneMinutes, dueAt, done`.
- `sessions`: `id, formationId, subjectId, eventId, reviewId, title, startAt,
  endAt, minutes, kind, auto, status (planejada|feita|pulada), rationale`.
- `settings`: `{dailyMinutes, weeklyGoalMinutes, gradeScale, passingGrade,
  availability[{weekday,start,end}], updatedAt}`.

Endpoints:

- `GET /api/studies` → `{ok, studies, serverTime}` (com `limits` honestos).
- `PUT /api/studies` `{studies}` → merge de sincronização: união por
  `id`/`updatedAt`, campo ausente nunca apaga, versão antiga perde no
  conflito mas item novo entra, `deleted[]` (tombstones) apaga sem
  ressuscitar em sync velho. O binário de material **não** viaja no merge:
  se o servidor ainda não tem o arquivo, fica metadados+texto com
  `limitation` dizendo isso (reenviar pelo endpoint de material).
- CRUD por coleção: `GET|POST /api/studies/:collection`,
  `GET|PUT|PATCH|DELETE /api/studies/:collection/:id`, com
  `:collection` em `formations|subjects|events|grades|materials|projects|
  reviews|mastery|artifacts|goals|sessions`. POST com `id` conhecido é
  upsert. GET de coleção aceita `?subjectId=&formationId=`. Limites de
  quantidade por conta e rate limit de escrita (600/10 min; upload 60/10 min).
- Materiais com arquivo: `POST /api/studies/materials` com
  `file:{name, mime, dataUrl}` (base64). Aceitos: PDF, PNG/JPG/WebP/GIF,
  TXT/MD/CSV/JSON, DOCX/PPTX/XLSX, MP3/M4A/WAV/OGG, MP4/WebM — conferidos
  também pelo conteúdo (magic bytes). Limites: `STUDIES_MAX_FILE_MB`
  (padrão 10 MB/arquivo) e `STUDIES_USER_QUOTA_MB` (padrão 60 MB/conta);
  acima disso é 413 honesto pedindo link/metadados ou versão menor. Tipo
  fora da lista é 415. Gravação de aula exige `authorized:true`. O arquivo
  fica em `DATA_DIR/uploads/<conta>/` e baixa em
  `GET /api/studies/materials/:id/file` (cookie ou Bearer; 404 pra outra
  conta, 410 se o plano gratuito limpou o arquivo — metadados/texto ficam).
  Texto é extraído no servidor de TXT/MD/CSV/JSON, PDF (streams de texto) e
  DOCX/PPTX/XLSX (XML interno), guardado até 60 mil caracteres; foto/áudio/
  vídeo/PDF escaneado ficam `textState:"sem-texto"` com `limitation` clara —
  sem IA ninguém finge que leu. Sem arquivo: `url` (link), `extractedText`
  colado ou só metadados, com `storageState` correspondente.
- `GET /api/studies/search?q=&subjectId=&formationId=&kind=` → materiais
  (título/etiquetas/texto extraído), disciplinas, projetos e eventos.
- `GET /api/studies/dashboard` → `{dashboard:{indicators, reminders
  (lembretes na plataforma), overdue, upcoming, priorities, perSubject
  (média, domínio, dificuldade, evolução), difficultyRadar, calendar
  (eventos+sessões+aulas da grade, 30 dias), goals, settings, learningMap}}`.
- `POST /api/studies/plan` `{horizonDays?, dailyMinutes?, availability?,
  settings?}` → cronograma automático salvo em `sessions`: reorganiza por
  prazos/provas, revisões espaçadas, tópicos não compreendidos, médias
  baixas e disponibilidade (padrão honesto 19:00–21:00 se não configurar),
  respeitando minutos/dia e sem sobrepor sessões existentes. Sessões
  automáticas futuras substituídas viram tombstone.
- `PUT /api/studies/settings` `{settings}`; `POST
  /api/studies/grades/calculate` `{scale, target, remainingWeight|totalWeight,
  grades[{score,maxScore,weight}]}` → média atual, média necessária no que
  falta e se é viável.
- `POST /api/studies/mastery/mark` `{subjectId, topic, status}` (upsert por
  disciplina+tópico); `POST /api/studies/reviews/:id/result`
  `{result:"lembrei"|"quase"|"esqueci"}` → próximo intervalo/dueAt
  (repetição espaçada).
- `POST /api/studies/axia` `{action, subjectId?, materialId?, projectId?,
  prompt?, topic?, text?, save?}` com `action` em `interpretar|aula|resumo|
  mapa|flashcards|diagrama|questionario|simulado|exercicio|revisao|debate|
  trabalho|fontes` → `{ok, action, artifact, saved, provider, limitation?,
  reviewsCreated}`. Com `AXIA_API_KEY`+`AXIA_MODEL`: interpretação real do
  material (foto vai como `image_url` quando guardada), JSON estruturado
  validado, SVG de mapa/diagrama montado no servidor a partir dos nós
  (nunca SVG cru do provedor). Sem chave: organização/extração local do
  texto guardado (resumo extrativo, flashcards de definições/lacunas, mapa
  da estrutura, questões sem gabarito, revisão que cria itens espaçados),
  sempre `provider:"fallback-local"` + `limitation` dizendo o que falta —
  sem texto legível, admite que não leu. Regra: em exercício/simulado/
  questionário/trabalho a AXIA guia sem resposta pronta e não escreve o
  trabalho pela pessoa; `questions` nunca carregam gabarito (o servidor
  remove qualquer campo de resposta). `fontes` devolve só links de busca
  verificáveis (Google Acadêmico, Google Livros, SciELO, CAPES, BDTD, DOAJ)
  — citação inventada, nunca. Voz é TTS do navegador/aparelho sobre o texto
  do artefato/material.
- Sincronização geral: `GET|PUT /api/sync` e `/api/state` também carregam
  `studies` (merge igual ao `PUT /api/studies`), pra o Android baixar/subir
  tudo na mesma conta. Chat com `context:{mode:"estudo", subjectTitle,
  materialTitle}` vale como curso: guia sem resposta na lata; conversa
  cotidiana segue direta. Certificado continua só demonstrando.
- Bolha do site: cabeçalho compacto, conversa maior, rodapé
  anexo/campo/microfone/enviar e menu de ferramentas com Meus Estudos,
  materiais, planejamento, conversa completa, ouvir e limpar — sem botões
  duplicados e sem emoji como ícone.


### Expansão Parte 1 — diagnóstico, perfil inteligente, mapa e radar

Autenticação igual ao resto (cookie ou `Authorization: Bearer <token do
aparelho>`), tudo por conta. Schema v4 acrescenta `expansion` por conta,
migração aditiva sem tocar em contas/dados. Sem pagamento; certificado
segue só demonstrando. Assunto é texto livre (exemplos nunca são lista
fechada). Modos de aula, projetos (Aprender Fazendo) e trilhas são a Parte 2, abaixo.
Certificados públicos, portfólio, comunidade, estúdio e biblioteca **não**
fazem parte destas entregas.

Modelo gravado `expansion`: `{profile, diagnostic, learningMap:{nodes[],
edges[]}, radarSignals[], deleted[] (tombstones), updatedAt, limits}`.

- `profile`: `displayName, goals[], interests[], strengths[],
  difficulties[], knowledge[{topic, level, confidence}], learningModes[]
  (ler/ouvir/assistir/praticar/conversar ou texto livre), pace,
  dailyMinutes, sessionMinutes, preferredTimes[], accessibilityNeeds[],
  language, contextNotes, memoryControl{useProfileInAxia,
  useMemoryInAxia, enabled (alias de leitura)}, updatedAt`.
  `useMemoryInAxia` e o `enabled` de `/api/memory` são a **mesma chave**:
  ligar/desligar por um lado vale no outro. Perfil (objetivos, jeito,
  dificuldades, conhecimentos) só entra no prompt da AXIA com
  `useProfileInAxia:true` (padrão, desligável); itens de memória só com a
  memória ligada. Sem autorização, nada disso vai pro provedor.
- `diagnostic`: `status (nao-iniciado|em-andamento|concluido), goal, topic,
  currentLevel, targetLevel, learningModes[], timeAvailable,
  dailyMinutes, strengths[], difficulties[], priorKnowledge[], blockers[],
  answers[{id, question, answer, topic, score, confidence, createdAt,
  updatedAt}], summary, summarySource (cliente|servidor-local),
  recommendations[], recommendationsSource, confidence, completedAt,
  updatedAt`.
- `learningMap.nodes[]`: `id, title, type, topic, subjectId, formationId,
  courseId, parentId, status (nao-iniciado|em-progresso|dominado|revisar|
  bloqueado), mastery, confidence, x, y, source, notes, createdAt,
  updatedAt`. `edges[]`: `id, from, to, label, type, source, createdAt,
  updatedAt`.
- `radarSignals[]`: `id, topic, subjectId, formationId, courseId, source,
  severity (1–5), score (0–100), status (ativo|observando|resolvido),
  evidence, recommendation, createdAt, lastSeenAt, updatedAt`.
- Limites por conta: 500 nós, 1000 arestas, 500 sinais, 200 respostas;
  textos cortados nos tamanhos do contrato; tipo errado é `400` com
  explicação; escrita com rate limit de 300/10 min; corpo até 2 MB.

Endpoints:

- `GET /api/expansion` → `{ok, expansion, derived, memory{enabled,
  itemCount}, serverTime}`. `derived` é calculado na leitura, **não
  gravado** (não duplicar): `derived.learningMap` traz nós/arestas de Meus
  Estudos (disciplinas e tópicos de domínio, ids `studies:subject:<id>` /
  `studies:mastery:<id>`), cursos em andamento (`curso:<id>`, dominado só
  com certificado do servidor) e cursos criados; `derived.radar` junta os
  sinais gravados ativos + domínio não compreendido/pra revisar + radar por
  disciplina do dashboard existente (média, prazos, revisões), ordenado
  por gravidade; `derived.combinedLearningMap` = gravado + derivado;
  `derived.profileSignals{strengths, difficulties, diagnosticStatus}`.
- `PUT /api/expansion` `{expansion:{...parcial}}` (ou o objeto direto) →
  mesmo payload do GET. Merge de sincronização: campo ausente nunca apaga;
  `profile`/`diagnostic` com `updatedAt` mais antigo perde nos campos,
  mas respostas/itens novos entram; coleções mesclam por `id`/`updatedAt`;
  `deleted:[{collection, id, deletedAt}]` (collection em
  `learningMapNodes|learningMapEdges|radarSignals|diagnosticAnswers`) ou
  item com `deleted:true` apaga sem ressuscitar em sync velho — item mais
  novo que o tombstone ressuscita de propósito.
- `GET /api/expansion/diagnostic/questions?goal=&topic=` → `{ok,
  questions[{id, question, field}], note}` — perguntas universais pra
  qualquer assunto.
- `POST /api/expansion/diagnostic` `{diagnostic:{...}}` → mesmo payload do
  GET. Além de mesclar, o servidor deriva de forma determinística (sem
  fingir IA): `summary`/`recommendations` quando o cliente não mandou
  (`summarySource:"servidor-local"`), alimenta o perfil (objetivo,
  interesses, forças, dificuldades, jeito, tempo, conhecimentos), cria
  nós do mapa (objetivo/dificuldades/base, ids estáveis por assunto) e
  sinais de radar das dificuldades. Repetir com o mesmo assunto atualiza,
  não duplica.
- Sincronização geral: `GET|PUT /api/state` e `GET|PUT /api/sync` também
  carregam `expansion` + `derived` (PUT aceita `expansion` com o mesmo
  merge), pro site e o Android usarem a mesma conta. O plano de
  aprendizagem (`POST /api/learning/plan`) usa jeito/tempo do perfil
  quando o pedido não informa, e o prompt da AXIA (chat/stream/visão/
  plano/estudos) recebe o perfil autorizado — em curso continua guiando
  sem resposta na lata; no cotidiano, direto.


### Expansão Parte 2 — modos de aula, Aprender Fazendo e trilhas inteligentes

Autenticação igual ao resto (cookie ou `Authorization: Bearer <token do
aparelho>`), tudo por conta; item de outra conta é 404. Schema v5 acrescenta
`parte2` por conta, migração aditiva sem tocar em contas/dados. Sem
pagamento; certificado segue só demonstrando no fluxo existente (verificar
um projeto registra compreensão demonstrada, **não** emite certificado).
Assunto/objetivo é texto livre (exemplos nunca são lista fechada). Com
`AXIA_API_KEY` + `AXIA_MODEL`, a geração usa a IA existente com JSON validado
(`provider:"axia"`); sem IA, gerador estrutural local
(`provider:"fallback-local"` + `limitation` dizendo o que falta) — nunca
finge IA nem conteúdo que não tem. Regra AXIA: em aula/projeto/trilha ela
guia com perguntas/dicas, sem resposta na lata; conversa cotidiana segue
direta (`context.mode` aceita `curso|projeto|trilha|pratica` como guiado).

Modelo gravado `parte2`: `{lessons[], projects[], trails[], deleted[]
(tombstones), updatedAt, modes[12], limits}`. Limites por conta: 200 aulas,
100 projetos (60 etapas, 300 registros), 100 trilhas (120 nós); escrita com
rate limit, geração/feedback no limite da AXIA, corpo até 4 MB no merge
(anexo de projeto até 16 MB, como material).

**Modos de aula** — a mesma aula em 12 modos: `leitura-completa`,
`leitura-rapida`, `imagens-diagrama`, `visual-interativo`, `narracao`
(roteiro `script[{text,pauseMs}]` pra TTS do aparelho; o servidor não gera
arquivo de áudio), `conversa`, `demonstracao-pratica`, `exercicios`,
`projeto-orientado`, `mapa-mental`, `flashcards`, `simulacao`. Conteúdo de
cada modo: `{title, intro, objectives[], concepts[], estimatedMinutes,
sections[{heading,paragraphs[],bullets[],checkQuestion}], items[],
steps[{id,title,instruction,observe,check,caution,minutes}],
cards[{id,title,detail,x,y,imagePrompt,altText}], nodes[{id,label,detail,
children[]}], edges[{from,to,label}], flashcards[{id,front,back,topic}],
script[], questions[{id,prompt,hint}], simulation{scenario,
variables[{id,name,description,options[{label,effect}]}],
decisions[{id,prompt,choices[{label,consequence,reflection}]}],
reflectionQuestions[]}, svg}` (`svg` só gerado no servidor, em
diagrama/mapa; imagem nova não é gerada aqui — `imagePrompt`/`altText`
ficam prontos pra UI). Exercícios públicos:
`exercises[{id,type(multipla-escolha|completar|aberta),prompt,options[],
hint,topic,points}]` — **gabarito (`answerIndex`/`acceptedAnswers`) fica só
no servidor** e nunca sai no payload; a correção devolve acerto/erro + dica,
sem entregar a resposta.

- `POST /api/parte2/lessons` `{source:{kind(curso-pronto|curso-criado|
  material-estudos|guia|projeto|trilha-no|livre), refId, title, topic, goal,
  lessonTitle, level}, contentText?, mode? | modes?[], regenerate?}` →
  `{ok, lesson, generated{<modo>:{...content, exercises, provider,
  limitation, cached}}, modes}`. Sem `mode`, usa o jeito do perfil da Parte
  1 (ler/ouvir/assistir/praticar/conversar). Mesma fonte+assunto reaproveita
  a aula (id estável) e os modos já gerados; conteúdo novo invalida os
  modos. Material de Meus Estudos sem texto legível é recusado com
  explicação (não finge que leu o arquivo).
- `GET /api/parte2/lessons`, `GET|DELETE /api/parte2/lessons/:id` (aula
  pública com `availableModes[{id,label,desc,generated}]`, `progress` e
  `bubbleContext`).
- `POST /api/parte2/lessons/:id/modes/:mode` `{regenerate?, context?}` gera
  ou recupera o modo e marca como atual **mantendo contexto e progresso**
  dos outros modos; `GET` no mesmo caminho só recupera (404 se não gerado).
- `PUT /api/parte2/lessons/:id/progress` `{mode, percent, status, position,
  context{position,note,stepId}}` ou `{currentMode, modes{<modo>:{...}}}`.
  `progress{currentMode, context, modes{<modo>:{status,percent,position,
  attempts,bestScore,lastScore,completedAt,updatedAt}}, overallPercent,
  status}` — nota/tentativas são do servidor, sync não forja.
- `POST /api/parte2/lessons/:id/exercises/grade` `{mode?, answers:{<id>:
  resposta} | [{id,answer}]}` → `{ok, score, passScore:70, passed,
  results[{id,correct,points,maxPoints,topic,feedback}], progress,
  feedback}`. Nota baixa vira sinal no radar da Parte 1; ≥70 resolve.
- `GET /api/parte2/lessons/:id/bubble-context` → contexto pra bolha usar em
  `POST /api/axia/chat`/`vision`.

**Aprender Fazendo** — projeto real de qualquer área:
`project{id,title,goal,area,level,deadline,constraints,
materialsAvailable[],status(planejando|fazendo|pausado|concluido|arquivado),
provider,limitation,steps[{id,title,description,status(pendente|fazendo|
feito|bloqueado|pulado),concepts[],materials[],check,notes,order,
completedAt,updatedAt}],entries[{id,kind(execucao|resultado|erro|melhoria|
conceito|nota|feedback-axia|verificacao|evolucao),text,stepId,minutes,
provider,createdAt}],attachments[{id,materialId,title,url,stepId,note,
fileUrl}],concepts[],progressPercent,verification{status,score,attempts,
lastAt,questions[{id,prompt,hint}]},evolution[],bubbleContext}`.

- `POST /api/parte2/projects` `{goal, title?, area?, level?, deadline?,
  constraints?, materialsAvailable?[], generatePlan?}` → 201 com etapas
  geradas (IA ou estrutural local marcado). `GET` lista/`GET|PUT|PATCH|
  DELETE /api/parte2/projects/:id`.
- `POST /api/parte2/projects/:id/steps`, `PUT|PATCH|DELETE .../steps/:stepId`
  (concluir etapa registra evolução e atualiza `progressPercent`).
- `POST /api/parte2/projects/:id/entries` `{kind, text, stepId?, minutes?}`
  registra execução/resultado/erro/melhoria/conceito; `DELETE
  .../entries/:entryId`. Feedback/verificação não são forjáveis pelo cliente.
- `POST /api/parte2/projects/:id/attachments` `{file{name,mime,dataUrl} |
  materialId | url | text, title?, stepId?, note?}` → anexo é **material de
  Meus Estudos** (mesmo upload, tipos, 10 MB/arquivo e cota da conta;
  arquivo em `GET /api/studies/materials/:id/file`) e registra resultado
  intermediário na evolução.
- `POST /api/parte2/projects/:id/feedback` `{question?, stepId?}` → feedback
  da AXIA guiando com perguntas a partir dos registros (sem fazer o projeto
  pela pessoa), gravado como registro `feedback-axia` com provider marcado.
- `POST /api/parte2/projects/:id/verify/start` → perguntas de compreensão
  (critérios só no servidor); `POST .../verify` `{answers:[{id,answer}]}` →
  `{score, passScore:70, passed, results, verification, project}`.
- `GET /api/parte2/projects/:id/bubble-context` → prática universal/bolha
  acompanhando a etapa atual (`mode:"projeto"`).

**Trilhas inteligentes** — objetivo amplo vira trilha adaptável:
`trail{id,title,goal,level,timeAvailable,interests[],status,provider,
limitation,nodes[{id,title,type(curso|conhecimento|atividade|projeto|
pratica|revisao|avaliacao),topic,description,status(nao-iniciado|
em-progresso|concluido|revisar|bloqueado|pulado),percent,order,dependsOn[],
alternativeGroup,ref{courseId,lessonId,projectId,materialId},
estimatedMinutes,source,updatedAt}],adaptations[{at,reason,changes[]}],
progressPercent,nextNodeId,bubbleContext}`. Nós com o mesmo
`alternativeGroup` são caminhos alternativos (escolher um).

- `POST /api/parte2/trails` `{goal, title?, level?, timeAvailable?,
  interests?[], generate?, nodes?}` → 201; geração usa perfil/radar da
  Parte 1 (jeito, dificuldades, reforços) com IA ou estrutural local.
  `GET` lista/`GET|DELETE /api/parte2/trails/:id`.
- `PUT|PATCH /api/parte2/trails/:id` edita campos; com `nodes:[...]` a lista
  enviada é a trilha (**reorganizar/personalizar** na ordem enviada).
- `POST /api/parte2/trails/:id/nodes`, `PUT|PATCH|DELETE .../nodes/:nodeId`
  (progresso por nó atualiza `progressPercent`/`nextNodeId`).
- `POST /api/parte2/trails/:id/adapt` `{reason?}` → adaptação determinística
  por evolução + perfil/radar (insere reforço das dificuldades, divide nó
  travado, cria revisão espaçada do concluído, garante caminhos
  alternativos), com `adaptation{at,reason,changes[]}` registrado — sem
  fingir IA.

**Sincronização**: `GET|PUT /api/parte2` (merge), e `GET|PUT /api/state` e
`GET|PUT /api/sync` também carregam `parte2` (PUT aceita `parte2` com o
mesmo merge) pro site e o Android na mesma conta. Merge por
`id`/`updatedAt` + `deleted:[{collection(lessons|projects|trails),id,
deletedAt}]` (ou item `deleted:true`): sync velho não ressuscita apagado nem
apaga o que não conhece; etapas/registros/anexos de projeto e nós de trilha
mesclam por união de id (exclusões internas via `deletedStepIds`/
`deletedEntryIds`/`deletedNodeIds`). Campos do servidor — modos gerados,
gabaritos, nota/tentativas, feedback da AXIA e verificação — são preservados
no merge e não forjáveis via sync (modo novo vindo de sync entra como
`provider:"sincronizado"`, nunca como IA).

Limites honestos da Parte 2: narração é roteiro pra TTS (sem arquivo de
áudio do servidor); diagrama/mapa são SVG estrutural (sem geração de imagem
nova); simulação é cenário de decisões, não simulador físico; sem IA, o
conteúdo é estrutura guiada a partir do assunto/texto (não aula completa
inventada) e a correção aberta/verificação usa critérios de termos +
desenvolvimento mínimo, não julgamento semântico de IA.


## Persistência

Hoje: arquivo JSON (`data/axjlearn-db.json`, schema v5) com **escrita atômica**
(arquivo temporário + rename), **backup** `axjlearn-db.json.bak` a cada
salvamento (recuperação automática se o principal estiver ilegível) e
**migração de schema versionada** (v1 → v2 → v3 → v4 → v5 só acrescenta campos e
preserva contas e campos desconhecidos; v3 acrescentou Meus Estudos, a v4 a
expansão Parte 1 e a v5 a Parte 2).
Arquivos de materiais ficam em `data/uploads/<conta>/` com os limites acima;
no plano free eles têm a mesma fragilidade do banco em arquivo (podem sumir
num reinício/deploy — o endpoint avisa 410 e metadados/texto extraído
continuam). No plano free do Render o arquivo ainda pode
sumir num reinício/deploy — serve para testar e mostrar, sem prometer o que
não existe.

Persistência definitiva **implementada e opcional** (`src/persistence.js`,
driver `pg` como dependência opcional): criar um **PostgreSQL** (Render ou
externo) e cadastrar `DATABASE_URL` no Environment. Na primeira subida, o
JSON atual é migrado automaticamente para a tabela `axjlearn_state`
(JSONB versionado, revisão e checksum) com backup inicial em
`axjlearn_backups` (últimos 20, mais um automático por dia). Depois disso o
PostgreSQL é a fonte da verdade, o JSON local continua sendo escrito como
espelho/backup de emergência a cada salvamento, e o `/api/health` mostra o
modo real em `persistence` (tipo, revisão, último salvamento/backup, erro
sem vazar a URL). Se o Postgres não responder ou a linha estiver inválida,
nada é sobrescrito: o site segue no JSON local e o health avisa. Sem
`DATABASE_URL`, o plano free funciona exatamente como antes. Exportação da
própria conta (backup pessoal, sem hashes/segredos): `GET /api/account/export`
logada. Arquivos enviados (uploads) continuam no disco — para eles, o passo
seguinte é armazenamento de objetos ou disco persistente. Nada de pagamento
em nenhuma etapa do AXJLearn; um Postgres pago é decisão de infraestrutura
da dona, nunca cobrança do aluno.

## Etapa 1 — base educacional (banco de conteúdo, cursos reais, curadoria)

Site primeiro, por incrementos publicáveis; Android só no final, com a API
compatível. Cursos oficiais são conteúdo autoral preparado, revisado e
guardado no servidor (`src/content/`), independentes de IA generativa:
estudar, praticar, corrigir, avaliar e progredir funciona sem a AXIA, que
complementa como professora contextual sem dar resposta na lata.

Formatos honestos, extensão ditada pelo assunto (nunca molde fixo):
**minicurso** (recorte curto), **curso completo** (formação substancial,
4+ módulos/12+ aulas/teoria aprofundada/avaliação 6+), **curso aprofundado**
(24+ aulas) e **trilha de formação**. O validador editorial
(`validateCourse`) barra aula genérica/duplicada/rasa e curso completo
abaixo do nível — nesse caso o curso fica rascunho, não publicado fingido.
Cursos completos de áreas diferentes liberados para validação da qualidade
antes de expandir o catálogo: Programação do Zero, Fotografia com o
Celular, Streaming e Lives sem Travar e Inteligência Artificial no Dia a
Dia. Os demais publicados são minicursos rotulados como minicurso.

API (autenticada, sessão ou Bearer do aplicativo):
`GET /api/content/catalog`, `GET /api/content/courses/:id`,
`GET .../lessons/:lessonId` (sem gabarito),
`POST .../lessons/:lessonId/exercises/grade` (correção + resolução comentada),
`POST .../enroll`, `PUT .../modality`, `PUT .../progress`
(marcar feita ≠ domínio; percentual conta aprendizagem demonstrada),
`POST .../lessons/:lessonId/submissions`,
`GET|POST .../final-assessment` (certificado só com domínio ≥ 70),
`GET /api/content/sources` e `POST /api/content/curation/search`.
Schema v6 acrescenta `content` por conta (matrícula/modalidade/progresso/
envios); sync só aceita campos do aluno — domínio e certificado são do
servidor. A tela **Fontes e curadoria** mostra autoria, origem, licença,
versão e revisão de cada curso, os passos da curadoria e as restrições de
cada fonte (Wikimedia/Wikilivros/Wikiversidade/Commons por API oficial,
OpenAlex/Crossref metadados, OpenStax/SciELO conferência por item,
MIT OCW referência/link, Google Books descoberta, Google Acadêmico só link
de busca sem coleta). Candidato de curadoria nunca vira aula sem revisão.

### Complementos mapeados (sem interromper a Etapa 1)

- **21 — Central de Arquivos e Materiais Pessoais:** entra na biblioteca
  pessoal (Etapa 5) + aprendizagem aplicada (Etapa 4) + offline (Etapa 6).
  Reusa upload/limites de Meus Estudos; compactados explorados com segurança
  sem executar arquivo; AXIA só com autorização; armazenamento do usuário
  priorizado. Não implementado nesta parte para não atrasar a validação.
- **22 — Central de Integrações/Conexões:** levantamento técnico antes de
  implementar, separando gratuitas completas, config de API, aprovação
  externa, custos, só import/export/link e inviáveis. Prioridade Drive,
  Docs, Agenda e pesquisa educacional, com OAuth oficial e escopo mínimo.
  Botão/redirecionamento nunca conta como integração. Etapas 4–6.
- **23 — Publicação contínua:** incrementos funcionais testados reportados
  um a um para publicar no GitHub/Render, sem segurar tudo até o fim da etapa.

## Catálogo por etapas, anti-meta e fontes prioritárias

Produção do catálogo permanente por etapas, concluindo/revisando/testando
cada uma antes da próxima: 1 Fundamentos (alfabetização, leitura/escrita,
português básico, matemática básica, interpretação, raciocínio lógico),
2 Educação básica, 3 Intermediária/avançada e ENEM/vestibular, 4 Idiomas,
5 Vida prática, 6 Profissional, 7 Especializados. Curso já publicado de
etapa posterior não finge etapa anterior concluída; catálogo é ordenado e
filtrável por etapa/nível. Qualidade antes de quantidade.

**Anti-meta (correção da Juciléia):** instrução interna de
desenvolvimento/planejamento nunca vira conteúdo educacional. Aula ensina
o assunto, com conceito, exemplo prático do tema, prática específica,
exercícios e referências — nunca estrutura/roteiro/promessa do que será
ensinado, nem texto sobre Muse/plataforma/etapas internas. Validação em
`src/content/anti-meta.js` + `builder.js` (catálogo) e rejeição na geração
da AXIA (plano, aula/projeto/trilha da Parte 2 e artefatos de Meus
Estudos): material gerado curto, sem exemplo ou com meta é recusado e cai
para alternativa honesta marcada como limitada.

Fontes prioritárias registradas por aula com origem, link, licença e data
de conferência: BNCC, MEC, Portal do Professor, eduCAPES, Domínio
Público, Khan Academy, OBMEP/Portal da Matemática, INEP; acadêmicas
SciELO, BDTD, OpenStax, universidades e artigos/livros autorizados;
complementares IBGE Educa, governo, bibliotecas digitais e REA. Google
Acadêmico/Books só descoberta respeitando limites. Curadoria em 11 passos:
assunto/público → objetivos/progressão → pesquisa → verificação → seleção
→ organização → produção didática → exemplos/atividades → revisão →
armazenamento com referências → atualização. A tela de fontes mostra
disponibilidade, confiabilidade, licença e integração real de cada fonte,
sem simular integração.

**Etapa 2 concluída/revisada:** Ciências da Escola, História do Brasil,
História Geral, Geografia: o Lugar Onde Vivemos, Artes: Criar, Ver e
Sentir, Desenho do Zero, Redação Escolar e ENEM, Escrever Bem e
Fundamentos Aprofundados: Português e Matemática — conteúdo real
progressivo para crianças, adolescentes e adultos, referências BNCC e
prioritárias por curso/aula, modalidades, exercícios corrigidos no
servidor, prática e avaliação sem IA. História Geral e Redação foram
revisadas e liberadas do lote retido por serem da Etapa 2; os 14 cursos
restantes de etapas posteriores (`cursos-lote4-*.js`) seguem **retidos**,
fora do catálogo publicado, até a etapa de cada um chegar.

## “Mãe, como faz?” e proteção

Seção independente do catálogo, acolhimento sem julgamento para crianças,
adolescentes e adultos: higiene/cuidados, puberdade/corpo,
alimentação/culinária, organização/casa, documentos/serviços, primeiro
emprego, dinheiro/responsabilidades, relacionamentos/convivência,
emoções/dificuldades e direitos/proteção/segurança. Dúvida se resolve sem
curso inteiro, com passo a passo prático.

Painel de ajuda na tela Vida real: 190 (perigo agora), Ligue 180 e
WhatsApp oficial (61) 99610-0180, Disque 100 e WhatsApp oficial
(61) 99611-0100, saída rápida discreta (troca a página; não apaga
histórico), contatos de confiança guardados só no aparelho, localização
somente com autorização e sem envio automático, orientação para ativar o
SOS nativo do Android. Sem promessa de sigilo absoluto, atendimento humano
próprio ou acionamento automático; não substitui profissionais/emergência.
SOS avançado só em etapa específica com pesquisa de
segurança/privacidade/validação.

## Sessão persistente (não deslogar ao fechar)

Login vale **180 dias** com renovação deslizante: token assinado em cookie `axj_session` (HttpOnly, SameSite=Lax, Secure em produção, Max-Age + Expires). Sobrevive a fechar/reabrir, reinício e deploy mesmo se a tabela de sessões do JSON sumir, desde que a conta exista e o `SESSION_SECRET` do painel Render seja **estável** (não trocar/regenerar, senão todo mundo desloga). Logout manual revoga o token. Sessão antiga é convertida automaticamente. Bearer do Android não muda.

## Etapa 5 · Vida prática

15 cursos publicados: finanças pessoais e dinheiro sob controle, informática básica e celular sem medo, cidadania e direitos, documentos e serviços, comunicação, organização pessoal, saúde e bem-estar, primeiros cuidados, psicologia do dia a dia, cozinha básica, gastronomia em casa, maquiagem e violão. Saúde sem diagnóstico/dose, finanças sem recomendação personalizada e direitos como orientação geral com canais oficiais.

## Etapa 6 · Formação profissional

18 cursos publicados na etapa: administração de pequeno negócio,
empreendedorismo do zero, marketing digital e conteúdo, dinheiro do
negócio, planilhas, programação do zero e primeiro site, criar aplicativos
sem programar, prompts, design visual e design no Canva, atendimento ao
cliente, vendas sem pressão, sobrancelhas, confeitaria pra vender, cílios e
lash lifting e costura do zero. Conteúdo real com modalidades, exercícios
corrigidos no servidor, prática, avaliação e explicações ilustradas sem IA;
fontes e licenças por curso/aula. Segurança: higiene/biossegurança e
alergia em confeitaria e cílios, finanças e empreendedorismo sem promessa
de lucro, direitos do consumidor e venda sem manipulação, privacidade e
verificação no uso de IA, direitos de imagem/marca no design e
acessibilidade/segurança básica na web.

## Etapa 7 · Conhecimentos especializados

14 cursos publicados na etapa, 206 aulas; banco total com **77 cursos e
1.088 aulas**, etapas 1–7 todas com cursos reais publicados. Entraram
Engenharia na Prática (estruturas, materiais e projetos seguros, sem
habilitar projetar/executar obra — norma e profissional habilitado quando
obrigatório), Ciências Exatas Avançadas (cálculo, estatística e
modelagem), Ciências Humanas Avançadas, Tecnologia Avançada (dados,
segurança e sistemas), Inteligência Artificial Avançada, Pesquisa
Científica e Leitura Acadêmica, Sustentabilidade, Clima e Território e
`games-mobile` revisado como minicurso honesto (Mobile Legends: decisão,
time e jogo saudável, sem promessa de elo, com respeito/anti-toxicidade,
tempo de tela, sono, postura e segurança de conta), somados aos já
publicados de IA no dia a dia, edição de vídeo, redes sociais, fotografia,
streaming/lives e criação de jogos 2D. Conteúdo real progressivo, fontes
acadêmicas e oficiais com licença por curso/aula, modalidades, exercícios
corrigidos no servidor, prática, avaliação e explicações ilustradas sem IA.

## Experiência inicial, memória educacional e Caixa de Curiosidades

Depois do catálogo 1–7, a entrada logada pergunta **“O que te trouxe até
aqui?”** com escolha múltipla, pular e alterar depois. As respostas
personalizam página inicial, recomendações fundamentadas, atalhos e plano,
junto do diagnóstico/perfil/mapa/radar existentes, sem duplicar sistemas.
A página inicial também pode ser personalizada manualmente (ordem e
visibilidade das seções e atalhos).

A **memória educacional** é individual, autorizada e separada da memória
pessoal e do histórico de conversas: conhecimentos, dificuldades, reforço,
erros recorrentes, estratégias, interesses, objetivos, projetos, prática e
revisão, com ver/corrigir/desativar/excluir. Ela só entra no contexto da
AXIA quando a pessoa liga a memória educacional e o uso na AXIA.

A **Caixa de Curiosidades** guarda texto, link, imagem, print, documento,
áudio e trecho de conversa, com categoria, etiquetas, favoritos e busca.
Cada curiosidade pode virar resposta, aula, minicurso, curso, pesquisa,
prática, projeto ou trilha; relações entre curiosidades são apenas
sugeridas e a pessoa aceita ou recusa. Sincroniza em `/api/experience`,
`/api/state` e `/api/sync` (schema v7 aditivo), com cópia local honesta
offline e explicações ilustradas contextuais.

**Próximo planejamento** (sem fingir pronto): Central de Arquivos (21),
Central de Integrações com levantamento técnico (22), offline/biblioteca
local e motor local, certificados verificáveis, portfólio, conquistas,
comunidade e Estúdio de Cursos, na ordem combinada. Android só uma vez no
final, compatibilidade preservada.

## Central de Arquivos (21) e Conexões (22)

**Central de Arquivos** (`src/files.js`, `public/arquivos.js`, schema v8
aditivo): arquivos pessoais com ou sem curso — pastas/subpastas,
upload/download, seleção múltipla, busca, renomear/mover, categorias,
favoritos, etiquetas, histórico de versões, lixeira/recuperar/apagar de
vez, prévia (imagem/PDF/texto/áudio/vídeo), espaço usado e offline neste
aparelho (IndexedDB, sem sincronizar sozinho). Formatos: ZIP/RAR/7Z, PDF,
documentos, planilhas, apresentações, imagens, áudio, vídeo, EPUB/MOBI,
código e projetos. ZIP (e Office/EPUB) é explorado com segurança —
listagem e prévia de texto com limites anti zip-bomb e anti traversal,
**sem executar nada**; RAR/7Z ficam guardados pra baixar, com limitação
declarada (sem biblioteca no servidor). Escolha de armazenamento:
plataforma (limites honestos do Render free: `FILES_MAX_FILE_MB` padrão
10 MB/arquivo, `FILES_USER_QUOTA_MB` padrão 60 MB/conta, disco efêmero
pode sumir em reinício/deploy), só neste aparelho, ou link externo
(Drive/Dropbox da própria pessoa — armazenamento do usuário primeiro).
Privado por padrão: outro usuário recebe 404. Com autorização expressa,
a AXIA analisa estrutura/texto extraível e gera material de estudo
(Meus Estudos) ou curso personalizado; sem chave/modelo, a análise é
estrutural local marcada como fallback, sem fingir IA.

**Conexões** (`src/integrations.js`, `public/conexoes.js`): levantamento
técnico dos 21 serviços pedidos (Drive, OneDrive, Dropbox, GitHub,
NotebookLM/Gemini Notebook, Scholar, Books, Wikipédia, OpenAlex, SciELO,
YouTube, Docs, Sheets, Slides, Canva, Notion, Colab, Agenda, Tasks,
Classroom, Moodle) separando completa gratuita, configuração de API,
aprovação externa, custo, só importação/exportação/link e inviável —
botão/redirecionamento nunca é apresentado como integração. Reais agora:
pesquisa server-side em Wikipédia/OpenAlex/Google Books (Scholar/SciELO/
YouTube como link de busca rotulado), importação de repositório público
do GitHub e Google Drive/Docs/Sheets/Slides/Agenda/Tasks por OAuth
oficial no navegador com permissão mínima (`drive.file`,
`calendar.events`, `tasks`): o token fica só na memória da aba, o
servidor guarda só metadado da conexão, desconectar revoga no Google.
Pré-requisito honesto: ativar as APIs correspondentes no projeto do
Google Cloud; se não estiverem ativas, a tela diz exatamente isso.
NotebookLM (API em preview, contas pessoais), OneDrive, Dropbox, Canva,
Notion, Classroom e Moodle ficam planejados com requisitos listados;
Colab e Scholar são link/importação. A AXIA só usa recurso conectado e
autorizado.

**Registros de aprendizagem** (`src/records.js`, `src/qrcode.js`,
`public/registros.js`, `public/offline.js`, `public/sw.js`, schema v9
aditivo, asset `20261223-22`): certificados verificáveis com código
`AXJ-XXXX-XXXX-XXXX`, QR real gerado no servidor (sem dependência),
página pública `/verificar/<código>`, API pública
`/api/certificates/verify/<código>` e PDF do certificado — tudo só com
domínio demonstrado ≥ 70 corrigido no servidor; registro sem domínio não
ganha código nem QR. Portfólio automático (certificados, projetos,
práticas e exercícios demonstrados) privado por padrão, visibilidade item
a item, itens externos, exportação PDF/HTML/JSON e link público opcional
`/portfolio/<token>` (token guardado só como hash; gerar outro invalida o
anterior). Galeria de conquistas sem ranking e relatório de evolução por
evidência demonstrada. Biblioteca offline: service worker com a casca do
app (API pessoal nunca em cache), manifest instalável, download de curso
completo pro IndexedDB (gabarito só como hash), fila de ações offline com
`clientId` idempotente e sincronização posterior em
`POST /api/offline/sync-queue` corrigindo exercícios no servidor —
certificado nunca sai offline. Modo leve automático pra aparelho fraco
(memória/núcleos/economia de dados) sem tirar conteúdo. Gerenciador de
motores da AXIA: preferência automático/online/convencional/local,
personalidade compartilhada, memória local neste aparelho com
sincronização opcional e modelo local preferido — o motor local continua
sendo parte própria da atualização final do Android (download opcional
separado do APK, teste no aparelho); no site ele aparece como ainda não
instalado, sem simular IA offline.


## Expansão social, criação e AXJ Visual (schema v10)

Comunidade multiusuário real com grupos públicos/só-membros, posts,
comentários, denúncia, bloqueio e moderação; Estúdio de Criação de Cursos
gratuito com revisão editorial automática transparente, licença e
referências obrigatórias e anti-meta; turmas de professor/aluno; laboratório
por área com evidência pessoal; objetivos reais; diagnóstico de conhecimento
prévio com aproveitamento sem certificado automático; conversa virando
aprendizagem com sugestão discreta desligável. Sem ranking e sem pagamento.

AXJ Visual: Axi em SVG modular reutilizável (não imagem estática), biblioteca
de expressões/poses/objetos/educacionais/cenários, compositor JSON validado
sem código arbitrário e player “Ver exemplo ilustrado” contextual em cursos,
chat/bolha, Mãe como faz, estudos, exercícios e laboratório.

## Auditoria final (asset `20261223-24`, schema v10)

- **Conteúdo**: varredura das 1.088 aulas (etapas 1–7) sem meta de processo;
  opções de quiz/avaliação final agora embaralhadas de forma determinística
  (a certa não fica sempre na 2ª posição) e carga horária limitada a 1,5× o
  tempo das aulas. Referências por aula ainda são em parte herdadas do curso
  (homepages de apoio) — melhoria editorial contínua, sem fingir fonte
  específica onde não há.
- **Persistência**: PostgreSQL opcional implementado (`src/persistence.js`),
  migração automática do JSON, backups no banco, exportação da conta.
- **Segurança/privacidade**: logout apaga dados locais do aparelho; service
  worker só cacheia casca estática versionada (nunca API/certificado/
  portfólio); rate limit pelo IP real atrás do proxy + limite por e-mail;
  vínculo Google invalida senha de cadastro não verificado; aparelho
  pareado expira em 180 dias e pode ser revogado (`DELETE /api/devices/:id`);
  origem/JSON conferidos em mutações; teto diário de uso da AXIA
  (`AXIA_DAILY_LIMIT`); política de privacidade atualizada.
- **AXJ Visual/Gemini**: animação sem sumir do palco, objeto nas mãos na
  frente, `aria-controls` válido, seleção sem falso positivo de substring,
  contraste das sílabas; preset Gemini com health honesto e testes próprios.

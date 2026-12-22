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
| `AXIA_API_KEY` | Chave do provedor de IA da AXIA | Colar direto no painel do Render, **nunca no chat nem no código** |
| `AXIA_MODEL` | Nome do modelo de IA escolhido | Ex.: o modelo que ela contratar/ativar no provedor |
| `AXIA_BASE_URL` | Endereço do provedor (opcional) | Só se não for o padrão compatível com OpenAI (`https://api.openai.com/v1`); pode deixar vazio |
| `AXIA_TIMEOUT_MS` | Timeout da chamada ao provedor (opcional) | Padrão `30000` |
| `AXIA_RATE_LIMIT_PER_10MIN` | Limite de chamadas da AXIA por conta/IP em 10 min (opcional) | Padrão `60` |
| `DATABASE_URL` | PostgreSQL futuro (persistência definitiva) | Ainda não ativa a troca do banco sozinha — ver seção Persistência |

Sem `AXIA_API_KEY` + `AXIA_MODEL`, o site abre e funciona inteiro e a AXIA
responde em `fallback-local` honesto, dizendo exatamente qual variável falta
(ver Contrato da API). Nada é fingido.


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
  JS/CSS versionados (`ASSET_VERSION` em `server.js`, hoje `20261222-6`) são imutáveis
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
npm test         # suíte completa: provedor mock (chat/visão/stream/plano), fallback sem chave, sync/conversas/memória, certificado, Google, migração
```

Não precisa instalar nada além do Node 18+: o servidor não tem dependências.

## Estrutura

```
server.js            servidor + API (contas, Google, pareamento, sync, conversas, memória, AXIA multimodal)
public/index.html    página do site
public/styles.css    identidade visual
public/app.js        telas e comportamento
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

## Persistência

Hoje: arquivo JSON (`data/axjlearn-db.json`) com **escrita atômica**
(arquivo temporário + rename), **backup** `axjlearn-db.json.bak` a cada
salvamento (recuperação automática se o principal estiver ilegível) e
**migração de schema versionada** (v1 → v2 só acrescenta campos e preserva
contas e campos desconhecidos). No plano free do Render o arquivo ainda pode
sumir num reinício/deploy — serve para testar e mostrar, sem prometer o que
não existe.

Caminho definitivo, sem quebrar o free: criar um **PostgreSQL** (Render ou
externo), cadastrar `DATABASE_URL` no Environment e migrar as tabelas
`users/sessions/pairing_codes/devices` + `state/conversations/memory` por
conta (JSONB), importando o arquivo atual uma vez. Atenção honesta:
`DATABASE_URL` cadastrada sozinha **ainda não troca o banco** — o
`/api/health` avisa isso em `persistence.note` até a migração ser ativada no
código. Nada de pagamento em nenhuma etapa.

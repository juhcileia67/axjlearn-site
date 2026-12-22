# AXJLearn Cursos Livres — site standalone

Site do AXJLearn para publicar **fora da Muse, no Render, na outra conta da Juciléia**.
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
  e limite de tentativas nos pontos sensíveis.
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

> Este pacote **não** foi publicado em nenhuma conta. A conta Render atual da Juciléia
> não foi usada nem tocada.

## Variáveis para cadastrar no Render (Environment)

| Variável | Para quê | Valor |
|---|---|---|
| `NODE_ENV` | Modo produção (cookie seguro) | `production` (já vem no render.yaml) |
| `SESSION_SECRET` | Protege as sessões de login | O Blueprint gera sozinho; se criar na mão, inventa um texto longo e secreto |
| `AXIA_API_KEY` | Chave do provedor de IA da AXIA | Colar direto no painel do Render, **nunca no chat nem no código** |
| `AXIA_MODEL` | Nome do modelo de IA escolhido | Ex.: o modelo que ela contratar/ativar no provedor |
| `AXIA_BASE_URL` | Endereço do provedor (opcional) | Só se não for o padrão compatível com OpenAI; pode deixar vazio |

Sem `AXIA_API_KEY` + `AXIA_MODEL`, o site abre e funciona inteiro, e a tela da AXIA
mostra com honestidade que ela ainda precisa ser ligada no servidor. Nada é fingido.

## Limites honestos do plano gratuito

- **O serviço “dorme”** depois de um tempo sem visita no plano free: a primeira abertura
  pode demorar uns 30–60 segundos. É normal do Render gratuito.
- **Banco em arquivo**: contas e progresso ficam num arquivo JSON dentro do serviço.
  No plano free, esse arquivo **pode sumir num reinício/deploy novo** — ou seja, contas
  criadas podem se perder. Serve para testar e mostrar.
  - Caminho para ficar definitivo, quando ela quiser: criar um **PostgreSQL** no Render
    (tem plano free com prazo) ou um **disco persistente** (pago) e migrar o banco.
    A estrutura já separa o banco do resto do código para facilitar essa troca.
- **Banda**: o site é leve de propósito (sem bibliotecas pesadas, logo única em cache),
  para não repetir o susto de banda dos outros sites.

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
npm test         # teste rápido: páginas, conta, pareamento, sincronização, AXIA desligada
```

Não precisa instalar nada além do Node 18+: o servidor não tem dependências.

## Estrutura

```
server.js            servidor + API (contas, pareamento, sincronização, AXIA)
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

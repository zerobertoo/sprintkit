# SprintKit

Kit open source para as cerimônias da sprint, começando pelo planning poker. Crie uma sala, compartilhe o link e estime em tempo real. Sem login, sem banco de dados, sem instalação: um link e um nome bastam.

[Read in English](README.md)

![Dois navegadores jogando uma rodada completa: entrar, votar, revelar e ver o resultado](docs/demo.gif)

## Funcionalidades

- Criar uma sala informando o seu nome e o baralho (Fibonacci, Fibonacci modificado, potências de 2, camiseta ou a sua própria sequência, como `3, 6, 9, 12, 18, 24, ?`). Quem cria é o facilitador. O formulário lembra o último nome, baralho e cartas personalizadas.
- Entrar pelo link informando apenas o nome.
- Ver quem está na sala, quem está conectado e quem já votou.
- Votar e trocar o voto enquanto a rodada está aberta. As teclas 1 a 9 e 0 escolhem a carta naquela posição.
- O facilitador pode passar a sala para qualquer pessoa conectada.
- O facilitador pode iniciar um cronômetro da rodada (de 30 s a 5 min). Todos veem a mesma contagem, alinhada ao relógio do servidor, e são avisados aos dez segundos e ao zerar. Ele só avisa o fim: nunca revela as cartas nem trava a votação.
- O facilitador revela as cartas e inicia uma nova rodada.
- Arremessos: no mesmo painel das reações, escolha um avião de papel, uma bolinha de papel, confete ou um tomate e mire na mesa ou no assento de alguém (o tomate só voa na mesa). Todos veem o item entrar pela borda da própria tela, e quem está no assento recebe um aviso para leitor de tela. Os arremessos são anônimos, a menos que quem joga ative "Mostrar meu nome"; o servidor só repassa (nada é guardado nem registrado, e o evento não leva remetente nem origem) e limita por pessoa, por sala e por alvo. O facilitador pode desligá-los para a sala, e o modo calmo mostra um esmaecer em vez do voo.
- Quadros semanais: as pinturas da visão 3D mudam toda semana, com obras CC0 do [Cleveland Museum of Art](https://www.clevelandart.org/open-access). Quem as baixa é o servidor, então os navegadores nunca contatam o museu. Na visão 3D, um botão lista as quatro pinturas da semana, com artista, data e a página no museu.
- Depois de revelar: distribuição dos votos, média, mediana e indicação de consenso. No baralho T-shirt aparece só a distribuição.
- **Grupos e vezes**: divida a sala em grupos (por exemplo Dev e QA) que estimam um depois do outro. O valor de cada grupo é a mediana arredondada para cima até uma carta do baralho, mostrado como proposta. O facilitador confirma um valor final por grupo (qualquer carta menos a do café, palavras incluídas) e o total soma os finais. Uma nova revelação do grupo apaga o final dele. "Novo card" também limpa o link do card, e os cards encerrados ficam num histórico que qualquer pessoa abre (os últimos 50, em memória enquanto a sala existir).
- O facilitador pode trancar a sala para novas pessoas e remover (banir) alguém, por exemplo um bot ou uma pessoa desconhecida.
- **Sala de retrospectiva**: o facilitador define as colunas (parte de um modelo como "o que foi bom / o que pode melhorar", Começar / Parar / Continuar ou 4Ls e depois renomeia, adiciona, reordena e remove) e todos veem os cartões curtos, e os rascunhos, enquanto são digitados. Os cartões são anônimos por padrão e quem escreve pode mostrar ou esconder o nome a qualquer momento: o servidor guarda o autor só para a pessoa editar os próprios cartões e nunca o envia em um cartão anônimo. Na etapa de discussão cada pessoa escolhe um cartão por coluna para falar. Para dar graça, as pessoas colam adesivos anônimos nos cartões e jogam um avião de papel, uma bolinha de papel, um tomate ou confete na tela: os arremessos não têm alvo, nada sobre eles é guardado, são anônimos a menos que quem joga escolha mostrar o nome, e o facilitador pode desligá-los (cada pessoa também pode silenciá-los).
- **Canvas da retro**: além da lista, o quadro pode ser um canvas livre, onde os cartões são posicionados arrastando (ou pelo teclado). Soltar um cartão sobre outro cria um grupo (um tópico) com título opcional, e a exportação em Markdown lista os grupos. Todos podem arrumar por padrão, e o facilitador pode restringir isso a si mesmo pelo menu da sala. As pessoas veem o cartão se mover enquanto alguém o arrasta. Os cursores (só avatar e nome) começam desligados, porque com todos arrumando um cursor ao lado de um cartão em movimento mostra quem o move; o facilitador pode ligá-los para a discussão e cada pessoa pode escondê-los. Quem pode arrumar também redimensiona uma nota pela alça do canto, e todo mundo reage a uma nota pela barra que aparece embaixo dela. Cada pessoa dá zoom (25% a 200%) e se move por conta própria, como no Jira ou no Excalidraw: Ctrl/Cmd e rolagem (ou pinça) dão zoom, arraste o fundo, segure Espaço ou use as setas para se mover, e uma barra permite dar zoom, voltar a 100% ou ajustar o quadro.
- **Itens de ação**: uma tabela abaixo do quadro com o problema, a ação, um responsável e a marca de feito, como na retro do Jira. Qualquer pessoa da sala adiciona, edita, atribui e marca um item; só quem criou ou o facilitador apaga. Os itens vão na exportação em Markdown como uma lista de tarefas.
- **Cronômetro da retro**: o facilitador inicia um cronômetro mostrado como um anel de progresso, pode somar um minuto enquanto ele corre, e todos ouvem um sinal curto ao zerar (cada pessoa pode silenciá-lo).
- **Música da retro**: cole um link do YouTube, YouTube Music ou Spotify. Uma música do YouTube toca na própria página, sincronizada para todos: o facilitador dá play e pausa, cada pessoa mantém o próprio volume (30% por padrão) e quem entra depois acompanha. Tocar carrega o player do YouTube, que pode contatar o YouTube. O Spotify aparece como um cartão que abre em uma nova aba.
- **Rodízio da música**: crie um time (um link de convite que só lê e um link de admin que edita) e sorteie quem escolhe a música. Ninguém repete até todos terem escolhido. Os times persistem em SQLite quando `DATABASE_PATH` está em um volume; as salas ficam em memória.
- Exportar a retrospectiva em Markdown (cartões anônimos sem autor).
- Recarregar a página ou reconectar mantém a sua identidade e o seu voto.
- Copiar o link da sala com um clique. Colado em um chat, ele aparece como um cartão de prévia (defina `PUBLIC_URL`, veja [`docs/DEPLOY.md`](docs/DEPLOY.md)).
- Interface em inglês e português do Brasil, escolhida pelo idioma do navegador e alterável no cabeçalho.
- Temas claro e escuro, uso pelo teclado e respeito a `prefers-reduced-motion`.

Os votos ficam ocultos de verdade: antes de revelar, o servidor nunca envia o valor de um voto a outro cliente, e um teste de integração com dois clientes Socket.IO prova isso.

## Requisitos

- Node.js 26 (veja `.nvmrc`)
- pnpm 12 (`packageManager` no `package.json`)

## Rodando localmente

```sh
pnpm install
pnpm dev
```

O `pnpm dev` sobe o servidor na porta 3000 e o app web em `http://localhost:5173`, que repassa o Socket.IO para o servidor. Abra o endereço do app web em dois navegadores para testar uma rodada completa.

## Scripts

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | Servidor e app web com recarga automática |
| `pnpm lint` | Verificações do Biome |
| `pnpm format` | Formatação do Biome |
| `pnpm typecheck` | TypeScript em todos os pacotes |
| `pnpm test` | Vitest, incluindo o teste de integração com dois clientes |
| `pnpm build` | Build de produção do app web |
| `pnpm test:e2e` | Dois navegadores reais contra o app buildado (rode `pnpm build` antes) |

A demo acima é gravada por um script. Para regerá-la (precisa do `ffmpeg` e dos navegadores do Playwright, `pnpm exec playwright install chromium`):

```sh
pnpm build
node scripts/record-demo.mjs
```

## Rodando com Docker

```sh
docker build -f docker/Dockerfile -t sprintkit .
docker run --rm -p 3000:3000 sprintkit
```

Ou com Compose, que também mantém os times entre reinícios em um volume nomeado:

```sh
docker compose up -d --build
```

Depois abra `http://localhost:3000`. Um único container serve o app web, o Socket.IO e o `GET /health` na mesma porta, definida pela variável de ambiente `PORT`.

> **As salas ficam na memória.** Reiniciar o servidor apaga todas as salas ativas. Salas que ficam vazias por 2 horas são removidas.

Para hospedar por conta própria (Dokploy ou qualquer host Docker), veja [`docs/DEPLOY.md`](docs/DEPLOY.md) (em inglês).

## Como funciona

```text
apps/
  web/                React, Vite, Tailwind, Zustand
  server/
    src/socket/       handlers do Socket.IO
packages/
  room-rules/         regras puras da sala e o RoomStore
  shared/             tipos, eventos e schemas Zod
docker/
```

- O servidor é a fonte da verdade. Cada cliente recebe a sua própria `RoomView` filtrada: sem tokens e sem os valores dos votos antes de revelar.
- `room-rules` não importa Fastify nem Socket.IO. Os handlers apenas validam, chamam a regra, salvam e emitem o novo estado.
- `web` e `server` importam de `shared`, nunca um do outro. `room-rules` depende só de `shared`, então as mesmas regras podem rodar no navegador.
- O estado das salas fica atrás da interface `RoomStore`, então um armazenamento persistente pode substituir o de memória no futuro.

Regras da sala:

- Somente o facilitador revela e inicia uma nova rodada; o servidor valida isso.
- Se o facilitador ficar desconectado por 60 segundos, o participante conectado há mais tempo assume.
- Média e mediana consideram apenas votos numéricos. Consenso significa que todos os votos são iguais, ignorando ☕.
- Nomes repetidos recebem um número no final. Uma sala comporta até 30 participantes conectados (quem se desconecta não ocupa vaga e a recupera com o token), e os nomes têm até 30 caracteres.

## Documentos do projeto

- [`docs/PRD.md`](docs/PRD.md): escopo, stack, regras e fases.
- [`DESIGN.md`](DESIGN.md): o sistema de design.
- [`PRODUCT.md`](PRODUCT.md): contexto de produto para o design.

## Licença

[MIT](LICENSE) © 2026 José Roberto

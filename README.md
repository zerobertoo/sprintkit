# SprintKit

Open source toolkit for sprint ceremonies, starting with planning poker. Create a room, share the link and estimate together in real time. No account, no database, no install: a link and a name are enough.

[Leia em português](README.pt-br.md)

![Two browsers playing a full round: join, vote, reveal and results](docs/demo.gif)

## Features

- Create a room with your name and a deck (Fibonacci, modified Fibonacci, powers of two, T-shirt, or your own sequence such as `3, 6, 9, 12, 18, 24, ?`). The creator is the facilitator. The form remembers your last name, deck and custom cards.
- Join through the link with just a name.
- See who is in the room, who is connected and who has already voted.
- Vote and change your vote while the round is open. Keys 1 to 9 and 0 pick the card at that position.
- The facilitator can hand the room over to anyone who is connected.
- The facilitator can start a round timer (30 s to 5 min). Everyone sees the same countdown, kept in step with the server clock, and is warned at ten seconds and at zero. It only announces the end: it never reveals the cards or locks voting.
- The facilitator reveals the cards and starts a new round.
- Reactions (agree, love, funny, celebrate, look) rise from your seat, and signals ("I want to talk", "I need context", "I need more time") show on it until the round ends. The facilitator can turn reactions off for the room. Rate limits keep them from becoming noise.
- Throws: from the same panel, pick a paper plane, a paper ball, confetti or a tomato and aim it at the table or at someone's seat (a tomato only flies at the table). Everyone sees it leave the thrower's seat; on the 3D table it plays inside the room, with an arm swing and a reaction from whoever is hit. The person at the seat gets a screen-reader line. Throws are not anonymous: everyone sees who threw. The server only relays them (nothing is stored or logged) and caps them per person, per room and per target. The facilitator can switch them off for the room, and calm mode shows a fade instead of a flight.
- Weekly wall pictures: the paintings in the 3D view change every week, using CC0 works from the [Cleveland Museum of Art](https://www.clevelandart.org/open-access). The server downloads them, so browsers never contact the museum. At most once an hour, the facilitator of a room can change them ahead of the week, for every room on the server. In the 3D view, a button lists the four paintings of the week with their artist, date and
museum page.
- After the reveal: vote distribution, average, median and a consensus indication. The T-shirt deck shows the distribution only.
- **Groups and turns**: split the room into groups (for example Dev and QA) that estimate one after the other. Each group's value is the median rounded up to a card of the deck, shown as a proposal. The facilitator confirms a final value per group (any card but the coffee one, words included), and the total sums the finals. A new reveal of a group clears its final. "New card" also clears the card link, and the closed cards stay in a history anyone can open (the last 50, in memory for the life of the room).
- The facilitator can lock the room to newcomers and remove (ban) someone from it, for example a bot or an unknown person.
- **Retrospective room** (marked as coming soon on the home page for now): the facilitator defines the columns (start from a template such as "what went well / what can improve", Start / Stop / Continue or 4Ls, then rename, add, reorder and remove them) and everyone sees the short cards, and the drafts, as they are typed. Cards are anonymous by default and the author can show or hide their name at any time: the server keeps the author only so people can edit their own cards and never sends it for an anonymous one. The facilitator moves the room through four stages, one step at a time: write, vote, review and discuss. Each person has three votes, one per card, only while voting; the server never says who voted for what. The review stage shows a summary computed from the votes (top three themes, top strength, top friction), and the discussion stage lists the most voted cards first. Each column has a tone (good, to improve or neutral), set by the template and editable with the columns, which feeds the summary. For some fun, people paste anonymous stickers on cards and throw a paper plane, a paper ball, a tomato or confetti across the screen: throws have no target, nothing about them is stored, they are anonymous unless the thrower chooses to show their name, and the facilitator can switch them off (each person can also mute them).
- **Action items**: a table under the board with the problem, the action, an owner and a done tick, like in the Jira retro. Anyone in the room adds, edits, assigns and ticks an item; only its creator or the facilitator deletes it. The items go in the Markdown export as a checklist.
- **Retro timer**: the facilitator starts a timer shown as a progress ring, can add a minute while it runs, and everyone hears a short chime at zero (each person can mute it).
- **Song of the retro**: paste a YouTube, YouTube Music or Spotify link. A YouTube song plays in the page, in sync for everyone: the facilitator plays and pauses, each person keeps their own volume (30% by default) and someone who joins late catches up. Playing loads the YouTube player, which may contact YouTube. Spotify shows as a card that opens in a new tab.
- **Song rotation**: create a team (an invite link that only reads and an admin link that edits), and draw who picks the song. Nobody repeats until everyone has chosen. Teams persist in SQLite when `DATABASE_PATH` is on a volume; rooms stay in memory.
- Export a retrospective as Markdown (anonymous cards without author).
- Reloading the page or reconnecting keeps your identity and your vote.
- Copy the room link with one click. Pasted in a chat, it unfurls as a preview card (set `PUBLIC_URL`, see [`docs/DEPLOY.md`](docs/DEPLOY.md)).
- English and Brazilian Portuguese interface, picked from the browser language and switchable in the header.
- Light and dark themes, keyboard friendly. Animated table with a calm mode (starts on its own when your system asks for reduced motion; switch it in the header).

Votes stay hidden for real: before the reveal the server never sends the value of a vote to any other client, and an integration test with two Socket.IO clients proves it.

## Requirements

- Node.js 26 (see `.nvmrc`)
- pnpm 12 (`packageManager` in `package.json`)

## Running locally

```sh
pnpm install
pnpm dev
```

`pnpm dev` starts the server on port 3000 and the web app on `http://localhost:5173`, which proxies Socket.IO to the server. Open the web address in two browsers to try a full round.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Server and web app with live reload |
| `pnpm lint` | Biome checks |
| `pnpm format` | Biome formatting |
| `pnpm typecheck` | TypeScript in every package |
| `pnpm test` | Vitest, including the two-client integration test |
| `pnpm build` | Production build of the web app |
| `pnpm test:e2e` | Two real browsers against the built app (run `pnpm build` first) |

The demo above is recorded by a script. To regenerate it (needs `ffmpeg` and the Playwright browsers, `pnpm exec playwright install chromium`):

```sh
pnpm build
node scripts/record-demo.mjs
```

## Running with Docker

```sh
docker build -f docker/Dockerfile -t sprintkit .
docker run --rm -p 3000:3000 sprintkit
```

Or with Compose, which also keeps teams across restarts in a named volume:

```sh
docker compose up -d --build
```

Then open `http://localhost:3000`. A single container serves the web app, Socket.IO and `GET /health` on the same port. The port is set by the `PORT` environment variable.

> **Rooms live in memory.** Restarting the server erases every active room. Rooms that stay empty for 2 hours are removed.

To host it yourself (Dokploy or any Docker host), see [`docs/DEPLOY.md`](docs/DEPLOY.md).

## How it works

```text
apps/
  web/                React, Vite, Tailwind, Zustand
  server/
    src/socket/       Socket.IO handlers
packages/
  room-rules/         pure room rules and the RoomStore
  shared/             types, events and Zod schemas
docker/
```

- The server is the source of truth. Each client receives its own filtered `RoomView`: no tokens, and no vote values before the reveal.
- `room-rules` imports neither Fastify nor Socket.IO. Handlers only validate, call a rule, save and emit the new state.
- `web` and `server` import from `shared`, never from each other. `room-rules` depends only on `shared`, so the same rules can run in a browser.
- Room state sits behind the `RoomStore` interface, so a persistent store can replace the in-memory one later.

Room rules:

- Only the facilitator reveals and starts a new round; the server enforces it.
- If the facilitator stays disconnected for 60 seconds, the longest-connected participant takes over.
- Average and median consider numeric votes only. Consensus means every vote is equal, ignoring ☕.
- Repeated names get a number suffix. A room holds up to 30 connected participants (people who disconnected do not take a seat, and get theirs back with their token), and names have up to 30 characters.

## Project documents

- [`DESIGN.md`](DESIGN.md): the design system.
- [`PRODUCT.md`](PRODUCT.md): product context for design.

## License

[MIT](LICENSE) © 2026 José Roberto

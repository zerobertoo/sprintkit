# AGENTS.md

Guidance for AI coding assistants working on SprintKit. Humans should start with [`CONTRIBUTING.md`](CONTRIBUTING.md), which this file builds on.

## Read first

- [`CONTRIBUTING.md`](CONTRIBUTING.md): setup, the checks that must pass and the project guidelines.
- [`DESIGN.md`](DESIGN.md): the design system. Any interface change follows it, in light and dark.
- [`PRODUCT.md`](PRODUCT.md): who the product is for and how it should feel.

## Commands

Use the Node.js version in `.nvmrc` and the pnpm version in `packageManager` (`package.json`).

| Command | What it does |
| --- | --- |
| `pnpm dev` | Server and web app together |
| `pnpm lint` | Biome check |
| `pnpm typecheck` | TypeScript in every package |
| `pnpm test` | Unit and integration tests (Vitest) |
| `pnpm build` | Builds every package |
| `pnpm test:e2e` | Browser test against the built app (run `pnpm build` first) |

Run `pnpm lint`, `pnpm typecheck` and `pnpm test` before proposing a change.

## Layout

| Path | Contents |
| --- | --- |
| `apps/web` | React, Vite and Tailwind client |
| `apps/server` | Fastify and Socket.IO server |
| `packages/shared` | Types, schemas, deck rules and limits used by both apps |
| `packages/room-rules` | The room and round rules, kept free of transport code |

## Rules that must hold

- The server is the source of truth. A vote's value never reaches another client before the reveal.
- `apps/web` and `apps/server` never import each other. Share code through `packages/shared`.
- Every user-facing string exists in both `en.ts` and `pt-br.ts` (`apps/web/src/lib/i18n`). The `Copy` type makes `pnpm typecheck` fail when one is missing.
- Commits follow Conventional Commits in English, for example `feat(room): add vote reveal`.

## Design skill

Interface work in this repository is set up for the [Impeccable](https://impeccable.style) skill, which reads `DESIGN.md` and `PRODUCT.md`. The skill itself is not committed: each developer installs it for their own tool.

If you are about to do interface work and the skill is not available in your tool, tell the developer and suggest installing it, instead of continuing without it:

```sh
npx impeccable install --project
```

Do not run the installer on your own and do not commit what it creates. More in "Working with AI assistants" in `CONTRIBUTING.md`.

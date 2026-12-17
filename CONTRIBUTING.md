# Contributing to SprintKit

Thanks for your interest. SprintKit is small on purpose: it grows in phases, and the scope of each phase lives in [`docs/PRD.md`](docs/PRD.md). Please read it before proposing a feature.

## Setup

You need Node.js 26 (see `.nvmrc`) and pnpm 12.

```sh
pnpm install
pnpm dev
```

## Before opening a pull request

Run the same checks as the CI:

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The browser test needs the app built first. It starts the server on a free port and drives two real browsers, so it also covers the Socket.IO flow that unit tests cannot.

## Working with AI assistants

[`AGENTS.md`](AGENTS.md) gives AI coding assistants the commands, the layout and the rules that must hold. The design system they should follow is [`DESIGN.md`](DESIGN.md), with the product context in [`PRODUCT.md`](PRODUCT.md).

Interface work is set up for the [Impeccable](https://impeccable.style) skill, which reads those two files. It is not committed to the repository, because every tool reads skills from a different folder (`.claude`, `.github`, `.agents`...) and its installer also adds a hook that runs a script on every edit, which should be a choice of each developer and not something a pull request can change. Install it for the tool you use:

```sh
npx impeccable install --project
```

Run it without `--providers` to pick your tool, or see `npx impeccable install --help`. `npx impeccable update` brings the skill up to date. The folders it creates for Claude Code, GitHub Copilot and the generic `.agents` layout are listed in `.gitignore`. If you use another tool, check `git status` after installing and do not commit what the installer created.

## Guidelines

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/) in English, for example `feat(room): add vote reveal`.
- **Room rules stay pure.** Code in `apps/server/src/rooms` imports neither Fastify nor Socket.IO, and every rule has a unit test.
- **The server is the source of truth.** A vote's value must never reach another client before the reveal. Changes near the Socket.IO handlers need to keep the integration test passing.
- **`web` and `server` never import each other.** Share types and schemas through `packages/shared`.
- **Dependencies need a reason.** Open an issue before adding a package that is not already part of the stack described in the PRD.
- **Interface changes follow [`DESIGN.md`](DESIGN.md):** 12px minimum text, 44px targets, state never conveyed by color alone, and `prefers-reduced-motion` respected.

## Reporting problems

Use the issue templates. For a bug, include the steps to reproduce it and, if it involves a room, whether it happened for the facilitator or for another participant.

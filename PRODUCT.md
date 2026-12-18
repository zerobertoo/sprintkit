# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Development teams running their sprint ceremonies together, almost always live over a video call: estimating tasks in planning poker and writing the sprint retrospective. A facilitator (usually whoever creates the room, often the PO) runs the session; everyone else joins through the link with just a name, no account. Heavy use on phones and with the keyboard. A second audience: people evaluating the project as an open source portfolio piece (recruiters, other developers), who open the public demo and read the README.

## Product Purpose

An open source kit for sprint ceremonies. Planning poker is the first module: create a room, share the link and estimate in real time. The retrospective is the second: short cards in two columns, optional anonymity per card, a pick of what to talk about, a song to set the mood and a rotation that says who chooses it. The project also exists to be published on GitHub as a portfolio piece and to grow in phases without rewriting the room rules.

## Positioning

Zero friction: no login, no install; a link and a name are enough. Rooms live in memory and need no database. Only the optional team (the roster of the song rotation) is stored, in a small SQLite file, behind secret links. Open source and self-hostable in a single container, with the server as the source of truth (a vote's value never reaches other clients before the reveal, and the author of an anonymous card never reaches anyone).

## Operating Context

- Home (create a poker room or a retrospective), the room at `/r/:roomId`, which asks for a name from anyone arriving through the link, and the team pages `/team`, `/t/:secret` (read only) and `/a/:secret` (admin).
- The poker room shows participants with their cards, the deck at the bottom, facilitator actions and the summary after reveal.
- Round flow: vote (and change the vote) → facilitator reveals → distribution, mean, median and consensus indication → facilitator starts a new round.
- Retrospective flow: everyone writes short cards (anonymous if they choose) → facilitator starts the discussion → each person picks one card per column → the retro can be exported as Markdown.
- The facilitator can lock the room and remove (ban) someone, for example a bot or an unknown person.
- Decks: Fibonacci, modified Fibonacci, powers of two, T-shirt and a custom list.
- The room link is copyable in one click; reloading or reconnecting loses neither identity nor vote.
- Rooms live in memory; restarting the server wipes active rooms (the README says so). Teams persist when a volume is mounted.

## Capabilities and Constraints

- Source of truth for product, scope and stack: `docs/PRD.md`. Closed stack: pnpm workspaces, strict TypeScript, React + Vite + declarative React Router, Tailwind with custom tokens, Zustand, Fastify + Socket.IO, Zod, Biome, Vitest.
- Rules: only the facilitator reveals and resets; if the facilitator stays disconnected for 60 s, the longest-connected participant takes over; mean and median use numeric votes only (T-shirt shows distribution only); consensus means all votes equal, ignoring ☕; duplicate names get a number suffix; empty rooms expire after 2 h; at most 30 participants and names up to 30 characters.
- Connection status and who has voted are visible; the votes themselves stay hidden until reveal.
- Out of scope for now: login, Redis, task queue, observer role, integrations, history of estimates. The only database is the team store (SQLite, built into Node).
- Interface language: English and pt-BR, English by default. The first visit follows the browser language, a selector in the header overrides it, and the choice is stored per browser. Copy lives in typed dictionaries (`apps/web/src/lib/i18n`), so a missing translation fails the type check. No i18n library is needed. The project is public, so everything committed is in English, and the README also gets a pt-br version.
- Project name: SprintKit (final). It was PlanPoker until the project was set to grow into a sprint kit (see `docs/SCRUMKIT.md`); `scrumkit` and `sprintdeck` were rejected because other products already use them. Packages are scoped `@sprintkit/*`; the repository is `sprintkit`. "planning poker." in the reference is provisional and is replaced by the wordmark "SprintKit". Planning poker is the first module of the kit.
- Open in the PRD: license (suggested MIT) and confirmation of 60 s, 2 h and 30 participants.

## Brand Commitments

Voice: direct and light. Personality only at key moments (consensus, divergence); the rest is functional, as suits a tool. Theme has a `#2f6f5e` accent and a `#f4f6f2` light background, with an equivalent dark variant; headings in serif, body in sans serif, numbers and labels in monospace (PRD). Name: SprintKit, with the wordmark in DM Serif Display. Logo: two tilted cards (`#2f6f5e` green in front, `#66723a` olive behind; dark variant `#65b694` and `#969e66`).

## Evidence on Hand

- `docs/PRD.md`.
- `reference/lovable`: a frontend generated in Lovable, visual reference only (do not import, do not edit, kept out of git). It holds tokens, cards, table, animations and English copy.
- There are no testimonials, users, metrics or live demo; none of that may be invented in the README or the interface.

## Product Principles

1. Joining takes seconds: link, name, vote. No account or setup before voting.
2. Honest estimation: nobody sees others' votes before the reveal, and the product makes that evident. The same goes for anonymity: an anonymous card carries no trace of its author.
3. The result serves the conversation: consensus and divergence are clear, and divergence invites discussion rather than judging.
4. Works on every device in the meeting: phone and keyboard are first-class citizens.
5. Starts small and grows in phases, without rewriting the room rules.

## Accessibility & Inclusion

Must work well with the keyboard and on phones (PRD). The table is lively on purpose (reactions, signals such as "I want to talk", arrivals), because a remote team has little contact; the facilitator can turn reactions off. Motion has two levels, full and calm; calm starts when the system asks for reduced motion and anyone can switch. Vote and connection state cannot rely on color alone.

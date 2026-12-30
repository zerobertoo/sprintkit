# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

First public version.

The project is named SprintKit: planning poker is its first module, and a sprint retrospective is the second, currently marked as coming soon on the home page.

### Added

- Retrospective room with two columns, per-card anonymity, writing and discussion stages, and one pick per column.
- Facilitator moderation: lock the room and remove (ban) a participant.
- Teams with invite and admin secret links and a song rotation, persisted in SQLite through `DATABASE_PATH`.
- Song card from a YouTube, YouTube Music or Spotify link, and Markdown export of a retrospective.
- Retro action items (problem, action, owner, done), shown on the board and in the Markdown export.
- Retro timer panel with a progress ring, a "+1 min" for the facilitator and an end chime that each person can mute.
- Song of the retro plays in the page for YouTube, in sync for everyone, with a personal volume.

- Optional 3D view for poker rooms, off by default: you sit at your own place at the table, see your hand up close and your colleagues across from you, look around with the mouse or the arrow keys, and throw things at them. Calm mode keeps it still. It needs a wide and tall enough window, and the room goes back to the 2D table if the device cannot keep up with it or loses the WebGL context.

- The 3D room has its models redone: two windows with their own views, curtains, sofas, plants, bookcase, coffee corner, air conditioner, door, table, chairs and characters. Changing theme there is a day turning into night, and the colours of the whole interface cross over with it, in 2D too. While the 3D view loads, a cover with turning cards holds its place. Calm mode switches everything at once.

- Weekly wall pictures: the server offers CC0 paintings from the Cleveland Museum of Art, a new set every week, for the walls of the 3D view. Set `WALL_PICTURES_PATH` to keep them across restarts. A button in the 3D view lists the four paintings with title, artist, date and a link to the museum page. It also shows when they change, and lets the facilitator of a poker room change them ahead of time: the pictures change for every room on the server, at most once an hour, and the week starts counting again from that day.

- Poker throws: aim a paper plane, a paper ball, confetti or a tomato at the table or at a seat. It leaves from the thrower's seat and, on the 3D table, plays inside the room with an arm swing and a reaction from whoever is hit. Not anonymous: everyone sees who threw. Never stored, rate limited, switchable by the facilitator and shown as a fade in calm mode. The throw engine is shared with the retrospective and plays its flights with transform keyframes, so the paper plane no longer stutters.

- Confetti (the round reveal and the throws) now comes from party.js, which replaces canvas-confetti: one particle library, main thread only, so it works under the server's content security policy.

- Rooms with a facilitator, a connected-participants list and hidden votes until the reveal.
- Decks: Fibonacci, modified Fibonacci, powers of two, T-shirt and custom cards.
- Reveal with distribution, average, median, consensus and the lowest and highest cards.
- Round timer started by the facilitator, with an end-of-time warning that never reveals or locks voting.
- Manual facilitator handover, and automatic handover after 60 seconds of absence.
- Keyboard voting with the number keys.
- Group turns: split the room into groups that vote one at a time, confirm a final value per group and keep a history of the estimated cards.
- Reactions, signals such as "I want to talk", a card link with a name on top of the table, synthesized sounds and a calm motion mode.
- English and Brazilian Portuguese interface, light and dark themes, reduced motion respected.
- Link preview (Open Graph and Twitter) through `PUBLIC_URL`.
- Rate limits, room cap, optional access code and security headers.
- One-container Docker image and a deploy guide.
- Browser test with two real clients (`pnpm test:e2e`) and a static landing page for GitHub Pages.

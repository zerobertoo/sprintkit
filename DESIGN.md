---
name: SprintKit
description: A card table where the team estimates together in real time: warm paper, felt green, and cards that move.
colors:
  primary: "#2f6f5e"
  primary-foreground: "#fbfcf8"
  background: "#f7f1e7"
  surface: "#fffcf6"
  foreground: "#2a241c"
  muted: "#ede5d6"
  muted-foreground: "#6a604f"
  accent: "#dcead6"
  border: "#e0d5c1"
  border-strong: "#8b7d66"
  table: "#b5d5b4"
  table-ring: "#a5c9a7"
  ochre: "#8a5c0a"
  ochre-foreground: "#fffcf6"
  danger: "#b04838"
  dark-background: "#1e1813"
  dark-surface: "#2b231c"
  dark-foreground: "#f4ecdf"
  dark-muted: "#251e18"
  dark-muted-foreground: "#b3a695"
  dark-primary: "#8fc7a8"
  dark-primary-foreground: "#0d2016"
  dark-accent: "#324636"
  dark-border: "#46392d"
  dark-border-strong: "#8a7964"
  dark-table: "#234636"
  dark-table-ring: "#3a5a48"
  dark-ochre: "#dcae55"
  dark-ochre-foreground: "#231804"
  dark-danger: "#e0796a"
  dark-card-back: "#2d5a49"
  avatar-mint: "#a3d9c0"
  avatar-peach: "#f6c6ab"
  avatar-lilac: "#d3cdf0"
  avatar-olive: "#ced299"
  avatar-blue: "#b4d4e7"
  avatar-rose: "#f5cbcd"
  avatar-ink: "#24352a"
typography:
  display:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "clamp(2.25rem, 4vw, 3.25rem)"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: "normal"
  headline:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.2
  title:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.2
  body:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  body-small:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
  mono-label:
    fontFamily: "DM Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
  card-value:
    fontFamily: "DM Mono, ui-monospace, monospace"
    fontSize: "1.5rem"
    fontWeight: 500
    lineHeight: 1
rounded:
  sm: "4px"
  md: "8px"
  card: "8px"
  lg: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  2xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "#276050"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 12px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "0 12px"
  input-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 16px"
  option-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "56px"
    padding: "8px 14px"
  option-card-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.primary}"
  playing-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.card}"
  playing-card-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
  playing-card-back:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
---

# Design System: SprintKit

## Overview

**Creative North Star: "The Card Table"**

The team's own room: corporate enough for work, warm enough to feel like a team. A felt-green table on warm paper, cards face down, and the small joy of everyone flipping at once. This is a tool (Operate mode), so the table organizes the task and the personality lives in the cards: the weight of the paper, the diamond-pattern back, the flip on reveal. Everything else stays quiet: small readable text, thin borders, nothing decorative for its own sake.

The palette is felt green over warm paper, with ochre as a second tone. Headings use a serif (a notebook voice), body text uses a sans, and anything that is a number, label or card value uses a monospace. The same structure holds in light and dark: dark is the table at night, not an inversion. In dark the room is a warm brown charcoal, like wood under a lamp, and only the felt and the primary stay green, so the green table is what stands out; a green-tinted page background made the whole screen look muddy, and a neutral graphite one felt like a developer tool.

Motion is the product's identity, within limits: the table is meant to feel alive, because a remote team has little contact and the room is where it meets. Votes, reveals, reactions, signals, arrivals and a faint ambient life all move; what bounds them is that nothing shifts the layout, nothing carries meaning that is not also written, and a calm mode is always one tap away.

**Key Characteristics:**
- Warm paper, felt green and ochre; the `#2f6f5e` accent on roughly 10% of a screen at most.
- Flat surfaces with a thin border; shadow only on cards, the table and what floats over something else.
- Three families with fixed jobs: serif for voice, sans for reading, mono for data.
- Physical cards as the main component, with front, back and flip.
- Lively, layered motion in two levels (full and calm); calm starts by itself when the system asks for reduced motion.
- State is never conveyed by color alone: an icon, text or shape always accompanies it.

## Colors

Felt green over warm paper, with ochre and a team-coloured avatar set. Values are hex. `#2f6f5e` comes from the PRD; the neutrals are warm on purpose, because the green-grey ones read as cold.

### Primary
- **Felt Green** (`#2f6f5e`; dark `#8fc7a8`): primary button, card backs, selected card, focus, active status and text highlight. Rare by rule. In dark the card back keeps a deeper green (`#2d5a49`), so a table full of hidden votes does not glow.

### Secondary
- **Ochre** (`#8a5c0a`; dark `#dcae55`): second accent, the warm one. The outline on extreme cards in a divergent round, the facilitator crown and one of the home cards. It passes 4.5:1 as text on the page in both themes.

### Neutral
- **Paper** (`#f7f1e7`; dark `#1e1813`): page background.
- **Fresh Paper** (`#fffcf6`; dark `#2b231c`): cards, fields and raised surfaces.
- **Coffee Ink** (`#2a241c`; dark `#f4ecdf`): primary text.
- **Muted Clay** (`#6a604f`; dark `#b3a695`): secondary text. It passes 4.5:1 on `muted` too.
- **Mist Green** (`#dcead6`; dark `#324636`): selected-option and hover background.
- **Paper Line** (`#e0d5c1`; dark `#46392d`): dividers and decorative borders.
- **Firm Line** (`#8b7d66`; dark `#8a7964`): border of fields and controls, where the outline is the only visual cue, so it keeps 3:1.
- **Felt** (`#b5d5b4`, lit `#cde6c9` at the center, `#95bd9a` at the edge; dark `#234636`, `#2e5945`, `#183326`): the table, lit from above with a faint grain. The 3D felt is a step deeper (`#86b892`; dark `#2b5543`) because the scene light brightens it.
- **Rail** (walnut `#8d7053` → `#6f5640` → `#54412f`; dark `#4d3c2c` → `#3a2d21` → `#291f17`): the padded wooden edge around the felt, the darkest warm tone in the room.

### Feedback
- **Terracotta** (`#b04838`; dark `#e0796a`): error. The reference has no error styling beyond generic toasts.

### Avatars
Six pastel backgrounds (mint, peach, lilac, olive, blue, rose) behind a body in one family (brand green, terracotta, mustard, denim, plum, violet). Initials use `#24352a` on the pastels, all above 8:1. They identify a person, not a state; never use them to signal vote or connection.

### Groups
Eight hues (`--group-0` to `--group-7` in `apps/web/src/styles/tokens.css`, lighter in dark) tell turn groups apart, always next to the group's name.

### Named Rules
**The Rare Felt Rule.** Primary green covers roughly 10% of a screen at most. Its rarity is what makes the main button and the chosen card stand out.

**The Color Never Speaks Alone Rule.** Voted, disconnected and consensus always carry an icon or text in addition to color.

## Typography

**Display Font:** DM Serif Display (with Georgia, serif)
**Body Font:** DM Sans (with system-ui, sans-serif)
**Label/Mono Font:** DM Mono (with ui-monospace, monospace)

**Character:** A notebook-voiced serif for what speaks to the person, a neutral sans for reading, and a mono for what is data. Matches the PRD (serif headings, sans body, mono numbers and labels).

### Hierarchy
- **Display** (400, `clamp(2.25rem, 4vw, 3.25rem)`, 1.08): the home screen title only.
- **Headline** (400, 2.25rem, 1.2): page titles (joining a room, status screens, teams, retrospective).
- **Title** (400, 1.5rem, 1.2): section headings. The verdict on the table ("Consensus", "Let's talk it through") is 1.25rem (1.125rem on a phone); mean and median are 1.875rem.
- **Body** (400, 0.9375rem, 1.6): introduction and running text. Line length 65 to 75ch at most.
- **Body Small** (400, 0.8125rem): descriptions and notes.
- **Label** (500, 0.8125rem): field labels and compact controls. The shared button uses 0.875rem.
- **Mono Label** (400, 0.75rem): round, vote count, participant status, deck caption.
- **Card Value** (mono 500, 1.5rem on deck cards; serif 5.4rem on the large home cards).

### Named Rules
**The 12px Floor Rule.** No text below 12px (0.75rem). The reference uses 7px to 11px for labels, status and captions; that is not legible on a phone.

**The Measuring Mono Rule.** Mono is only for numbers, card values, counts and data labels. Never in running sentences.

## Layout

A container up to 1200px with 24px side margins (48px from 1100px), with a thin-bordered header and footer. Spacing follows a 4, 8, 16, 24, 40, 64px scale, with varied rhythm (more air between blocks than inside them).

- **Home:** two columns (copy and form on the left, card art with teammates seated around it on the right) from 800px; a single column below, with the art after the form.
- **Room:** one column: the table, then the numbers of the reveal under it, and the deck pinned to the bottom. With groups or a card history, their panel is a 20rem column on the left from 1024px and a bottom sheet below that.
- **Participants:** seats sit on four sides of the table: the viewer in the middle of the bottom, the ends take up to 3 each (4 from 16 people) and the long sides share the rest, clockwise; the table grows with the rows. From 9 people seats get narrower, so up to 18 still fit around it on desktop. When the measured width cannot fit them (phones, narrow windows, more than 18 people), seats become an ordered grid inside the table itself, which supports the PRD's 30 without breaking the metaphor. Each seat's card always faces the table. The reference has only 6 fixed seats at hand-written positions; that does not scale and must not be copied.
- **Phone:** the deck wraps into rows rather than a fan; each card has a touch target of at least 44px. A cast vote folds the deck away, and "Change vote" opens it again.
- **Breakpoints:** 480, 800 and 1100px for the page; the room also switches at 1024px (groups panel) and 1280px (room bar inline in the header).

### Named Rules
**The Fingertip Rule.** Controls are compact for a mouse (36px) and at least 44px tall and wide on touch (`pointer: coarse`). Density follows the pointer, not the screen width, so a phone or tablet keeps finger-sized targets.

## Elevation & Depth

Hybrid: the page is flat (tonal, with a thin `border`); shadow goes to cards, to the table and to what floats above the page or the 3D scene. Extra depth appears as a response to state: the card lifts on hover and when chosen; the table gains a `primary` ring on consensus.

### Shadow Vocabulary
- **Card** (`--shadow-card`: `0 18px 38px -12px rgb(60 42 24 / 0.2), 0 3px 5px rgb(60 42 24 / 0.06)`; dark `0 18px 38px -12px rgb(0 0 0 / 0.5)`): large home cards, the chosen deck card, the reaction popover and the aim bar.
- **Small card** (`--shadow-small-card`: `0 4px 12px rgb(60 42 24 / 0.08)`; dark `rgb(0 0 0 / 0.4)`): deck cards, votes at seats, retrospective cards, the primary button, menus and small popovers, and the controls over the 3D scene.
- **Table** (`--shadow-table`: inset shadow under the rail plus a soft warm drop shadow): the felt sits slightly below a 9px wooden rail, which seats the participants in poker and holds the columns of the retrospective.

### Named Rules
**The Flat By Default Rule.** Panels, header, fields and results are flat. Shadow is for cards, the table and what floats over something else.

## Shapes

Soft, short corners: 4px on small inner pieces, 8px on buttons, fields, cards and popovers, 16px on floating panels (the groups panel, the card sheet and the controls over the 3D scene), and a full pill or circle on avatars, switches, dots, the theme button and the aim bar. The table is a stadium shape (100px corners; 3.5rem when the ends hold more than one seat, 3rem upright on a phone, 2rem when the seats gather on the felt) with a thin printed line 9px inside the felt. The reference mixes 3, 4, 5, 6 and 8px across components; the scale is reduced to these steps.

## Components

### Buttons
- **Shape:** 8px radius, 36px minimum height with a mouse and 44px on touch (40px and 48px for the page's main action).
- **Primary:** `primary` with `primary-foreground` text, weight 600, small-card shadow; hover darkens slightly (`#276050`).
- **Outline:** `surface` background, `border-strong` border; hover becomes `accent`.
- **Ghost:** no background, hover `accent`. Used for back and the wordmark.
- **Focus:** a 2px `primary` ring with a 2px offset, on every control. The reference uses `ring-1` on buttons and a 2px `outline` with a 5px offset elsewhere; the decision is a single pattern.
- **Disabled:** reduced opacity plus the reason as text where possible ("Waiting for votes").

### Inputs / Fields
- **Style:** `surface`, 48px, 8px radius, `border-strong` border, 16px text on phones (avoids zoom on iOS).
- **Focus:** `primary` border and ring.
- **Error:** `danger` border, message as text below with an icon; never red alone.

### Option Cards (deck picker)
A grid of buttons (one column, two from 480px, three from 1100px), at least 56px, with the deck name over a mono sample and a layers icon below 1100px. Selected: `accent` background, `primary` border and text, and a check. `aria-pressed` is mandatory. The mode picker above it is the same pattern in two 48px buttons, with a dashed, disabled look for a mode that is coming soon.

### Playing Card (signature component)
A rectangle with 8px radius, an index in two corners (mono value plus suit) and a central value in serif on large cards or mono on small ones. Tones: paper (default), primary, ochre, mist green. The back is `primary` with an 8px inner frame and a 45-degree diamond pattern, with a central medallion carrying the suit.
- **In the deck:** 48 x 68px (44 x 64px below 800px), with no visible heading: the raised card is the vote. The selected card turns `primary` and rises 12px.
- **At a seat:** 40 x 56px, face down until reveal, flips on Y (180 degrees) staggered per seat.
- **Extremes:** in a divergent round, the lowest and highest cards get a 2px ochre outline and a short shake. A text label accompanies it so it does not depend on color. An end that holds more than half of the votes is not marked: singling out the majority reads as blame.
- **Accessibility:** the visual is `aria-hidden`; each button has an `aria-label` ("Vote 5", "Remove vote 5") and `aria-pressed`.

### Table & Seats
A stadium-shaped table with lit felt, a printed line and a wooden rail, with everyone seated around it on every screen. The center holds only a title, the facilitator action (Reveal or New round) and one line of context; round, phase and vote count live in the header. On desktop the same table scales between 75% and 150% to fit the screen; past 125% it only grows while the results of a reveal still fit under it, and never with groups. Where there is room, faces are drawn at 56px instead of 44px (up to 15 people around the table, or a large screen on the felt). On phones it stands upright with narrow seats (name and card, no written status), up to 12 people; beyond that, and beyond 18 on desktop, the seats gather on the felt. Each seat has an avatar, a name and the voted card; the card is the "voted" state, and only the other states (thinking, observing, disconnected) are written out. The seat menu marker shows on hover or focus; on touch, a tap on the avatar opens the menu. The table sits centered in the free height, and text in a scaled table never renders under 12px. While someone aims a throw, seats and the felt become targets: a dashed `primary` outline on a seat, and on the felt an outline that follows its shape, solid and thicker on keyboard focus. A raised signal ("Wants to talk", "Needs context", "Needs more time") is a small round badge on the avatar's top-left corner with a screen-reader label, and the table center keeps one fixed-height line that sums the signals up in words. Reactions rise from the avatar and never take layout space. Disconnected: reduced opacity plus the text "Disconnected" (the reference uses 0.53 opacity, which gives 1.74:1 and is unreadable; name and status must stay legible).

### Reaction Popover
An icon button at the right end of the deck (present in every phase) opens a panel above it, rendered in the page body so the scrolling deck never clips it. It holds five reaction stickers, three signal toggles (`aria-pressed`), a "Throw" row with the four items (everyone sees who threw), a switch to hide what others throw, and, for the facilitator only, switches that turn reactions and throws off for the room. Picking an item closes the panel and starts aiming: a pill above the deck says what to do and holds "Cancel", the table and every other seat become targets, and Escape cancels. With reactions or throws off the matching buttons are disabled and the panel says why. Too many reactions in a row show a short "slow down" line instead of failing silently. It closes on Escape or an outside press and returns focus to its button.

### Results Panel
Takes no room before the reveal. After it, the verdict is written on the table and the numbers land under it: mean and median in large serif and a horizontal bar distribution with mono counts. On the T-shirt deck, distribution only. The most voted bar is `primary`, the others `border-strong`; the value and count are always also shown as text.

### Navigation / Header
A header with a serif wordmark and a two-tilted-cards mark, a "Copy link" button (icon and text; icon only on phones), the 3D table toggle and a preferences menu (language, sound, motion, theme). In a poker room it also carries the room's own bar: the status line, the card link, and timer, groups and lock as labeled buttons; it sits inline from 1280px and as a second row below that. A footer strip with a back action or a short note.

### Status Line
Plain 12px text, no badge: the round, the phase ("Voting" or "Cards on the table", in `primary`, `aria-live="polite"`) and the vote count with a people icon, separated by middle dots. Below 480px only the count shows.

### Controls over the 3D scene
Opaque `surface` panels with 16px corners, a thin border and the small-card shadow, each in a fixed corner so no state moves the scene: the card link at top left; the table's title and status at top right, 20rem wide, with mean, median and the "Votes" button (44px) in a row reserved under it; the facilitator's actions above the hand at bottom right. "Votes" opens the distribution in a drawer of the same width.

## Motion

Motion has two levels, chosen per browser. **Full** is the default. **Calm** is the reduced-motion equivalent: transforms become a short fade and all ambient motion stops. If the system asks for reduced motion the page starts in calm and says so in the toggle's label; an explicit choice, stored in the browser, always wins over the system. Both levels use the tokens in `apps/web/src/lib/motion/tokens.ts`.

| Role | Behavior |
| --- | --- |
| Entrance | Blocks rise 15px and fade in over 650ms; seats enter staggered (80ms). |
| Vote | The card leaves the deck with a spring (stiffness 190, damping 19) to the seat, back side up. |
| Choice | The deck card rises 12px with a spring (300 / 20); hover lifts 18px with a slight tilt. |
| Reveal | A 3, 2, 1 countdown at the table center (800ms per number), then the cards turn (see Reveal flip). |
| Result | The panel appears 600ms later; bars grow from 0 with a stagger; numbers roll. |
| Consensus | The table ring turns `primary` and a single confetti burst fires with the theme colors. |
| Divergence | The extreme cards shake once (450ms). |
| Reset | Cards leave spinning and falling. |
| Theme change | Colors and shadows cross over in 2.4s, on the same clock as the sky of the 3D room, where the moon sets before the sun comes up; text and accent colors turn over quickly halfway so they never match the background. In calm everything switches at once. |
| 3D loading | Until the first frame of the room is up, a cover of the same height holds the stage with three card backs lifting and turning in turn; it fades out over 500ms. In calm the cards stand still and the cover goes at once. |
| Presence | Someone joining, or coming back after more than 5s away (a blip of the connection is silent), pops into their seat with a spring, the avatar waves once, and a floating line under the header announces it for a few seconds. A dropped connection is silent: the seat stays, dimmed, with its text. A removed person fades out. In the retrospective, an avatar scales and fades in or out (200ms) with a short text notice. |
| Reaction | A sticker bubble rises about 40px from the sender's avatar over 1.6s and fades, always, with no sound; at most 12 live at once; in calm it fades in place. A screen-reader line says who reacted. |
| Throw | A paper plane, ball, confetti or tomato flies from the thrower's seat (a screen edge when it is not on screen) and lands on the table's felt or on a seat's avatar, which wobbles for 300ms. It moves with `transform` and `opacity` only, one function of progress per flight, so the speed never restarts; in calm it fades in place. The server says who threw, taken from the session. On the 3D table the flat flight gives way to a model thrown inside the room (confetti as a ball that bursts into pieces on arrival): the thrower's arm swings, the head of whoever is hit jolts, and a hit on the viewer shakes the camera slightly; whatever was thrown stays where it fell (splat on the face, ball and plane on the felt, confetti on the table and shoulders) for a few seconds and then fades out; calm and muted viewers keep the flat behaviour. A line for screen readers says that something landed on you. |
| Signal | The badge pops onto the avatar with a spring (a fade in calm) and leaves with a fade; the center line changes text without moving anything. |
| Ambient | Avatars breathe about 2% over 4s with evenly spread phases, a faint patch of light drifts over the felt (32s), and a seat hops once when its vote lands. All of it stops in calm, with more than 15 seats, and while the tab is hidden. |
| Table mood | The table reads its state: alone, gathering, waiting, everyone voted, or plain voting. A hint line in the fixed slot under the title says it in words, and the voted count does while a timer runs ("Share the link and the table fills up", "2 missing"). In ambient motion only, the felt light warms or dims with the mood, a seat that has not voted pulses a soft ring while the table waits, and dashed outlines mark empty places when you are alone (two on the felt when the seats do not fit around it, hidden under 480px; one in the reserved top row of the seated layout, which keeps the table from dropping when the second person sits down). |
| Sound | Short synthesized notes (no audio files) for a raised signal (two knocks for hand, a rising pair for context, a tick-tock for time; your own too, never a reaction), arrivals, a vote, the reveal, the unanimous and nobody-knows scenes, and the timer end. One mute in the preferences menu, stored once, also covers the old timer mute. Calm silences all of them except the timer end, a deadline cue. The audio context only starts after the first click or key, repeats of a cue are throttled, and the retro's YouTube music and throw animations are separate controls. Under 480px the language switch collapses to one button that shows the current language and switches to the other, so the header stays on one row down to 320px. |
| Reveal flip | Revealed cards turn on a spring (170 stiffness, 12 damping), so they overshoot a little and settle, with a small scale bounce in place. The seats stagger by 80ms each, capped so the last card turns within 0.6s whatever the table size. Calm mode flips instantly. |
| Felt dust | A handful of slow motes on one canvas behind the seats, inside the rail, fewer when the table is alone and none after the reveal. It follows the same ambient switch as the breathing seats, so it is off in calm mode, above 15 seats and in a hidden tab. |
| Final stamp | When a final value is confirmed or changed (or the total completes), the number drops in like a gavel: 360ms of transform and opacity only, a puff of dust on the felt and a low thud. Each client derives it from the state change it sees, never from an event, so a reload or a reconnect stamps nothing. In calm the text just switches to "Final": no motion, no puff, no thud. |
| Software rendering | When the browser reports a CPU renderer (SwiftShader, llvmpipe, Basic Render Driver), as with hardware acceleration off (a browser with no WebGL is not assumed to be one), felt dust stays off and confetti bursts (the round reveal and the retro throws) use 40% of their particles, and the unanimous and nobody-knows scenes do not blur the page behind them (a backdrop blur is re-rasterized every frame on the CPU); with hardware rendering they keep the blur. Timings that sync the room are untouched. |
| Frame budget | Dust and the 3D table watch their own frames. When 30% of a 60-frame window runs past 24ms, the dust turns off for the rest of the session (not remembered afterwards). The 3D table steps down first (no shadows, pixel ratio 1, no idle motion) and only gives way to 2D if the lighter scene is still slow. Its limit follows the browser's own cadence up to 30 frames a second, so an energy saver that caps frames is not read as a slow device. In calm mode the 3D table draws only on change, so it is never measured. The 2D reveal flip is not monitored: it is short and carries the information. |
| 3D table | Opt-in from a header toggle, off by default. It seats the viewer at the table in first person: the others around it, their cards on the felt, the viewer's own in hand, and HTML controls and name tags over the scene. Arrows or a drag turn the head. It needs WebGL 2 on a GPU, a screen of 800px or more, a stage at least 480px tall and at most 18 people. Something moving renders at full rate, idle motion alone at 30 frames a second, and otherwise on demand; a hidden tab renders nothing. Calm mode renders on demand, with no character or card animation. Consensus lights the table rim. A lost WebGL context, a failure to load or draw the scene, or a budget still missed by the lighter scene returns the room to the 2D table. |
| Card note | A strip above the table says what is being discussed: a link (http or https only, no credentials) with an optional name. Only the facilitator sets, edits or clears it, in a popover that never pushes the table. It belongs to the room, not the round, so a reset keeps it ("New card" clears it, after the history has kept it) and a late joiner sees it. The row is always reserved (46px), empty for guests until there is a note, so publishing shifts nothing. A change flashes the strip for 1.2s (not in calm) and is announced once in text. |
| Home | Cards float in 4.5 to 6.5s cycles and the art follows the pointer (soft spring parallax); off on touch and with reduced motion. |

### Named Rules
**The Nothing Shifts Rule.** Motion happens inside boxes that already exist. A reaction, a signal, an arrival or the breathing never changes the size or position of a seat, the table center or the deck; announcements float out of the flow.

**The Calm Is Always There Rule.** Every moving thing stops in calm mode, and the toggle is in the preferences menu of every header. Ambient motion is capped (15 seats, measured at p95 16.8ms with 15 people under a 4x CPU throttle; visible tab only) and uses transforms and opacity so it stays cheap.

**The Words Come Along Rule.** An animation never carries meaning alone: reactions, signals and arrivals each have text (visible or for screen readers), and touch targets stay at 44px on touch, with text at 12px or more at full scale.

**The Round Button Rule.** The round button for throws in the retrospective is fixed to the bottom-right corner and only appears while the facilitator allows throws. Anything else fixed over the page needs the same justification.

**The Countdown That Does Not Delay Rule.** The 3-2-1 countdown lasts about 2.4s and never blocks the facilitator from starting a new round afterward.

## Do's and Don'ts

### Do:
- **Do** use `primary` (`#2f6f5e`) only for the main action, the chosen card, focus and card backs.
- **Do** keep light and dark themes equivalent: same color roles, values adjusted for contrast.
- **Do** use serif for voice, sans for reading and mono for data, without mixing the roles.
- **Do** keep all text at 12px or more at full scale, and every touch target at 44px or more on touch screens.
- **Do** accompany color with an icon or text for voted, disconnected, consensus and extremes.
- **Do** let the table feel alive (reactions, arrivals, breathing), and keep every one of those motions out of the layout and off in calm mode.

### Don't:
- **Don't** copy the fixed 6-seat table: placing seats at hand-written coordinates cannot support 30 participants.
- **Don't** use opacity as the only signal for disconnected, or shrink text to 7 to 11px.
- **Don't** put shadows on panels, header or fields; shadow belongs to cards, the table and what floats.
- **Don't** repeat the reference's scattered values (radii of 3, 4, 5, 6 and 8px, several button sizes, mixed `ring-1` and `outline` focus, 1.37:1 control borders).
- **Don't** write long playful copy; the voice is direct, with personality only on consensus and divergence.
- **Don't** let motion move a box: no animation may change a seat's, the table center's or the deck's size or position.
- **Don't** add ambient motion that ignores calm mode, a hidden tab or a crowded table.

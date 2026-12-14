# Game: Feelings faces (`feelings`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — sticker style is locked to A — Realistic 3D film (round-2 rework); the sticker pipeline implementation can run in parallel for the iteration round.
**Status:** claimed (frontier; in progress — mechanic chosen, iteration round in progress)
**Order:** 01 of 101 — pilot
**Mechanic chosen:** **B — Face builder** (build the named feeling from eyes + mouth stickers), picked by the user from the round-1 prototype `prototype/feelings/round-1` (commit `3df8703`, pushed). Story faces (A) and Feelings pairs (C) were also prototyped and not chosen.

**Area:** Daily life · **Access:** Free
**Current shape:** kind `choice`; image via `BunnyFace`; web `src/routes/play/feelings/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** Look at the bunny and tap how it feels.
**Pilot notes:** see [Catalog audit of the 101 games](../01-catalog-audit.md) — current weaknesses: prompt-only label matching with no emotional context or perspective-taking, all hints reuse the counting hint “Count slowly, one by one.”, and a flat repeated 3-face row with 6 SVG faces and no scene.

## Question

Redesign **Feelings faces** (`feelings`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `feelings` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/feelings/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done):** prototyped A Story faces, B Face builder, C Feelings pairs on `prototype/feelings/round-1` (`3df8703`, pushed). User chose **B — Face builder**.
- **Round 2 — iteration (in progress):** 3 interaction + sticker/UI iterations of Face builder in the locked Realistic 3D film style, on `prototype/feelings/round-2` (latest `167e8f4`, pushed): **A Sticker tray**, **B Tap the face**, **C Feelings album**. First overlay attempt (separate part generations) misaligned and was rejected by the user; fixed by generating 3 eye sets + 3 mouths in FLUX **edit mode on the same blank bunny head** and compositing them on one shared 519×667 pixel grid (`base-head.png` + full-grid `face-*` overlays + white-bordered capsule `sticker-*` tray thumbs). All 3 iterations play through cleanly. **User chose A — Sticker tray**; asking whether to iterate again before folding it into the real game.

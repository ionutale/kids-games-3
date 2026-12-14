# Game: Rough or smooth (`rough-smooth`)

**Label:** wayfinder:prototype
**Assignee:** —
**Blocked by:** [Game: Hard or soft (hard-soft)](80-hard-soft.md)
**Status:** open (blocked)
**Order:** 81 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/rough-smooth/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a surface. Tap rough or smooth.

## Question

Redesign **Rough or smooth** (`rough-smooth`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `rough-smooth` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/rough-smooth/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

# Game: Follow the path (`follow-path`)

**Label:** wayfinder:prototype
**Assignee:** —
**Blocked by:** [Game: Sort by kind (sort-kind)](59-sort-kind.md)
**Status:** open (blocked)
**Order:** 60 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `path`; web `src/routes/play/follow-path/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Blue is start. Green is the goal. Which way next?

## Question

Redesign **Follow the path** (`follow-path`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `follow-path` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/follow-path/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

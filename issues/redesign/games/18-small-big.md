# Game: Small to big (`small-big`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: Take some away (subtract)](17-subtract.md) is closed.
**Status:** claimed (frontier; in progress)
**Parallel lane:** round 1 running in parallel with games 19–20 (user-authorized 2026-12-19).
**Order:** 18 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `sequence`; native `fruitGroup`; web `src/routes/play/small-big/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Three groups of fruit. Tap them from fewest to most.

## Question

Redesign **Small to big** (`small-big`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `small-big` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/small-big/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

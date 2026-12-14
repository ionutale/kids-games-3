# Game: Above and below (`above-below`)

**Label:** wayfinder:prototype
**Assignee:** —
**Blocked by:** [Game: Complete the set (complete-set)](55-complete-set.md)
**Status:** open (blocked)
**Order:** 56 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemColumn`; web `src/routes/play/above-below/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See three fruits in a stack. Tap above, below, or between.

## Question

Redesign **Above and below** (`above-below`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `above-below` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/above-below/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

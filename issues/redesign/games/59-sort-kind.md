# Game: Sort by kind (`sort-kind`)

**Label:** wayfinder:prototype
**Assignee:** —
**Blocked by:** [Game: Sort by color (sort-color)](58-sort-color.md)
**Status:** open (blocked)
**Order:** 59 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `sort`; native `itemRow`; web `src/routes/play/sort-kind/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Put animals, food, and toys into the right groups.

## Question

Redesign **Sort by kind** (`sort-kind`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sort-kind` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sort-kind/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

# Game: Money coins (`money-coins`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with 34 money-coins, 31 make-ten, 32 same-number, 33 num-before-after; alongside 30 how-many-more round 2.
**Order:** 34 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `coin`; web `src/routes/play/money-coins/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Match a coin to its value: 1, 5, or 10.

## Question

Redesign **Money coins** (`money-coins`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `money-coins` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/money-coins/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

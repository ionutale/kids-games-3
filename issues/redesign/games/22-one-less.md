# Game: One less (`one-less`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — rolling parallel lane window 21–23 (user-authorized 2026-12-19); [Game: What number is next? (next-number)](21-next-number.md) runs in the same lane.
**Status:** claimed (rolling parallel lane 21–23; in progress)
**Parallel lane:** round 1 starting in parallel with games 21 and 23 (user-authorized 2026-12-19).
**Order:** 22 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/one-less/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See a pile. Tap the number that is one smaller.

## Question

Redesign **One less** (`one-less`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `one-less` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/one-less/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

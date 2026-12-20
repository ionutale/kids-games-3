# Game: Half and share (`half-share`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — [Game: Skip count (skip-count)](24-skip-count.md) runs in the same widened rolling lane (fold of 25 waits for 24 to close).
**Status:** claimed (rolling parallel lane widened to 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with games 21–23 finishing and 24 skip-count (user-authorized 5-lane window).
**Order:** 25 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/half-share/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See an even pile. Tap how many are in each half.

## Question

Redesign **Half and share** (`half-share`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `half-share` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/half-share/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

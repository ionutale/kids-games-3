# Game: Skip count (`skip-count`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — [Game: One more (one-more)](23-one-more.md) is still in flight in the same rolling lane (fold of 24 waits for 23 to close).
**Status:** claimed (rolling parallel lane widened to 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with games 21–23 finishing and 25 half-share (user-authorized 5-lane window).
**Order:** 24 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `numberRow`; web `src/routes/play/skip-count/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Count by 2s, 5s, or 10s. Tap the next number in the row.

## Question

Redesign **Skip count** (`skip-count`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `skip-count` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/skip-count/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

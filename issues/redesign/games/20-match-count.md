# Game: Match the number (`match-count`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — parallel lane window 18–20 (user-authorized 2026-12-19); [Game: What is missing? (missing)](19-missing.md) runs in the same lane.
**Status:** claimed (parallel lane 18–20; in progress)
**Parallel lane:** round 1 running in parallel with games 18 and 19.
**Order:** 20 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/match-count/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See a number. Tap the pile with that many fruit.

## Question

Redesign **Match the number** (`match-count`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `match-count` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/match-count/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

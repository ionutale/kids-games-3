# Game: Days of the week (`days-week`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-days-week` on `prototype/days-week/round-1`.
**Order:** 68 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `mixed`; native `itemRow`; web `src/routes/play/days-week/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Put the days in order. Later levels: drag missing days into place.

## Question

Redesign **Days of the week** (`days-week`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `days-week` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/days-week/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-days-week` on branch `prototype/days-week/round-1`, dev port 5322. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.

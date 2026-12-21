# Game: Complete the set (`complete-set`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with complete-set; rolled into the lane freed by last-sound round 1 alongside 36–54 round 1.
**Order:** 55 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/complete-set/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See two matching pictures. Tap the missing one to make three.

## Question

Redesign **Complete the set** (`complete-set`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `complete-set` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/complete-set/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 builder was interrupted by the OpenCode Go weekly usage limit after writing only `src/lib/complete-set-prototype.ts` (no page yet); ticket stays claimed for a follow-up.**
- **Round 1 built & pushed (2026-12-20):** three mechanics prototypes on `prototype/complete-set/round-1` (`7ada834`, port 5288, never merged): **A Picnic trio plates** (gingham picnic, two wooden plates + dashed `?` plate, option cards in picnic tray), **B Bunny's market shelf** (striped awning market shelf, dashed slot, bunny shopkeeper, option crate), **C Toy-box workshop** (pegboard workbench, 3 pegs with dashed `?`, paint pots, option box). 1313 checks passed, zero errors; shots in `complete-set-r1-shots/`. Awaiting the user's mechanic pick (A/B/C).
- **Pick (user, 2026-12-21):** **A Picnic trio plates**.
- **Fold decision (user, 2026-12-21):** fold **A Picnic trio plates** into the real game now (no iteration round) on `feat/fold-complete-set` from main line `54ae43d` (port 5309).

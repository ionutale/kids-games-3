# Game: Shape pattern (`shape-pattern`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with shape-pattern; rolled into the lane freed by word-length round 1 alongside 36–50 round 1.
**Order:** 51 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `pattern`; web `src/routes/play/shape-pattern/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Shapes in a row. Tap the shape that comes next.

## Question

Redesign **Shape pattern** (`shape-pattern`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `shape-pattern` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/shape-pattern/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/shape-pattern/round-1` (`af1e3d6`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Pattern train / Shape caterpillar / Pattern bead string. localized `shp_prompt`; shapes via existing `ShapeArt`; shown pattern row with empty `?` slot; tap the shape that continues the pattern. Verified end-to-end (**1092 checks**, zero page/console errors, zero bad responses, screenshots in `shape-pattern-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **C Pattern bead string** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

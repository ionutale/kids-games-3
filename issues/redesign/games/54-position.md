# Game: First or last (`position`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with position; rolled into the lane freed by real-word round 1 alongside 36–53 round 1.
**Order:** 54 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/position/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** A row of fruit. Tap the first one or the last one.

## Question

Redesign **First or last** (`position`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `position` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/position/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 builder was interrupted by the OpenCode Go weekly usage limit before writing any files; ticket stays claimed for a follow-up.**
- **Round 1 built & pushed (2026-12-21):** three mechanics prototypes on `prototype/position/round-1` (`1c91ae5`, port 5287, never merged): **A Picnic fruit row** (gingham picnic blanket, long wooden platter of fruit, bunny guest, honey ring + arrow badge + localized label), **B Market fruit shelf** (striped-awning market stall, bunny shopkeeper, fruit tray on counter), **C Bunny's fruit row** (sunny garden trellis with hanging baskets, bunny gardener). 1322 checks passed, zero errors; shots in `position-r1-shots/`. Awaiting the user's mechanic pick (A/B/C).
- **Pick (user, 2026-12-21):** **C Bunny's fruit row**; fold now on `feat/fold-position` from main line `54ae43d` (port 5308).

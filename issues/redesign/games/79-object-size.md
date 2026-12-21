# Game: Big or small (`object-size`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-object-size` on `prototype/object-size/round-1`.
**Order:** 79 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/object-size/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See one thing. Tap big or small.

## Question

Redesign **Big or small** (`object-size`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `object-size` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/object-size/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-object-size` on branch `prototype/object-size/round-1`, dev port 5353. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/object-size/round-1` (`b26f98f`, pushed; dev port 5353; base `a002c07`). Three mechanics: **A Picture frame pick** (cosy playroom wall, framed `BatchSceneArt` scene, tap Big/Small word under frame), **B Size-lane doors** (sunny garden sign, tall arched Big door vs tiny round Small door; tap the matching door), **C Postcard stamps** (wooden desk postcard, tap Big/Small rubber ink stamp → wax seal stamped on card). 4 demo boards derived from seeded `pickRounds`; shared art only (no new art/messages). 1378 checks passed, zero errors; 19 shots in `object-size-r1-shots/`. Try `http://100.95.171.37:5353/en/play/object-size/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Size-lane doors** from Round 1; fold now.


# Game: Rough or smooth (`rough-smooth`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-rough-smooth` on `prototype/rough-smooth/round-1`.
**Order:** 81 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/rough-smooth/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a surface. Tap rough or smooth.

## Question

Redesign **Rough or smooth** (`rough-smooth`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `rough-smooth` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/rough-smooth/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-rough-smooth` on branch `prototype/rough-smooth/round-1`, dev port 5355. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/rough-smooth/round-1` (`9cd85c7`, pushed; dev port 5355; base `a002c07`). Three mechanics: **A Texture table** (cosy playroom, framed surface card, bumpy cork vs glossy glass mats), **B Sorting baskets** (sunny garden, surface crate, burlap vs porcelain baskets), **C Two-way lever** (gallery wall, gilded frame, two-way needle lever). 4 demo boards (L1 bark, L4 glass, L7 pinecone, L10 marble); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1296 checks passed, zero errors; 19 shots in `rough-smooth-r1-shots/`. Try `http://100.95.171.37:5355/en/play/rough-smooth/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Texture table** from Round 1; fold now.


# Game: Plant or animal (`plant-animal`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-plant-animal` on `prototype/plant-animal/round-1`.
**Order:** 72 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `PlantAnimalArt`; web `src/routes/play/plant-animal/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a living thing. Tap plant or animal.

## Question

Redesign **Plant or animal** (`plant-animal`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `plant-animal` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/plant-animal/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-plant-animal` on branch `prototype/plant-animal/round-1`, dev port 5346. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/plant-animal/round-1` (`043a4c3`, pushed; dev port 5346; base `a002c07`). Three mechanics: **A Garden gate sort** (sunny garden picket fence, Plant/Animal wooden gates), **B Field guide tabs** (naturalist's desk, magnifier on taped card, Plant/Animal index tabs + honey stamp), **C Nature wheel** (radial explorer wheel with Plant/Animal halves, hub subject, swinging needle). 4 demo boards from seeded `pickRounds`; shared `PlantAnimalArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1352 checks passed, zero errors; 19 shots in `plant-animal-r1-shots/`. Try `http://100.95.171.37:5346/en/play/plant-animal/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **C Nature wheel** from Round 1; fold now.


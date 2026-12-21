# Game: Heavy or light (`heavy-light`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-heavy-light` on `prototype/heavy-light/round-1`.
**Order:** 78 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; native `scale`; web `src/routes/play/heavy-light/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Two things on a scale. Tap which is heavier — later, which is lighter.

## Question

Redesign **Heavy or light** (`heavy-light`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `heavy-light` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/heavy-light/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-heavy-light` on branch `prototype/heavy-light/round-1`, dev port 5352. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/heavy-light/round-1` (`68f6c69`, pushed; dev port 5352; base `a002c07`). Three mechanics: **A Bunny's balance meadow** (wooden `ScaleArt` balance; tap object tile matching question, scale tips), **B Seesaw park** (playground seesaw on log pivot; tap seat, plank tilts), **C Parcel sorting dock** (tap object then heavier/lighter crate; two-step). 4 demo boards from seeded `pickRounds` (L1 heavy brick/balloon, L4 heavy shoe/brick, L7 heavy apple/leaf, L10 light rock/shoe); shared `WeightArt`/`ScaleArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1155 checks passed, zero errors; 19 shots in `heavy-light-r1-shots/`. Try `http://100.95.171.37:5352/en/play/heavy-light/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Seesaw park** from Round 1; fold now.


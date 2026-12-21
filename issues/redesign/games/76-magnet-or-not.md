# Game: Magnet or not (`magnet-or-not`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-magnet-or-not` on `prototype/magnet-or-not/round-1`.
**Order:** 76 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/magnet-or-not/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See an object. Tap if a magnet pulls it.

## Question

Redesign **Magnet or not** (`magnet-or-not`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `magnet-or-not` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/magnet-or-not/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-magnet-or-not` on branch `prototype/magnet-or-not/round-1`, dev port 5350. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/magnet-or-not/round-1` (`230a286`, pushed; dev port 5350; base `a002c07`). Three mechanics: **A Magnet lab** (sunny lab bench, glass dish under swinging horseshoe magnet, Magnet / Not magnet pads), **B Sorting bins** (cosy garden shed table, wooden sorting bins with magnet emblems), **C Magnet crane** (building site crane with magnet hook over crate + two chunky levers; Magnet hoists crate). 4 demo boards from seeded `pickRounds`; shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1280 checks passed, zero errors; 19 shots in `magnet-or-not-r1-shots/`. Try `http://100.95.171.37:5350/en/play/magnet-or-not/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **C Magnet crane** from Round 1; fold now.


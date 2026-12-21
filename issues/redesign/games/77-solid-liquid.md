# Game: Solid or liquid (`solid-liquid`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-solid-liquid` on `prototype/solid-liquid/round-1`.
**Order:** 77 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/solid-liquid/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See matter. Tap solid or liquid.

## Question

Redesign **Solid or liquid** (`solid-liquid`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `solid-liquid` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/solid-liquid/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-solid-liquid` on branch `prototype/solid-liquid/round-1`, dev port 5351. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/solid-liquid/round-1` (`cbb5d9a`, pushed; dev port 5351; base `a002c07`). Three mechanics: **A Kitchen sorting bins** (sunny kitchen, wooden solid crate vs glass liquid jar flanking picture card), **B Snow-or-wave dial** (mountain lake two-half dial: snowy half solid, watery half liquid, needle swings), **C Bunny's lab lever** (garden lab specimen window + two-way lever). 4 demo boards from seeded `pickRounds`; shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1341 checks passed, zero errors; 19 shots in `solid-liquid-r1-shots/`. Try `http://100.95.171.37:5351/en/play/solid-liquid/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Kitchen sorting bins** from Round 1; fold now.


# Game: Living or not (`living-nonliving`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-living-nonliving` on `prototype/living-nonliving/round-1`.
**Order:** 75 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/living-nonliving/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a thing. Tap living or not living.

## Question

Redesign **Living or not** (`living-nonliving`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `living-nonliving` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/living-nonliving/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-living-nonliving` on branch `prototype/living-nonliving/round-1`, dev port 5349. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/living-nonliving/round-1` (`ce1971c`, pushed; dev port 5349; base `a002c07`). Three mechanics: **A Sorting baskets** (sunny meadow picnic, framed easel picture + woven living/nonliving baskets), **B Life detector** (Lumi's lab scanner window, swinging gauge needle + two light-up pads), **C Garden gates** (garden fork with bubble picture, dashed paths and two arched gates). 4 demo boards (cat, rock, fish, car); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1584 checks passed, zero errors; 19 shots in `living-nonliving-r1-shots/`. Try `http://100.95.171.37:5349/en/play/living-nonliving/prototype?variant=A|B|C`.
- **Decision (user, 2026-12-21):** does not like the game → **delete Living or not (`living-nonliving`) from Lumi entirely** (like One less / One more): web routes/lib/tests/progress slot/home card/CSS, 6 `living_*` keys ×4 locales, paywall 99→98, iOS game-spec/builder/tests/content pack; keep existing art keys/imagesets per art contract.


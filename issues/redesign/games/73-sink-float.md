# Game: Sink or float (`sink-float`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded C Tap the tank)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-sink-float` on `prototype/sink-float/round-1`.
**Order:** 73 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `SinkFloatTank`; web `src/routes/play/sink-float/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Drop it in water. Tap sink or float.

## Question

Redesign **Sink or float** (`sink-float`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sink-float` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sink-float/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-sink-float` on branch `prototype/sink-float/round-1`, dev port 5347. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/sink-float/round-1` (`4d5d788`, pushed; dev port 5347; base `a002c07`). Three mechanics: **A Pond dock** (sunny pond, shared tank on wooden dock, Sink/Float wooden signs), **B Poolside dial** (poolside cabana, round two-half prediction dial with swinging pointer), **C Tap the tank** (water lab, answer directly on tank zones: waterline band Float / seabed band Sink). 4 demo boards (L1 rock, L4 leaf, L7 coin, L10 boat); shared `SinkFloatTank`/`BunnyFace`/`FruitArt`/`Confetti`. 1345 checks passed, zero errors; 19 shots in `sink-float-r1-shots/`. Try `http://100.95.171.37:5347/en/play/sink-float/prototype?variant=A|B|C`.
- **Note (found during round 1):** pre-existing `src/lib/components/SinkFloatTank.svelte` bug — `class:splash-on` shorthand reads undefined `splash`, throwing `ReferenceError: splash is not defined` when a non-null `result` is passed; breaks the old real page on correct tap. Prototype works around it by toggling tank classes via `$effect`; fix upstream during fold (along with the baseline svelte-check errors in that file).
- **Pick (user, 2026-12-21):** chose **C Tap the tank** from Round 1; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **C Tap the tank** from Round 1 and folded it.
- **Chosen mechanic:** Bunny's water lab (window/sun/cloud, shelf, 3 jars, plant); shared tank with waterline Float band on top and seabed Sink band below; tap the matching tank zone → tank drops/floats/sinks with honey ring/✓ + 6 sparks + bunny hop + `Yes!` + 1040 ms empty-pip hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-sink-float` @ `a208d30`, pushed; cherry-picked onto `feat/game-redesign` as `5d30ba5`):** production page over real rules (`SINK_FLOAT_LEVELS`, `OBJECT_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `sinkfloat_tank_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). **Fixed pre-existing `src/lib/components/SinkFloatTank.svelte` bug** (`class:splash-on` referenced undefined `splash`; now plain `splash-on`), result prop passed normally, tank animates with no `ReferenceError`; this also clears the 2 pre-existing SinkFloatTank svelte-check errors. Overview now realistic `LEVEL_FRUITS` per level; home thumb apple; unused `SinkFloatTank` home import removed. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`sinkfloat_tank_hint`, `sinkfloat_tank_help`), existing `sinkfloat_*` preserved, four locales verified.
- **Verification:** fold smoke **1116 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run + finish copy, hints stage 1/2 + 20 s idle, locales it/ro/de, reduced motion, mobile full tap run, no splash errors); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Tap the tank water-lab scene/engine (tank zones waterline/seabed, drop/float/sink animation, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototype `prototype/sink-float/round-1` (`4d5d788`) remains throwaway history.


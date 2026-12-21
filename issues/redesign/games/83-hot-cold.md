# Game: Hot or cold (`hot-cold`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded B Thermometer weather station)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-hot-cold` on `prototype/hot-cold/round-1`.
**Order:** 83 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `HotColdArt`; web `src/routes/play/hot-cold/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a scene. Tap hot or cold.

## Question

Redesign **Hot or cold** (`hot-cold`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `hot-cold` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/hot-cold/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-hot-cold` on branch `prototype/hot-cold/round-1`, dev port 5357. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/hot-cold/round-1` (`f09df50`, pushed; dev port 5357; base `a002c07`). Three mechanics: **A Hearth & freezer doors** (split kitchen brick oven vs frosty freezer doors), **B Thermometer weather station** (open-sky station, porthole scene card + giant thermometer; tap warm cap/icy bulb, mercury fills), **C Split weather valley** (sunny meadow half vs snowy slope half with signpost scene). 4 demo boards (L1 sun, L4 soup, L7 snow, L10 fridge); shared `HotColdArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1183 checks passed, zero errors; 19 shots in `hot-cold-r1-shots/`. Try `http://100.95.171.37:5357/en/play/hot-cold/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Thermometer weather station** from Round 1; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **B Thermometer weather station** from Round 1 and folded it.
- **Chosen mechanic:** open-sky weather station with circular porthole `HotColdArt` scene, bunny and giant mercury thermometer; tap the hot cap or cold bulb → mercury fills toward that end, honey/green + ✓ + 6 sparks + bunny/porthole hop + `Yes!` + 1040 ms empty-pip hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-hot-cold` @ `d81d66e`, pushed; cherry-picked onto `feat/game-redesign`):** production page over real rules (`HOT_COLD_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `hotcold_thermo_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple; unused `HotColdArt` home import removed. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`hotcold_thermo_hint`, `hotcold_thermo_help`), existing `hotcold_*` preserved, four locales verified.
- **Verification:** fold smoke **511 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run + finish copy, hints stage 1/2 + 20 s idle, locales it/ro/de full runs, reduced motion, mobile full tap run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Thermometer weather station scene/engine (`HotColdArt` porthole + mercury thermometer filling to hot/cold caps, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototype `prototype/hot-cold/round-1` (`f09df50`) remains throwaway history.


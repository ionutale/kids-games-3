# Game: Wet or dry (`wet-dry`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Pond pads)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-wet-dry` on `prototype/wet-dry/round-1`.
**Order:** 82 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `WetDryArt`; web `src/routes/play/wet-dry/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a scene. Tap wet or dry.

## Question

Redesign **Wet or dry** (`wet-dry`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `wet-dry` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/wet-dry/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-wet-dry` on branch `prototype/wet-dry/round-1`, dev port 5356. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/wet-dry/round-1` (`cb5d578`, pushed; dev port 5356; base `a002c07`). Three mechanics: **A Pond pads** (sunny pond, taped scene on easel frame above water-droplet pad and sun pad), **B Clothesline baskets** (breezy garden washing line; scene card above blue wet tub vs wicker dry basket), **C Weather station dial** (cosy console, brass porthole scene, gauge needle + two-ended rocker switch lighting lamps). 4 demo boards (L1 puddle, L4 towel, L7 bath, L10 desert); shared `WetDryArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1358 checks passed, zero errors; 19 shots in `wet-dry-r1-shots/`. Try `http://100.95.171.37:5356/en/play/wet-dry/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Pond pads** from Round 1; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Pond pads** from Round 1 and folded it.
- **Chosen mechanic:** sunny pond with reeds, dragonflies, lilies and ripples, bunny, taped wooden easel frame with `WetDryArt` scene; water-droplet pad and sun pad in shuffled option order; tap a pad → honey ring + frame glow + hop + 6 sparks + bunny hop + `Yes!` + 1040 ms empty-pip hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-wet-dry` @ `6fa7108`, pushed; cherry-picked onto `feat/game-redesign`):** production page over real rules (`WET_DRY_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `wetdry_pond_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple; unused `WetDryArt` home import removed. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`wetdry_pond_hint`, `wetdry_pond_help`), existing `wetdry_*` preserved, four locales verified.
- **Verification:** fold smoke **3961 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 sweep over all 6 scenes + finish copy, hints Help/misses/20 s idle, locales it/ro/de, reduced motion, mobile full tap run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Pond pads scene/engine (pond chrome, taped `WetDryArt` easel, droplet/sun pads, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototype `prototype/wet-dry/round-1` (`cb5d578`) remains throwaway history.


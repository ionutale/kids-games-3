# Game: Recycle sort (`recycle-sort`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-recycle-sort` on `prototype/recycle-sort/round-1`.
**Order:** 95 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `sort`; image via `RecycleArt`; web `src/routes/play/recycle-sort/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See an item. Tap the right bin.

## Question

Redesign **Recycle sort** (`recycle-sort`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `recycle-sort` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/recycle-sort/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-recycle-sort` on branch `prototype/recycle-sort/round-1`, dev port 5384. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/recycle-sort/round-1` (`659fd86`, pushed; dev port 5384; base `4ceac97`). Three mechanics: **A Park sorting station** (sunny park, colour-coded floor bins; lid pops on correct, item drops, bunny hops), **B Conveyor belt sorter** (recycling plant with moving belt, gears, lamps, steam; pull one of three chute levers), **C Bunny's recycling truck** (sunny street, recycling truck + three curbside crates; lid opens, truck lamp flashes). 4 demo boards from seeded `pickRounds`; shared `RecycleArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1340 checks passed, zero errors; 19 shots in `recycle-sort-r1-shots/`. Try `http://100.95.171.37:5384/en/play/recycle-sort/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Park sorting station** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — sorting station iterations (built — awaiting user pick):** `prototype/recycle-sort/round-2` (`1c13ee9`, pushed; dev port 5400; base `11382af`). Three refinements of A Park sorting station: **A Meadow morning tap** (bright morning meadow, sun, picket fence, hills, trees, flowers, butterflies, bunny; direct tap big floor bins or drag item onto a bin), **B Golden hour lift & place** (sunset park, low sun, bunting bulbs, silhouette trees, picnic blanket; tap item to lift then tap bin, or drag straight onto bin), **C Lantern night drag & drop** (twilight park, stars, crescent moon, fireflies, glowing lantern posts, orbiting item ring; drag glowing item into lantern-arch bin or tap-select then tap). 1517 checks passed, zero errors; 23 shots in `recycle-sort-r2-shots/`. Try `http://100.95.171.37:5400/en/play/recycle-sort/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Meadow morning tap** from Round 2 ("A for all"); fold launched on `feat/fold-recycle-sort`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Meadow morning tap** ("A for all") and folded it.
- **Chosen mechanic:** bright morning meadow with sun, picket fence, hills, trees, flowers, butterflies and Bunny; direct tap big floor bins or drag the item onto a bin (ghost, hot bin, Escape cancel); wrong bin coral wobble + 900 ms lock ignoring taps, right bin + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844 with route-scoped compaction and ≥44 px controls.
- **Fold (`feat/fold-recycle-sort` @ `d9acf7d`, pushed; cherry-picked onto `feat/game-redesign` @ `f1daaff`):** production sort page rebuilt over real rules (`RECYCLE_LEVELS`, `pickRounds`, `ITEM_BIN`, 10 levels × 3 rounds; `src/lib/recycle-sort.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `RecycleArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`recycle_meadow_hint`, `recycle_meadow_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **802 checks**, zero errors, 8 shots in `recycle-sort-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local rootDirs override).
- **iOS impact:** rules/data model unchanged (`sort`); later iOS batch port can mirror Meadow morning tap using existing `RecycleArt`/imagesets and route the 2 new localized strings. Prototypes `round-1` (`659fd86`) and `round-2` (`1c13ee9`) remain throwaway history.

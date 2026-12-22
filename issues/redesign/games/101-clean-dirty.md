# Game: Clean or dirty (`clean-dirty`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-clean-dirty` on `prototype/clean-dirty/round-1`.
**Order:** 101 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/clean-dirty/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See a plate or shirt. Tap clean or dirty.

## Question

Redesign **Clean or dirty** (`clean-dirty`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `clean-dirty` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/clean-dirty/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-clean-dirty` on branch `prototype/clean-dirty/round-1`, dev port 5390. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/clean-dirty/round-1` (`641a39a`, pushed; dev port 5390; base `4ceac97`). Three mechanics: **A Wash-day baskets** (sunny yard clothesline + wooden bench; tap sparkling clean basket or muddy dirty basket), **B Kitchen sink dial** (tiled kitchen sink basin with bubbles; tap clean/dirty half of two-half dial), **C Inspector Bunny's stamps** (detective desk with magnifying lens over polaroid; slam matching ink stamp, lens turns green). 4 demo boards (messy-plate→dirty, clean-shirt→clean, stain→dirty, soap→clean); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1225 checks passed, zero errors; 19 shots in `clean-dirty-r1-shots/`. Try `http://100.95.171.37:5390/en/play/clean-dirty/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Wash-day baskets** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — wash-day iterations (built — awaiting user pick):** `prototype/clean-dirty/round-2` (`727af67`, pushed; dev port 5406; base `11382af`). Three refinements of A Wash-day baskets: **A Golden-morning yard** (sunlit yard, glowing sun/clouds/hills/picket fence, 4 swaying linens + pegs, flowers, butterflies, soap bucket, wooden bench; tap or drag picture card onto a wicker basket with ghost/drop-ring/snap-back), **B Golden-hour laundry line** (sunset dusk, low sun, stars, lanterns on ropes, hanging cloths, fireflies; drag/carry lights up and swings hovering hanging basket on lit rail), **C Rainy-day porch sorting** (covered porch in rain, rain layers, puddle/ripples, roof drips, lantern, drying rack towels, boots, awning beam; tap, drop onto basket, or swipe left/right ≥56 px). 1304 checks passed, zero errors; 22 shots in `clean-dirty-r2-shots/`. Try `http://100.95.171.37:5406/en/play/clean-dirty/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Golden-morning yard** from Round 2 ("A for all"); fold launched on `feat/fold-clean-dirty`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Golden-morning yard** ("A for all") and folded it.
- **Chosen mechanic:** sunlit yard with glowing sun/clouds/hills, picket fence, 4 swaying linens on pegs, flowers, butterflies, soap bucket, wooden bench, Bunny, picture card and wicker Clean/Dirty baskets; tap a basket or drag the picture card onto one (ghost, drop ring, snap-back, Escape cancel); wrong basket coral wobble + 900 ms lock ignoring taps, right basket + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-clean-dirty` @ `0b518c4`, pushed; cherry-picked onto `feat/game-redesign` @ `11215e5`):** production page rebuilt over real rules (`CLEAN_DIRTY_LEVELS`, `pickRounds`, `SCENE_ANSWER`, 10 levels × 3 rounds; `src/lib/clean-dirty.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `BatchSceneArt` → `CleanDirtyArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`cleandirty_yard_hint`, `cleandirty_yard_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **245 checks**, zero errors, 8 shots in `clean-dirty-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local rootDirs override).
- **iOS impact:** rules/payload unchanged (`choice`); iOS content/voice sync picks up the 2 new localized strings; no new payload/scene/art changes. Prototypes `round-1` (`641a39a`) and `round-2` (`727af67`) remain throwaway history.

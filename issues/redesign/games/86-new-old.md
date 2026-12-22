# Game: New or old (`new-old`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-new-old` on `prototype/new-old/round-1`.
**Order:** 86 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/new-old/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a thing. Tap new or old.

## Question

Redesign **New or old** (`new-old`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `new-old` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/new-old/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-new-old` on branch `prototype/new-old/round-1`, dev port 5375. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/new-old/round-1` (`c1d0f52`, pushed; dev port 5375; base `4ceac97`). Three mechanics: **A Toy shop window** (sunny shop, striped awning, glass display window/pedestal, bunny shopkeeper; tap hanging New/Old price tags), **B Conveyor sorting bins** (sorting room belt/rollers/gears; tap honey New or dusty blue Old crate and the toy slides toward it), **C Repair bench stamps** (cozy workbench pegboard/desk lamp/taped inspection card; press New/Old rubber stamp leaving ink label). 4 demo boards (shiny-shoe/new, worn-shoe/old, fresh-book/new, faded-toy/old); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1317 checks passed, zero errors; 19 shots in `new-old-r1-shots/`. Try `http://100.95.171.37:5375/en/play/new-old/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Toy shop window** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — shop window iterations (built — awaiting user pick):** `prototype/new-old/round-2` (`abca754`, pushed; dev port 5391; base `11382af`). Three refinements of A Toy shop window: **A Sunny storefront** (morning layered shop, striped awning/valance, clouds, hanging sign, apron bunny, pendant lamp, pedestal, bushes, cobbles; drag hanging New/Old price tag onto shop window — lift, honey drop ring, toy shrinks — or tap), **B Golden-hour display** (sunset, string lights, rooftop silhouettes, glowing sign, spotlight/velvet window, wooden counter + two trays; drag toy out of window onto New/Old tray or tap tray), **C Starlight marquee** (night, 12 stars, crescent moon, skyline, theatre pelmet, 16 chase-lit marquee bulbs, curtains, brass rail; pull New/Old cord tag down 44 px with live meter or tap). 4284 checks passed, zero errors; 23 shots in `new-old-r2-shots/`. Try `http://100.95.171.37:5391/en/play/new-old/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny storefront** from Round 2 ("A for all"); fold launched on `feat/fold-new-old`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunny storefront** ("A for all") and folded it.
- **Chosen mechanic:** morning layered shop with striped awning/valance, clouds, hanging sign, apron bunny, pendant lamp, pedestal, bushes and cobbles; drag a hanging New/Old price tag onto the shop window (lift, honey drop ring, toy shrinks, calm drop-away, Escape cancel) or tap; wrong pick coral wobble + 900 ms lock ignoring taps, right pick + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels (L10 finish); reduced motion, mobile 390×844.
- **Fold (`feat/fold-new-old` @ `ba034e9`, pushed; cherry-picked onto `feat/game-redesign` @ `96e8f91`):** production page rebuilt over real rules (`NEW_OLD_LEVELS`, `pickRounds`, 10 levels × 3 rounds; `src/lib/new-old.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `BatchSceneArt` → `NewOldArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`newold_shop_hint`, `newold_shop_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **393 checks**, zero errors, 8 shots in `new-old-fold-shots/`; `vitest` 101/259 (with `--maxWorkers=2` under parallel load); `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Sunny storefront scene/engine (drag tag → window or tap, holds/locks/reduced motion, apple+watermelon win card) and the 2 new localized strings. Prototypes `round-1` (`c1d0f52`) and `round-2` (`abca754`) remain throwaway history.

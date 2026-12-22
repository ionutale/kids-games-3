# Game: Day jobs (`day-jobs`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-day-jobs` on `prototype/day-jobs/round-1`.
**Order:** 94 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `DayJobsArt`; web `src/routes/play/day-jobs/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See who needs help. Tap the helper.

## Question

Redesign **Day jobs** (`day-jobs`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `day-jobs` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/day-jobs/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-day-jobs` on branch `prototype/day-jobs/round-1`, dev port 5383. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/day-jobs/round-1` (`d93209f`, pushed; dev port 5383; base `4ceac97`). Three mechanics: **A Helper board** (sunny help station, cork board, scene frame above wooden badge rail), **B Helper delivery** (sunny street; drag helper token onto drop pad or tap token), **C Helper ring** (garden ring, honey medallion with helper badges on dashed orbit). 4 demo boards (book→teacher, crops→farmer, bricks→builder, fire→firefighter; 2–5 options); shared `DayJobsArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1164 checks passed, zero errors; 19 shots in `day-jobs-r1-shots/`. Try `http://100.95.171.37:5383/en/play/day-jobs/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Helper board** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — helper board iterations (built — awaiting user pick):** `prototype/day-jobs/round-2` (`3e89d15`, pushed; dev port 5399; base `11382af`). Three refinements of A Helper board: **A Sunny cork station** (layered cork pinboard, window/sunbeams/dust motes, bunting, shelf plant + pencil jar, Bunny supervisor; tap OR drag wax-seal badge onto pinned frame, hot ring/ghost/cancel; honey ring + 6 sparks + ✓ + glass sheen + bunny hop), **B Twilight lantern board** (dusk indigo board, moon, stars, lanterns, string lights, fireflies, brass rail; tap-only glowing lantern tags, amber halo glow), **C Paper-pop garden stage** (pinwheel sun, paper clouds/hills, butterflies, pop-up scene stage, felt clothesline stitched peg buttons; tap OR drag felt button onto stage, pop bounce). 1203 checks passed, zero errors; 21 shots in `day-jobs-r2-shots/`. Try `http://100.95.171.37:5399/en/play/day-jobs/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny cork station** from Round 2 ("A for all"); fold launched on `feat/fold-day-jobs`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunny cork station** ("A for all") and folded it.
- **Chosen mechanic:** layered cork pinboard with window/sunbeams/dust motes, bunting, shelf plant + pencil jar and Bunny supervisor; tap a helper wax-seal badge or drag it onto the pinned scene frame (ghost, hot ring, Escape/pointercancel cancel); wrong pick coral wobble + 900 ms lock ignoring taps, right pick honey ring + glass sheen + bunny hop + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-day-jobs` @ `75500c1`, pushed; cherry-picked onto `feat/game-redesign` @ `08a7e4c`):** production page rebuilt over real rules (`DAY_JOBS_LEVELS`, `pickRounds`, `SCENE_JOB`, 10 levels × 3 rounds; `src/lib/day-jobs.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `DayJobsArt`, `BunnyFace`, `FruitArt`, `Confetti`); prototype-only dev chrome dropped.
- **Copy:** +2 keys/locale (`dayjobs_board_help` stage-1 help, `dayjobs_helper` helper pill), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **2625 checks**, zero errors, 8 shots in `day-jobs-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local rootDirs override).
- **iOS impact:** no new art keys/payload/scene changes (`choice`); iOS sync picks up the 2 localized strings; existing `day-jobs` builder unchanged. Prototypes `round-1` (`d93209f`) and `round-2` (`3e89d15`) remain throwaway history.

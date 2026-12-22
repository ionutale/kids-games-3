# Game: Stop or go (`stop-go`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-stop-go` on `prototype/stop-go/round-1`.
**Order:** 98 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/stop-go/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See a light or sign. Tap stop or go.

## Question

Redesign **Stop or go** (`stop-go`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `stop-go` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/stop-go/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-stop-go` on branch `prototype/stop-go/round-1`, dev port 5387. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/stop-go/round-1` (`2cf0b33`, pushed; dev port 5387; base `4ceac97`). Three mechanics: **A Crosswalk signal** (sunny street corner, signal pole, zebra crossing, wooden scene board; tap Stop/Go button, matching lamp lights), **B Gate control booth** (rail-crossing booth, monitor, desk levers; barrier opens for go), **C Bunny's crossing paddles** (school crossing with capped bunny and round Stop/Go paddles; beacon glows). 4 demo boards (red-light→stop, walk→go, closed-gate→stop, open-gate→go); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1290 checks passed, zero errors; 19 shots in `stop-go-r1-shots/`. Try `http://100.95.171.37:5387/en/play/stop-go/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Crosswalk signal** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — crosswalk signal iterations (built — awaiting user pick):** `prototype/stop-go/round-2` (`ec423a2`, pushed; dev port 5403; base `11382af`). Three refinements of A Crosswalk signal: **A Morning tap signal** (bright sunlit corner, pulsing sun/clouds/birds/pastel skyline/trees/lamp posts/6 zebra stripes/3-lamp signal pole + wooden bulb-framed scene board; giant tactile Stop/Go buttons), **B Neon night drag** (rainy neon night, moon/stars/lit windows/neon signs/raindrops/puddles/umbrella bunny; drag Stop/Go token onto signal-pole drop zone or tap, 8 px threshold, ghost, ring, cancel), **C Sunset storybook signal** (golden-hour paper-cut corner, low sun, string lights, LumiSun tag, tall arched Stop/Go kerb cards that lift on hover). 1697 checks passed, zero errors; 21 shots in `stop-go-r2-shots/`. Try `http://100.95.171.37:5403/en/play/stop-go/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Morning tap signal** from Round 2 ("A for all"); fold launched on `feat/fold-stop-go`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Morning tap signal** ("A for all") and folded it.
- **Chosen mechanic:** sunlit corner with pulsing sun, clouds, birds, hills, pastel skyline, trees, lamp posts, zebra stripes, 3-lamp signal pole, 6-bulb wooden scene board and Bunny; giant tactile Stop/Go buttons with icons; wrong tap coral wobble + 900 ms lock ignoring taps, right tap + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels (L10 finish); reduced motion, mobile 390×844.
- **Fold (`feat/fold-stop-go` @ `42ab901`, pushed; cherry-picked onto `feat/game-redesign` @ `eaf321c`):** production page rebuilt over real rules (`STOP_GO_LEVELS`, `pickRounds`, `SCENE_ANSWER`, 10 levels × 3 rounds; `src/lib/stop-go.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `BatchSceneArt` → `StopGoArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`stopgo_signal_hint`, `stopgo_signal_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **2428 checks**, zero errors, 8 shots in `stop-go-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local rootDirs override).
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port can mirror the sunlit signal corner using existing `StopGoArt`/imagesets and add `stopgo_signal_hint`/`stopgo_signal_help` copy (voice manifest review optional). Prototypes `round-1` (`2cf0b33`) and `round-2` (`ec423a2`) remain throwaway history.

# Game: Morning or evening (`morning-evening`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-morning-evening` on `prototype/morning-evening/round-1`.
**Order:** 100 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/morning-evening/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See a routine. Tap morning or evening.

## Question

Redesign **Morning or evening** (`morning-evening`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `morning-evening` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/morning-evening/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-morning-evening` on branch `prototype/morning-evening/round-1`, dev port 5389. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/morning-evening/round-1` (`8d6c36d`, pushed; dev port 5389; base `4ceac97`). Three mechanics: **A Sorting trays** (sunny kitchen table, routine card on easel dropped into sunrise Morning / twilight Evening felt trays), **B Routine clock dial** (playroom wall clock with routine window and hour buttons at 9 and 3; hand swings), **C Day path** (meadow signpost with routine card above dashed trail between sunrise hill stop and twilight moon stop; bunny walks path). 4 demo boards (sunrise, breakfast, pajamas, sunset); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1352 checks passed, zero errors; 19 shots in `morning-evening-r1-shots/`. Try `http://100.95.171.37:5389/en/play/morning-evening/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Sorting trays** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — sorting tray iterations (built — awaiting user pick):** `prototype/morning-evening/round-2` (`40a9a23`, pushed; dev port 5405; base `11382af`). Three refinements of A Sorting trays, all drag AND tap: **A Sunny kitchen toss** (golden-morning kitchen, 4-pane window, bunting, shelf, pendant lamp, gingham tablecloth, mug/jam/cookies, bunny; easel polaroid card tucks toward honey sunrise / indigo twilight felt trays), **B Twilight lantern picnic** (dusk terrace, stars, crescent moon, sunset glow, string lights, paper lanterns, hills, woven blanket, fireflies; glowing lantern card arcs onto apricot / moonlit-indigo woven picnic mats), **C Playroom posting boxes** (bright craft room, dotted wall, porthole window, garland, corkboard, toy shelf; clipboard card posts into butter-yellow / deep-teal wooden posting boxes with slots, pennant pop). 1293 checks passed, zero errors; 25 shots in `morning-evening-r2-shots/`. Try `http://100.95.171.37:5405/en/play/morning-evening/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny kitchen toss** from Round 2 ("A for all"); fold launched on `feat/fold-morning-evening`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunny kitchen toss** ("A for all") and folded it.
- **Chosen mechanic:** golden-morning kitchen with 4-pane window, bunting, shelf, pendant lamp, gingham tablecloth, mug/jam/cookies and Bunny; easel polaroid card tucks toward honey Sunrise / indigo Twilight felt trays by drag or tap (hover/hot highlight, Escape cancel, snap-back); wrong tray coral wobble + 900 ms lock ignoring taps, right tray + green ✓ + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-morning-evening` @ `6a866a3`, pushed; cherry-picked onto `feat/game-redesign` @ `bfc2696`):** production page rebuilt over real rules (`MORNING_EVENING_LEVELS`, `pickRounds`, `SCENE_ANSWER`, 10 levels × 3 rounds; `src/lib/morning-evening.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `BatchSceneArt` → `MorningEveningArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`morneve_tray_hint`, `morneve_tray_help`), 999 → 1001 keys/locale, identical four locales; existing `morneve_hint` kept.
- **Verification:** fold smoke **893 checks**, zero errors, 8 shots in `morning-evening-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local rootDirs override).
- **iOS impact:** none structural — same `choice` kind, 6 scene keys, payload shape and art assets; if iOS reuses the helper/hint copy, sync the 2 new localized strings. Prototypes `round-1` (`8d6c36d`) and `round-2` (`40a9a23`) remain throwaway history.

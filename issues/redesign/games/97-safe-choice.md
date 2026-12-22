# Game: Safe or not (`safe-choice`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-safe-choice` on `prototype/safe-choice/round-1`.
**Order:** 97 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `SafeChoiceArt`; web `src/routes/play/safe-choice/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See a street scene. Tap safe or not safe.

## Question

Redesign **Safe or not** (`safe-choice`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `safe-choice` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/safe-choice/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-safe-choice` on branch `prototype/safe-choice/round-1`, dev port 5386. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/safe-choice/round-1` (`461eccd`, pushed; dev port 5386; base `4ceac97`). Three mechanics: **A Crossing guard signs** (sunny kerb, zebra crossing, crossing lamp, bunny; green Safe / coral Not safe road signs), **B Safety lanes** (street fork with green/coral lanes; scene card scoots down chosen lane), **C Traffic light verdict** (street corner with viewing hood and tall two-lamp signal housing). 4 demo boards (crosswalk→safe, mid-street→unsafe, no-helmet→unsafe, hand-adult→safe); shared `SafeChoiceArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1255 checks passed, zero errors; 19 shots in `safe-choice-r1-shots/`. Try `http://100.95.171.37:5386/en/play/safe-choice/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Crossing guard signs** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — crossing guard iterations (built — awaiting user pick):** `prototype/safe-choice/round-2` (`7e0bf0e`, pushed; dev port 5402; base `11382af`). Three refinements of A Crossing guard signs: **A Sunny crossing drop** (morning kerb, LumiSun, bunting, hills/houses, picket fence, zebra, flowers, butterfly, crossing lamp; drag a road sign onto glowing kerb socket — hover/lift/cancel — or tap it), **B Golden-hour sticker album** (sunset scrapbook, low sun, string lights, lit windows, die-cut sticker signs with peel/tape; drag taped street photo onto Safe/Not safe sign or tap), **C Moonlight glow signs** (starry night, crescent moon, fireflies, light cone, glowing lightbox frame, neon sign boards on posts; drag a sign up its post past 30 px tick or tap). 1340 checks passed, zero errors; 22 shots in `safe-choice-r2-shots/`. Try `http://100.95.171.37:5402/en/play/safe-choice/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny crossing drop** from Round 2 ("A for all"); fold launched on `feat/fold-safe-choice`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunny crossing drop** ("A for all") and folded it.
- **Chosen mechanic:** sunny morning kerb with LumiSun, bunting, hills/houses, picket fence, zebra, flowers, butterfly and crossing lamp; drag a road sign onto the glowing kerb socket (hover/lift/ghost/cancel/Escape) or tap; wrong sign coral wobble + 900 ms lock ignoring taps, right sign honey ring + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844 with ≥44 px controls.
- **Fold (`feat/fold-safe-choice` @ `aa411d5`, pushed; cherry-picked onto `feat/game-redesign` @ `cfb594a`):** production page rebuilt over real rules (`SAFE_CHOICE_LEVELS`, `pickRounds`, `SCENE_ANSWER`, 10 levels × 3 rounds; `src/lib/safe-choice.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `SafeChoiceArt`, `LumiSun`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`safe_crossing_hint`, `safe_crossing_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **3221 checks**, zero errors, 8 shots in `safe-choice-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local `$app` overlay).
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port can mirror Sunny crossing drop using existing `SafeChoiceArt`/imagesets and add the 2 new helper/hint strings; no new payload kind required. Prototypes `round-1` (`461eccd`) and `round-2` (`7e0bf0e`) remain throwaway history.

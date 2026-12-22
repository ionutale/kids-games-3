# Game: Push or pull (`push-pull`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-push-pull` on `prototype/push-pull/round-1`.
**Order:** 87 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/push-pull/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a motion. Tap push or pull.

## Question

Redesign **Push or pull** (`push-pull`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `push-pull` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/push-pull/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-push-pull` on branch `prototype/push-pull/round-1`, dev port 5376. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/push-pull/round-1` (`3594dc9`, pushed; dev port 5376; base `4ceac97`). Three mechanics: **A Doorway signs** (sunny porch, magic doorway frame with `BatchSceneArt`, wooden Push/Pull plates), **B Workshop lever** (mint toy workshop with projector screen + chunky two-ended lever), **C Away-or-closer lane** (starry lavender lane where the picture card moves away for Push or closer for Pull when tapping arrow pads). 4 demo boards (L1 pull-door, L4 push-swing, L7 pull-rope, L10 push-cart); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1366 checks passed, zero errors; 19 shots in `push-pull-r1-shots/`. Try `http://100.95.171.37:5376/en/play/push-pull/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Doorway signs** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — doorway iterations (built — awaiting user pick):** `prototype/push-pull/round-2` (`99534c2`, pushed; dev port 5392; base `11382af`). Three refinements of A Doorway signs: **A Sunny porch doorway** (bright morning porch: awning, sun rays, birds, fence, cottage window/flower box, plant, doormat, brass crest; drag wooden Push/Pull plate onto magic doorway — 24 px threshold, ghost, drop highlight — or tap), **B Sunset lantern doorway** (golden-hour porch, setting sun, stars, fireflies, paper lanterns, pines, lit window, arched fanlight portal; slide big brass door bolt left/right or tap a side), **C Moonlit step doorway** (night porch, moon, shooting star, fireflies, string lights, fairy lights round frame, post lamp; press and slide across two glowing step pads or tap a pad). 1390 checks passed, zero errors; 22 shots in `push-pull-r2-shots/`. Try `http://100.95.171.37:5392/en/play/push-pull/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny porch doorway** from Round 2 ("A for all"); fold launched on `feat/fold-push-pull`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunny porch doorway** ("A for all") and folded it.
- **Chosen mechanic:** bright morning porch with awning, sun rays, birds, fence, cottage window/flower box, plant, doormat and brass crest around the `BatchSceneArt` doorway picture; wooden Push/Pull sign plates; drag a plate onto the magic doorway (24 px threshold, ghost, honey drop highlight, Escape cancel with trailing-click suppression) or tap; wrong pick coral wobble + 900 ms lock ignoring taps, right pick + 6 sparks + bunny hop + doorway glow + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-push-pull` @ `5c2ca6e`, pushed; cherry-picked onto `feat/game-redesign` @ `e2e8312`):** production page rebuilt over real rules (`PUSH_PULL_LEVELS`, `pickRounds`, `SCENE_ANSWER`, 10 levels × 3 rounds; `src/lib/push-pull.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `BatchSceneArt` → `PushPullArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`pushpull_porch_hint`, `pushpull_porch_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **976 checks**, zero errors, 8 shots in `push-pull-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local `$app` symlink farm).
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port can mirror Sunny porch doorway using existing `PushPullArt`/imagesets and route the 2 new helper/hint strings; drag is web-only with tap fallback. Prototypes `round-1` (`3594dc9`) and `round-2` (`99534c2`) remain throwaway history.

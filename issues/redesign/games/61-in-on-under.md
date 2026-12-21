# Game: In, on, under (`in-on-under`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Sunny breakfast kitchen)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-in-on-under` on `prototype/in-on-under/round-1`.
**Order:** 61 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/in-on-under/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See where it is. Tap in, on, or under.

## Question

Redesign **In, on, under** (`in-on-under`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `in-on-under` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/in-on-under/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-in-on-under` on branch `prototype/in-on-under/round-1`, dev port 5315. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/in-on-under/round-1` (`f891a45`, pushed; dev port 5315; base `b498a45`). Three mechanics: **A Playroom word cards** (sunny playroom, framed round scene via `BatchSceneArt`, tap the matching word card), **B Bunny's kitchen places** (tiled kitchen bunny chef, recipe-card scene, tap the place spot pot/table/stool), **C Bunny's bubble pond** (pond garden bunny keeper, lily-pad scene, pop the floating word bubble). 1363 checks passed, zero errors; 19 shots in `in-on-under-r1-shots/`. Try `http://100.95.171.37:5315/en/play/in-on-under/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Bunny's kitchen places** from the Round-1 mechanics, and asked for **massive improvements** → Round 2 interaction + sticker/UI iterations started.
- **Round 2 — kitchen place interaction + sticker/UI iterations (built — awaiting user pick):** `prototype/in-on-under/round-2` (`4c97bf9`, pushed; dev port 5335; base `0941c0a`). Three massive upgrades of B Bunny's kitchen places (pot = in, table = on, stool = under; only allowed places show): **A Sunny breakfast kitchen** (morning light, blue gingham valance/drapes, sky window, copper pans, shelf jars + herb pot, steaming kettle; drag dish plate to a place mat or tap a mat), **B Golden hour bistro** (sunset arched window, pendant lamps, terracotta tiles, garlic braid, candle + kettle; brass cloche domes — pull a cloche up ≥26 px to lift or tap it), **C Twilight storybook kitchen** (night window with crescent moon + stars, 8-bulb string lights, glowing jars, braided rug, fireflies; lantern tokens — drag onto recipe-card slot or tap). 1705 checks passed, zero errors; 22 shots in `in-on-under-r2-shots/`. Try `http://100.95.171.37:5335/en/play/in-on-under/prototype?variant=A|B|C`.
- **Round 2 pick (user, 2026-12-21):** chose **A Sunny breakfast kitchen** (`prototype/in-on-under/round-2` `4c97bf9`) and folded it.

## Resolution

- **Verdict (user, 2026-12-21):** chose **B Bunny's kitchen places** in Round 1, asked for **massive improvements**, then chose **A Sunny breakfast kitchen** from Round 2 and folded it.
- **Chosen mechanic:** sunny morning kitchen with blue gingham valance/drapes, sky window with sun/clouds/daisies, hanging copper pans, shelf jars + herb pot, steaming kettle and bunny chef; round's `BatchSceneArt` on a review card; pot (in) / table (on) / under stool place mats; drag the dish onto a mat (ghost/hover/cancel) OR tap a mat; right → honey/green glow, dish flies to mat, 6 sparks, bunny hop, `Yes!`, 1040 ms empty-pip hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-in-on-under` @ `2e903dd`, pushed; cherry-picked onto `feat/game-redesign` as `4b9c665`):** production page rebuilt over real rules (`IN_ON_UNDER_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `inou_kitchen_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit incl. 3-mat level 5, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple (BatchSceneArt still used by other cards). Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`inou_kitchen_hint`, `inou_kitchen_help`; 967 → 969 at fold), existing `inonunder_*` preserved, four locales verified.
- **Verification:** fold smoke **2667 checks**, zero errors (home/overview, L1 drag cancel + wrong-lock probe + right drag + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run + finish copy, hints stage 1/2 + 20 s idle, locales it/ro/de full runs, reduced motion, mobile tap run + L5 fit); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Sunny breakfast kitchen scene/engine (`BatchSceneArt` on review card, pot/table/stool place mats, drag/tap dish, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototypes `prototype/in-on-under/round-1` (`f891a45`) and `round-2` (`4c97bf9`) remain throwaway history.


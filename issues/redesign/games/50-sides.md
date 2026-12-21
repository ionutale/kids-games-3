# Game: How many sides? (`sides`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Logic ticket runs in the same lane.
**Status:** closed (folded A Shape garden)
**Parallel lane:** round 1 starting 2026-12-20 with sides; rolled into the freed Make 10 fold lane alongside 36–49 round 1.
**Order:** 50 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `shapeGroup`; web `src/routes/play/sides/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See a shape. Tap how many sides it has.

## Question

Redesign **How many sides?** (`sides`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sides` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sides/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/sides/round-1` (`97f03fe`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Shape garden / Geoboard workshop / Shape-bot scanner. localized `sides_prompt`; shape via existing `SidesArt`; tap the number of sides; on right honey side-markers appear one per side and the shape glows green. Verified end-to-end (**1316 checks**, zero page/console errors, zero bad responses, screenshots in `sides-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **A Shape garden** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **A Shape garden** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** sunny garden with flowers/butterflies, bunny gardener + watering can, big shape card via `SidesArt`, wooden flower-pot number options; tap the right number → honey side markers appear one per side (120 ms stagger), shape frame greens with happy face + 6 sparks + bunny hop, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-sides` @ `2c361c3`, pushed; cherry-picked onto `feat/game-redesign` as `ac31de9`):** production page `src/routes/play/sides/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `sides_garden_hint` / `sides_garden_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`sides_garden_hint` / `sides_garden_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **595 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). inline `sideMarkerGeometry`; reduced motion keeps markers static; L10 tight neighbour options.
- **iOS impact:** rules/payload unchanged for `sides`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`sides_garden_hint` / `sides_garden_help`). Prototype `prototype/sides/round-1` (`97f03fe`) remains throwaway history.

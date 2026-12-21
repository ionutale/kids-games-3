# Game: Shape pattern (`shape-pattern`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** closed (folded C Pattern bead string)
**Parallel lane:** round 1 starting 2026-12-20 with shape-pattern; rolled into the lane freed by word-length round 1 alongside 36–50 round 1.
**Order:** 51 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `pattern`; web `src/routes/play/shape-pattern/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Shapes in a row. Tap the shape that comes next.

## Question

Redesign **Shape pattern** (`shape-pattern`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `shape-pattern` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/shape-pattern/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/shape-pattern/round-1` (`af1e3d6`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Pattern train / Shape caterpillar / Pattern bead string. localized `shp_prompt`; shapes via existing `ShapeArt`; shown pattern row with empty `?` slot; tap the shape that continues the pattern. Verified end-to-end (**1092 checks**, zero page/console errors, zero bad responses, screenshots in `shape-pattern-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **C Pattern bead string** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **C Pattern bead string** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** sunny craft table with curved bead string, spool and bunny in craft apron; shown shapes via `ShapeArt` yellow + empty `?` bead; tap the next shape bead → snaps onto string green + glow, 6 sparks + bunny hop, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-shape-pattern` @ `2d3394b`, pushed; cherry-picked onto `feat/game-redesign` as `6b89098`):** production page `src/routes/play/shape-pattern/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `shp_bead_hint` / `shp_bead_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`shp_bead_hint` / `shp_bead_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **4171 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). dense level 8 (6 shown + ? + 3 options) fits mobile; real `pickShapeRounds`; 5 yellow ShapeArt assets.
- **iOS impact:** rules/payload unchanged for `shape-pattern`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`shp_bead_hint` / `shp_bead_help`). Prototype `prototype/shape-pattern/round-1` (`af1e3d6`) remains throwaway history.

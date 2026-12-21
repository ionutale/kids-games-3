# Game: Odd one out (`odd-one`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters/Logic tickets run in the same lane.
**Status:** closed (folded B Toy shelf)
**Parallel lane:** round 1 starting 2026-12-20 with odd-one; rolled into the freed Read the word fold lane alongside 36–48 round 1 and 31 fold.
**Order:** 49 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/odd-one/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Four pictures. Tap the one that is different.

## Question

Redesign **Odd one out** (`odd-one`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `odd-one` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/odd-one/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/odd-one/round-1` (`7978cf6`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Odd-one picnic / Toy shelf / Detective magnifier. localized `odd_prompt`; four pictures via FruitArt/ShapeArt/BunnyFace; tap the one that is different (3 same glow honey). Verified end-to-end (**1283 checks**, zero page/console errors, zero bad responses, screenshots in `odd-one-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **B Toy shelf** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **B Toy shelf** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** sunny playroom shelf with toy/plant/rug and bunny; four picture tiles via real art per kind (fruit/shape/color/feeling); tap the odd tile → odd greens/lifts, 3 same get honey ring, 6 sparks + bunny hop, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-odd-one` @ `3d010cc`, pushed; cherry-picked onto `feat/game-redesign` as `04d36b6`):** production page `src/routes/play/odd-one/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `odd_shelf_hint` / `odd_shelf_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`odd_shelf_hint` / `odd_shelf_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **1688 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). 2×2 mobile grid; all 4 kinds covered across levels; L10 full run.
- **iOS impact:** rules/payload unchanged for `odd-one`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`odd_shelf_hint` / `odd_shelf_help`). Prototype `prototype/odd-one/round-1` (`7978cf6`) remains throwaway history.

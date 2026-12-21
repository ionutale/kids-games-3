# Game: A, B, C (`abc-order`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** closed (folded B Bunny's chalkboard row)
**Parallel lane:** round 1 starting 2026-12-20 with abc-order; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 36 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `letterRow`; web `src/routes/play/abc-order/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** Letters in a row. Tap the letter that comes next.

## Question

Redesign **A, B, C** (`abc-order`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `abc-order` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/abc-order/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/abc-order/round-1` (`da2efa7`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Alphabet train / Bunny's chalkboard row / Alphabet caterpillar. localized `abc_prompt` + `abc_hint`; alphabet train fills a dashed wagon, chalkboard row flies card into chalk gap, caterpillar fills next segment; shaped cards, shared BunnyFace/FruitArt. Verified end-to-end (**1294 checks**, zero page/console errors, zero bad responses, screenshots in `abc-order-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **B Bunny's chalkboard row** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **B Bunny's chalkboard row** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** sunny classroom with chalkboard, bunny teacher, easel and chalk-card options; tap the next letter card → fills the chalk gap green with 6 sparks + bunny hop, 1040 ms empty-pip hold, 900 ms coral lock.
- **Fold (`feat/fold-abc-order` @ `8e71626`, pushed; cherry-picked onto `feat/game-redesign` as `1241280`):** production page `src/routes/play/abc-order/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `abc_chalk_hint` / `abc_chalk_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`abc_chalk_hint` / `abc_chalk_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **1881 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). L10 uses 5 rounds with 4 shown/4 options and upper casing (`pickRounds` real rounds), lowercase L9 sanity, tiles 53×62 px on mobile.
- **iOS impact:** rules/payload unchanged for `abc-order`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`abc_chalk_hint` / `abc_chalk_help`). Prototype `prototype/abc-order/round-1` (`da2efa7`) remains throwaway history.

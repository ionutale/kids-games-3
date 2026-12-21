# Game: Word or picture (`word-or-picture`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** closed (folded A Storybook match)
**Parallel lane:** round 1 starting 2026-12-20 with word-or-picture; rolled into the freed Money coins fold lane alongside 36–45 round 1 and 31–33/35 folds.
**Order:** 46 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `wordOrPicture`; web `src/routes/play/word-or-picture/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** Match the word to the picture — or the picture to the word.

## Question

Redesign **Word or picture** (`word-or-picture`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `word-or-picture` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/word-or-picture/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/word-or-picture/round-1` (`408fd6d`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Storybook match / Market word baskets / Word-bot matcher. localized `wop_prompt_word`/`wop_prompt_pic`; tap matching picture/word card (both modes), honey pair link + green ring. Verified end-to-end (**1415 checks**, zero page/console errors, zero bad responses, screenshots in `word-or-picture-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **A Storybook match** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **A Storybook match** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** cozy reading nook table with window, plant, bookshelf, rug and bunny reader; open book left page shows word or picture, right page option cards; tap the match → honey link joins both cards, cards green + 6 sparks + bunny hop, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-word-or-picture` @ `8b5e7d3`, pushed; cherry-picked onto `feat/game-redesign` as `ae7f73c`):** production page `src/routes/play/word-or-picture/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `wop_story_hint` / `wop_story_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`wop_story_hint` / `wop_story_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **778 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). both modes word-to-pic/pic-to-word; mobile 5 options wrap 2+2+1 at 48 px.
- **iOS impact:** rules/payload unchanged for `word-or-picture`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`wop_story_hint` / `wop_story_help`). Prototype `prototype/word-or-picture/round-1` (`408fd6d`) remains throwaway history.

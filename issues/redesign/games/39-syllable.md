# Game: Syllable clap (`syllable`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** closed (folded A Bunny's clapping circle)
**Parallel lane:** round 1 starting 2026-12-20 with syllable; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 39 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `wordParts`; web `src/routes/play/syllable/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See a word. Tap how many parts it has.

## Question

Redesign **Syllable clap** (`syllable`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `syllable` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/syllable/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/syllable/round-1` (`651f4a5`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Bunny's clapping circle / Rhythm drum parade / Syllable caterpillar. localized `syl_prompt` + locale bank words/emoji; tap the number of parts and the word chunks appear one per clap/beat/segment. Verified end-to-end (**1395 checks**, zero page/console errors, zero bad responses, screenshots in `syllable-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **A Bunny's clapping circle** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **A Bunny's clapping circle** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** clapping circle with bunny and numbered wooden pads; tap the number of word parts → syllable chunks reveal one-by-one (~180 ms stagger), beat capsules + honey ribbon + 6 sparks + bunny hop, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-syllable` @ `693277f`, pushed; cherry-picked onto `feat/game-redesign` as `4e5b447`):** production page `src/routes/play/syllable/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `syl_clap_hint` / `syl_clap_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`syl_clap_hint` / `syl_clap_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **1056 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). L10 4–5 part words full run; reduced motion shows chunks statically in ≤150 ms; mobile 4–5 pads fit one row.
- **iOS impact:** rules/payload unchanged for `syllable`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`syl_clap_hint` / `syl_clap_help`). Prototype `prototype/syllable/round-1` (`651f4a5`) remains throwaway history.

# Game: Real or nonsense (`real-word`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** closed (folded C Word-bot checker)
**Parallel lane:** round 1 starting 2026-12-20 with real-word; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 45 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `word`; web `src/routes/play/real-word/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See a word. Tap real or nonsense.

## Question

Redesign **Real or nonsense** (`real-word`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `real-word` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/real-word/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/real-word/round-1` (`0ecc76a`, pushed; dev port 5278; base `2520d34`), all over four demo boards mirroring levels 1 / 4 / 7 / 10 validated against `REAL_WORD_LEVELS`: B1 Level 1 `cat` → real (options [real, nonsense]); B2 Level 4 `blorp` → nonsense; B3 Level 7 `dog` → real; B4 Level 10 `miffle` → nonsense. Localized prompt `realword_prompt`, choices `realword_real`/`realword_nonsense`, `realword_name`, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; shared `BunnyFace` happy + `FruitArt` tray/win art), 900 ms wrong lock (options ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Checked`, `0 / 1` → `1 / 1`, `Picked Real ✓` / `Picked Nonsense · not right`), Confetti win card + Play again + 3 stars, 10-fruit shared tray:
  - **A Word detective desk** — cozy wooden desk with magnifying glass, notebook, lamp, plant and bunny detective with cap; word on a honey case-file card; chunky wooden Real/Nonsense stamps. Right → green ✓ stamp on the card with a friendly label, 6 sparks, bunny hop; wrong coral + lock.
  - **B Bunny's word bakery** — sunny bakery with window, oven, rolling pin, cooling rack, shelves and bunny baker with chef hat; word on a recipe card; Real/Nonsense tray tags. Right → word cookie pops green onto the tray with oven ding + friend pill, 6 sparks, hop; wrong coral + lock.
  - **C Word-bot checker** — toy factory with boxy robot (screen face, antenna, arms, body screen), conveyor scanner arch and console buttons; word on scanner card. Right → beam sweeps word, robot screen/face turns green with localized answer, arms up, 6 sparks; wrong coral + shake + lock.
  - Verified all three variants end-to-end (**1250 checks**, 10 sections, 19 screenshots, locales it/ro/de): board rules; shell/tabs/tray/switcher/URL/history; desktop A/B/C full 4-board runs with sync 900 ms lock probes, hold, wins, Reset; locales; reduced motion; mobile 390×844 touch full runs A/B/C (options ≥44 px, no overflow); zero errors. Awaiting user pick.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/real-word/round-1` (`0ecc76a`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Word detective desk / Bunny's word bakery / Word-bot checker. localized `realword_prompt` + `realword_real`/`realword_nonsense`; tap Real or Nonsense stamps / baker tray tags / robot console buttons. Verified end-to-end (**1250 checks**, zero page/console errors, zero bad responses, screenshots in `real-word-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **C Word-bot checker** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **C Word-bot checker** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** toy factory with boxy toy robot, conveyor scanner arch and big scanner word card; press Real or Nonsense → scanner beam sweeps, robot screen greens with localized answer, arms raise + 6 sparks, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-real-word` @ `56b9661`, pushed; cherry-picked onto `feat/game-redesign` as `24ac136`):** production page `src/routes/play/real-word/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `realword_bot_hint` / `realword_bot_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`realword_bot_hint` / `realword_bot_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **850 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). 20 s idle hint measured; prototype English captions replaced with localized answer labels.
- **iOS impact:** rules/payload unchanged for `real-word`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`realword_bot_hint` / `realword_bot_help`). Prototype `prototype/real-word/round-1` (`0ecc76a`) remains throwaway history.

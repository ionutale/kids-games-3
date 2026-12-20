# Game: Short or long word (`word-length`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with word-length; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 44 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `wordPair`; web `src/routes/play/word-length/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** Two words. Tap the longer or shorter one.

## Question

Redesign **Short or long word** (`word-length`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `word-length` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/word-length/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/word-length/round-1` (`6656c79`, pushed; dev port 5277; base `2520d34`), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and validated against `WORD_LENGTH_LEVELS`/`pickRounds`: Board 1 Level 1 · ask longer · cat vs elephant → elephant; Board 2 Level 4 · ask shorter · sun vs butterfly → sun; Board 3 Level 7 · ask longer · helicopter vs cat → helicopter; Board 4 Level 10 · ask shorter · dog vs helicopter → dog. Localized prompts `wordlen_ask_longer` / `wordlen_ask_shorter`, localized `wordlen_<word>` labels, hint `wordlen_hint`, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; shared `BunnyFace` happy + `FruitArt` for tray/win art), 900 ms wrong lock (options ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Measured`, `0 / 1` → `1 / 1`, `Picked … ✓` / `Picked … · not longer|shorter`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray. Core: two word cards as options; tap the longer or shorter word → honey measuring tape with tick marks unrolls along the longer word marking every letter, 6 sparks, bunny hop, helper `Yes!`, hold; wrong coral wobble + lock:
  - **A Word worms** — sunny garden (sun, clouds, hills, grass, flowers, butterflies, shared bunny); two chunky letter-segment **word worms** with faces (10-letter helicopter stays legible on 390 px mobile; stacked reading order); right wiggles/stretches the longer worm, honey tape marks each letter, 6 sparks, bunny hop; wrong coral wobble + lock.
  - **B Word-length train** — sunny station (building, clock, sign, platform, stationmaster bunny with cap + flag); two word trains, one letter wagon per letter + engine; right glows the longer train green, honey ruler marks stretch along its cars, chimney puffs, 6 sparks, hop; wrong coral + lock.
  - **C Measuring bench** — cozy carpenter bench (pegboard, wall ruler, swaying saw/hammer, paint pots, tape coil, bench top, bunny in measuring cap); two word planks with carved letter cells + nails; right unrolls honey tape along the longer plank marking every letter, 6 sparks, hop; wrong coral + lock.
  - Verified all three variants end-to-end (**1231 checks**, 9 sections, 19 screenshots, locales it/ro/de 66 combined): board rules; shell/switcher/URL/history; desktop A/B/C full 4-board runs (sync 900 ms lock probes, hold, wins, Reset mid-hold, Play again); locales; reduced motion; mobile 390×844 touch full runs (no overflow, options ≥44 px, helicopter fits all three); shared assets/errors zero. Awaiting the user's pick.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/word-length/round-1` (`6656c79`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Word worms / Word-length train / Measuring bench. localized `wordlen_ask_longer`/`wordlen_ask_shorter` + `wordlen_<word>` labels; tap longer/shorter word worm, word train or word plank; honey measuring tape marks the longer word. Verified end-to-end (**1231 checks**, zero page/console errors, zero bad responses, screenshots in `word-length-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **B Word-length train** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

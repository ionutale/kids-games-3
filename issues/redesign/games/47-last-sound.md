# Game: Last sound (`last-sound`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with last-sound; rolled into the freed Same number fold lane alongside 36–46 round 1 and 31/33/35 folds.
**Order:** 47 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; image via `FirstSoundArt`; web `src/routes/play/last-sound/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See a picture. Tap the ending sound.

## Question

Redesign **Last sound** (`last-sound`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `last-sound` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/last-sound/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/last-sound/round-1` (`0037ed2`, pushed; dev port 5280; base `2520d34`), all over four demo boards mirroring levels 1/4/7/10 validated against `LAST_SOUND_LEVELS`/`WORD_END`: Board 1 Level 1 `cat → t` [t, g]; Board 2 Level 4 `sun → n` [t, n, p]; Board 3 Level 7 `fish → h` [h, t, p, d]; Board 4 Level 10 `moon → n` [n, t, g, l, h]. Picture art reuses existing `FirstSoundArt` (real page mapping cup/bed→cat), localized `lastsound_prompt` ("What sound does it end with?"), `lastsound_name`, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; shared `BunnyFace` happy + `FruitArt` tray/win art), 900 ms wrong lock, 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Heard`, `0 / 1` → `1 / 1`), Confetti win card + Play again + 3 stars, 10-fruit tray:
  - **A Sound garden** — bunny gardener + watering can, wooden sign picture, letter flowers; right flower blooms green, honey arc to picture, watering drops, sparks, hop; wrong coral + lock.
  - **B Bunny's sound baskets** — market porch/stall with wicker sound baskets + shopkeeper bunny; right basket gets picture hop + green ring/letter badge; wrong coral + lock.
  - **C Sound-bot scanner** — toy-factory robot + conveyor picture + sound buttons; right sweeps beam, screen shows green ending letter + word, arms raise; wrong coral + shake + lock.
  - Verified all three variants end-to-end (**1178 checks**, 9 sections, 19 screenshots, locales it/ro/de): board rules; shell/tabs/tray/switcher/URL/history; desktop A/B/C full 4-board runs with sync 900 ms lock probes, hold, wins, Reset; locales; reduced motion; mobile 390×844 touch full runs (5 options fit, no overflow); zero errors. Awaiting user pick.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/last-sound/round-1` (`0037ed2`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Sound garden / Bunny's sound baskets / Sound-bot scanner. localized `lastsound_prompt`; picture via existing `FirstSoundArt`; pick ending sound via flower / basket / robot button. Verified end-to-end (**1178 checks**, zero page/console errors, zero bad responses, screenshots in `last-sound-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **C Sound-bot scanner** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

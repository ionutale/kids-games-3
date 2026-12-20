# Game: First sound (`first-sound`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with first-sound; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 43 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; image via `FirstSoundArt`; web `src/routes/play/first-sound/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See a picture. Tap the starting sound.

## Question

Redesign **First sound** (`first-sound`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `first-sound` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/first-sound/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/first-sound/round-1` (`0bf4fc7`, pushed; dev port 5276; base `2520d34`), all over four demo boards mirroring levels 1 / 4 / 7 / 10 validated against `FIRST_SOUND_LEVELS`/`WORD_SOUND`: Board 1 Level 1 · `sun → s` (s, m); Board 2 Level 4 · `fish → f` (f, s, m); Board 3 Level 7 tight · `dog → d` (d, b, s, f) with b/d look-alike pair; Board 4 Level 10 · `ball → b` (b, d, c, a, t). Localized `firstsound_prompt` ("What sound does it start with?"), `firstsound_name`, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; existing shared `FirstSoundArt` for pictures, shared `BunnyFace` happy + `FruitArt` tray/win), 900 ms wrong lock (options ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Heard`, `0 / 1` → `1 / 1`, `Picked X ✓` / `Picked X · not the first sound`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Sound garden** — sunny garden, bunny gardener + watering can, picture card on wooden plant sign, option flowers with sound letters; right flower blooms green, honey arc links letter to picture, watering drops, 6 sparks, bunny hop; wrong coral + lock. Hooks `data-feedback`, options `.fs-option[data-option]`.
  - **B Bunny's sound baskets** — sunny market/porch with awning, bunny shopkeeper, easel/crate picture, 2–5 wicker baskets labelled with sound letters; right basket gets green ring + letter badge, picture hops in, 6 sparks, bunny hop; wrong basket coral + lock. Hooks `data-feedback`, options `[data-option]`.
  - **C Sound-bot scanner** — toy factory with boxy CSS robot (screen face, antenna, arms), conveyor picture, control-panel sound buttons; right button sweeps scanner beam, robot screen shows sound letter + picture word in green, arms raise, 6 sparks; wrong coral + bot shake + lock. Hooks `data-feedback`, options `[data-option]`.
  - Verified all three variants end-to-end (**1165 checks**, 9 sections, 19 screenshots, locales it/ro/de): board rules; shell/tabs/tray/switcher/URL; desktop A/B/C full 4-board runs with sync 900 ms lock probes, hold, wins, Reset; locales; reduced motion; mobile 390×844 touch full runs A/B/C (no overflow, options ≥44 px); shared assets/errors zero. Awaiting the user's pick.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/first-sound/round-1` (`0bf4fc7`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Sound garden / Bunny's sound baskets / Sound-bot scanner. localized `firstsound_prompt`; picture via existing `FirstSoundArt`; tap sound flower / basket / robot button to pick the starting sound. Verified end-to-end (**1165 checks**, zero page/console errors, zero bad responses, screenshots in `first-sound-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **A Sound garden** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

# Game: Count the fruit (`count-fruit`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — done.
**Status:** closed (resolved 2026-12-15)
**Order:** 02 of 101 — free set
**Mechanic chosen:** **A — Tap & pack** (tap each fruit to pack it, counting one by one with a numbered 1:1 badge, then tap the matching number), picked by the user from the round-1 prototype `prototype/count-fruit/round-1` (commit `324e117`, pushed). Number path hop (B) and Mixed fruit picnic (C) were also prototyped and not chosen.
**Iteration chosen:** **B — Ten-frame tray** (fruit pile above a pre-numbered 1–10 ten-frame; each tapped fruit flies into the next numbered slot; then tap the matching number sticker card), picked by the user from the round-2 prototype `prototype/count-fruit/round-2` (commit `9315b1d`, pushed). The user declined another iteration and asked for the fruit-to-slot animation when folding into the real game.

**Area:** Numbers · **Access:** Free
**Current shape (before):** kind `choice`; native `fruitGroup`; web `src/routes/play/count-fruit/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Count the fruit and tap the right number.

## Question

Redesign **Count the fruit** (`count-fruit`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `count-fruit` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/count-fruit/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done):** prototyped A Tap & pack (tap each fruit to pack the basket with numbered 1:1 badges, then tap the number), B Number path hop (count fruit, then hop Bunny along a 1–10 number path to the answer), C Mixed fruit picnic (count only the named fruit among other fruits scattered in a picnic scene) on `prototype/count-fruit/round-1` (`324e117`, pushed). User chose **A — Tap & pack**.
- **Round 2 — iteration (done):** 3 interaction + sticker/UI iterations of Tap & pack in the locked Realistic 3D film style, on `prototype/count-fruit/round-2` (`9315b1d`, pushed): **A Sticker basket** (crate + woven basket, numbered badges, wooden number tiles), **B Ten-frame tray** (fruit pile + pre-numbered 1–10 ten-frame, number sticker cards), **C Picnic bag + number sticker** (pack into a paper bag, stick the matching number sticker on the tag). 10 realistic fruit stickers generated locally for all `fruit.*` fruits. User chose **B — Ten-frame tray**, said it looks good, asked to add animations with the fruit going into its place, and asked to fold it into the real game.
- **Fold into the real game (done):** implemented Tap & pack — Ten-frame tray in the SvelteKit `count-fruit` game with realistic fruit stickers for all 10 fruits, fruit-flight + slot-land animations, four locales and tests (details below).

## Resolution

**Verdict:** Redesigned **Count the fruit** from “a flat fruit pile + tap 1 of 3 numbers” into **Tap & pack — Ten-frame tray**: the child taps realistic fruit stickers one at a time from the fruit pile; each tapped fruit flies in a small arc into the next pre-numbered slot of a 10-frame counting tray (slot 1, 2, 3 …), giving explicit 1:1 correspondence and touch-to-count scaffolding. When every fruit is packed, three die-cut number sticker cards appear; the child taps the matching count. The title (`game_name`, “Count the fruit”), the learning goal (count the fruit and find the matching number) and the calm/no-fail design are preserved.

**Gameplay as implemented**

- 10 levels (`LEVELS`), 3 rounds per level (`pickCounts`), level fruits unchanged (apple → pear → orange → banana → grapes → strawberry → lemon → cherry → peach → watermelon), count ranges unchanged (`min`..`max`), and tight-distractor preference unchanged on levels 7, 9 and 10 (`makeOptions`). Three number cards per round always include the target count.
- **Packing:** tapping a fruit in the pile increments the packed count by one (soft `place` sound); `tenFrameSlots(packed, count, solved)` fills slots 1..packed and marks the next landing slot 1..10 (it never reveals slots past the round’s count — all ten slots look identical, slots beyond the round stay empty). The fruit pile shows the remaining fruit; tapping more fruit is disabled once solved.
- **Picking the number:** number cards appear only when the tray is full (`packed === count`). `evaluateTenFrame(correct, packed, answer)` returns `incomplete` until all fruit are packed, `correct` when the chosen card matches, `wrong` otherwise. Correct: green glow + pop on the card and tray, “Yes — that’s {count}!”, progress pip fills, “Next fruit” button (last round: “Finish counting”); after the third face the existing win screen shows with confetti and the fruit sticker, and progress saves/unlocks the next level. Wrong: calm “Not quite — count the filled slots again.”, a short coral shake on the tapped card; the child can pick again (no fail state, no timer).
- **Hints:** existing `hint1` (“Count slowly, one by one.”) and `hint2` (“The answer is {count}!”) kept (appropriate for counting); `? Help`/idle/misses drive `hintStage`; stage 1 pulses the fruit-pile border, stage 2 pulses the correct number card once cards are visible.
- **Animations (user request — “the fruit that goes into its place”):** on each tap, a fixed-position clone of the fruit sticker flies from the tapped pile button along an arc (Web Animations API, 360 ms, `cubic-bezier(0.22, 0.8, 0.3, 1)`, slight scale-up and 9° tilt mid-flight) to the destination slot, while the slot’s fruit pops in with `slot-land` (delayed until the flight arrives) and the next slot gently pulses; clones are cleaned up on finish/cancel and on component destroy. Plus tile-pop on correct cards, tile-shake on wrong cards, sticker-pulse for the stage-2 hint, tray-pop on solve — all disabled under `prefers-reduced-motion`.
- The level overview (`/play/count-fruit`) now shows realistic fruit sticker thumbnails on open level tiles.

**Files changed**

- `src/lib/count-fruit.ts`: added `TEN_FRAME_SIZE`, `FrameSlot`, `TenFrameResult`, `tenFrameSlots`, `evaluateTenFrame`; kept `LEVELS`, `pickCounts`, `makeOptions`, `hintStage`, `isLevelOpen`, `scatterPositions` unchanged (other games and the iOS numbers builder still import them).
- `src/lib/fruit-stickers.ts`: `fruitStickerSrc(fruit)` → `/stickers/fruits/<fruit>.webp`.
- `src/routes/play/count-fruit/[level]/+page.svelte`: rebuilt as the Tap & pack / Ten-frame tray game (packing state, flying-fruit animation, number sticker cards, hints, timers, sounds, win screen, progress and locked/invalid states unchanged).
- `src/routes/play/count-fruit/+page.svelte`: realistic fruit sticker thumbnails on level tiles.
- `messages/{it,ro,en,de}.json`: added `count_fruit_tray`, `count_fruit_pile`, `count_fruit_tap`, `count_fruit_full`, `count_fruit_wrong`, `count_fruit_yes`, `count_fruit_next`, `count_fruit_finish`; existing `prompt_apple`…`prompt_watermelon`, `hint1`, `hint2`, `game_name`, `game_desc` reused.
- `src/lib/count-fruit.test.ts`: kept existing tests and added `tenFrameSlots` tests (fill order, next slot, clamping, no next after solve), `evaluateTenFrame` tests (incomplete/correct/wrong) and a sticker-asset existence test for all 10 fruits (225 tests total pass).
- Sticker sources/tools: `art/stickers/fruits/` (`README.md`, `sources.json`, `masters/` with 10 PNG masters, `review/contact-sheet.png`), `scripts/stickers/fruits/` (`generate_fruits.py` FLUX txt2img, `prepare_fruits.py` cut-out/WebP/contact sheet/manifest, `cutout.py`), and web assets `static/stickers/fruits/` (10 WebP files, ~264 KB total).

**Stickers generated / approved**

- Style: **A — Realistic 3D film** (locked in [Sticker style pilot](../03-sticker-style-pilot.md)).
- Shared **existing** `fruit.*` art keys (10): apple, pear, orange, banana, grapes, strawberry, lemon, cherry, peach, watermelon — kept, no keys removed or renamed, no new keys added. Each now has a realistic sticker master (`art/stickers/fruits/masters/<fruit>.png`, seeds 13101–13110, 768×768) and web asset (`static/stickers/fruits/<fruit>.webp`, transparent trimmed die-cut sticker). Approved via `art/stickers/fruits/review/contact-sheet.png`; `sources.json` records masters, web paths and seeds. `FruitArt.svelte` is untouched for other games.

**Prototype branches (throwaway, never merged)**

- `prototype/count-fruit/round-1` — `324e117` (Tap & pack / Number path hop / Mixed fruit picnic).
- `prototype/count-fruit/round-2` — `9315b1d` (Sticker basket / Ten-frame tray / Picnic bag + number sticker with realistic fruit stickers).

**Verification**

- `pnpm test`: 103 test files / 225 tests pass (includes new ten-frame, evaluation and fruit sticker asset tests).
- `node --test scripts/ios/builders/numbers.test.mjs`: 15 tests pass — the iOS builder still builds legacy count-fruit choice rounds from the kept exports.
- `pnpm check`: 0 errors/warnings in the changed count-fruit files (the same 5 pre-existing errors + 3 warnings remain in unrelated `OppositeArt.svelte`, `SinkFloatTank.svelte`, `num-before-after/[level]/+page.svelte`).
- `pnpm build`: production build + prerender succeeds for all 10 level pages; the service worker precaches all 10 fruit WebPs for offline play.
- Playwright smoke (dev server): all 10 levels solved end-to-end with the right fruit sticker per level (apple → watermelon), 3 number cards including the count, wrong-tap shake + calm retry, hint1/hint2, win screen + progress (`count-fruit.cleared = 1` after level 1) and overview tiles; `it`/`ro`/`de` render the new strings; animation check: flying fruit clone present immediately after a tap and removed after ~500 ms, `slot-land` 0.38 s active on the filled slot, `tile-shake` on wrong cards and `tile-pop` on correct cards; no console errors or broken images.

**iOS impact note (for the later batch port; no iOS code changed here)**

- New payload/kind: `choice` is replaced by a **tap-to-pack ten-frame** round — target count, ordered packing steps (tap fruit `1..count` into the pre-numbered slots) followed by 3 number options; evaluation is `incomplete` while packing, then `correct`/`wrong` on the number card, with explicit Next/Finish and a stage-2 hint pulse on the correct number card. Needs a new SwiftUI scene/engine (fruit pile with tap-to-slot flight animation, 10-frame tray with printed 1–10 ordinals, number sticker cards) and a new payload struct/kind.
- Art: the 10 existing `fruit.*` keys now have realistic sticker masters and WebP derivatives (`art/stickers/fruits/masters/`, `static/stickers/fruits/`); export PNG imagesets for `fruit.apple` … `fruit.watermelon` (or fold into the sticker pipeline) — the same shared keys serve 13+ fruit games.
- Voice/localization: 8 new message keys (`count_fruit_tray`, `count_fruit_pile`, `count_fruit_tap`, `count_fruit_full`, `count_fruit_wrong`, `count_fruit_yes`, `count_fruit_next`, `count_fruit_finish`) need iOS voice clips in it/ro/en/de; existing `prompt_<fruit>`, `hint1`, `hint2` keys are reused. `scripts/ios/builders/numbers.mjs` (`buildCountFruit`) still emits the legacy choice rounds until the batch port.
- Sticker pipeline: extend the pilot pattern in [Sticker pipeline implementation](../05-sticker-pipeline.md) to shared `fruit.*` masters as well as the feelings parts.

# Game: First letters (`letters`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — done.
**Status:** closed (resolved 2026-12-15)
**Order:** 04 of 101 — free set
**Mechanic chosen:** **A — Letter baskets** (tap a fruit, then the basket labelled with its first letter; sort three fruits per crate into letter baskets), picked by the user from the round-1 prototype `prototype/letters/round-1` (commit `6863363`, pushed). Missing-letter stamps (B) and Letter hunt (C) were also prototyped and not chosen.
**Iteration chosen:** **A — Classroom baskets** in round 2 (wooden fruit crate + wicker letter baskets, 340 ms flying-fruit hop, calm retry, 3 crates of 3 fruits), picked from `prototype/letters/round-2` (commit `f41728d`, pushed), then **A — Chalkboard helper** in round 3 (classroom chalkboard prompt, word recap, first-letter hint that lights the right basket), picked from `prototype/letters/round-3` (commit `c0a5444`, pushed). When asked whether to iterate again, the user asked to **also add drag-and-drop support** because kids love dragging; both tap-tap and drag-and-drop shipped.

**Area:** Letters · **Access:** Free
**Current shape (before):** kind `choice`; native `fruitGroup`; web `src/routes/play/letters/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** What letter does the fruit start with? Tap it.

## Question

Redesign **First letters** (`letters`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `letters` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/letters/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done):** prototyped A Letter baskets (tap a fruit, then tap the basket labelled with its first letter; sort three fruits per round), B Missing-letter stamps (the fruit word shows a blanked first letter; tap the letter stamp that completes the word), C Letter hunt (find the fruit's first letter sticker among seven scattered letter stickers in a picnic scene) on `prototype/letters/round-1` (`6863363`, pushed), using the realistic shared `fruit.*` stickers and all four locale word/initial data. User picked **A — Letter baskets**.
- **Round 2 — interaction + sticker/UI iterations (done):** prototyped three Letter-basket iterations on `prototype/letters/round-2` (`f41728d`, pushed), all using realistic `fruit.*` stickers, four-locale word/initial data, 3 crates of 3 fruits, calm retry: **A Classroom baskets** (tap fruit in crate → tap wicker basket; 340 ms flying-fruit hop + landing pop), **B Spotlight baskets** (one big fruit card at a time with a 3-pip progress strip → tap its basket directly), **C Drag & drop market** (pointer-drag fruit sticker from market board onto wooden letter crate with drag ghost + hover lift). Verified in English and Italian with no console errors or broken images. User picked **A — Classroom baskets** and asked to iterate again.
- **Round 3 — interaction + sticker/UI iterations (done):** prototyped three Classroom-basket refinements on `prototype/letters/round-3` (`c0a5444`, pushed), all reusing realistic `fruit.*` stickers, four-locale word/initial data, 3 crates of 3 fruits, calm retry: **A Chalkboard helper** (classroom chalkboard shows the prompt, builds an A · Apple word recap, and reveals the first letter + glowing correct basket after a wrong basket or the `? Hint` chip), **B Lidded wicker baskets** (woven baskets with hinged lids that flip open as the fruit hops in on a 380 ms arc, ✓ seals pop on, sparkle burst on crate complete), **C Cubby shelf** (wooden classroom cubby shelf whose trays slide out and hold sorted fruit, with ★ shelf stamp on completion). Verified in English, Italian and Romanian (including duplicate Romanian initials sharing one basket/cubby: Para & Portocala → P) with no console errors or broken images. User picked **A — Chalkboard helper** and, when asked about another iteration, asked to **add drag-and-drop support too** (kids love drag and drop, feels natural) and fold it into the real game.
- **Fold into the real game (done):** implemented Letter baskets — Classroom baskets + Chalkboard helper with both tap-tap and pointer drag-and-drop in the SvelteKit `letters` game, using realistic fruit stickers, four locales and tests (details below).

## Resolution

**Verdict:** Redesigned **First letters** from a three-letter multiple-choice quiz (“Apple starts with…?” + 3 letter buttons) into **Letter baskets — Classroom baskets + Chalkboard helper**, with both tap and drag-and-drop: each round is a wooden fruit crate holding three realistic fruit stickers; the child taps a fruit and then its wicker letter basket, or drags the fruit sticker straight onto a basket. A classroom chalkboard shows the prompt (“Apple starts with…?”), reveals the first letter and glows the right basket after a miss or `? Help`, and builds an “A · Apple / P · Pear” word recap as fruit are sorted; every crate ends with a recap and calm Next crate. A fruit with the same initial as another (e.g. Romanian *Para* and *Portocala* → P) shares one basket, and tight levels add one look-alike distractor basket. The title (`letters_name`, “First letters”), the learning goal (identify the fruit's first letter) and the calm/no-fail design are preserved.

**Gameplay as implemented**

- 10 levels (`LETTER_LEVELS`) unchanged in pools/casing/tightness; each level is now 3 crates of 3 distinct fruits (`pickCrates`, `LETTER_CRATE_SIZE = 3`) = 9 sorts per level, one crate per round. Baskets are the distinct initials of the crate's fruits (`crateBaskets`) printed in the level casing: capitals in levels 1–3 and 7, lowercase in 4–6 and 8, mixed in 9–10.
- Shared initials share one basket: all fruits with the same initial drop into the same basket and are shown together (e.g. Romanian level 1 has only baskets M and P, with pear + orange both in P). Tight levels 7, 8 and 10 add one look-alike distractor basket drawn from `SIMILAR_LETTERS` that matches no fruit in the crate and stays empty, preserving the original tight difficulty.
- **Tap flow:** tap a fruit in the crate to pick it up (highlighted, `aria-pressed`), tap a basket to drop it; baskets are `aria-disabled` until a fruit is selected. **Drag flow:** pointer-drag a fruit sticker (8 px movement threshold so taps stay taps) — a floating sticker ghost follows the pointer, the crate fruit dims, the hovered basket lifts with a blue ring, and dropping on a basket sorts the fruit; dropping outside cancels. Both flows call the same `crateDropFruit` reducer; correct tap drops animate a 340 ms flying-fruit clone from the fruit to the basket, and drag drops fly from the pointer. Wrong drops (tap or drag) shake the basket coral, play the soft wrong blip, show “Not quite — {word} goes in another basket.”, keep the dragged fruit selected and reveal the first-letter hint.
- **Chalkboard helper:** idle shows the localized `letters_tap_sort` instruction plus any partial word recap; selecting a fruit shows `letters_prompt` (“Apple starts with…?”) and `letters_tap_basket`; after one wrong drop, `? Help`, or 20 s idle (`hintStage` / local hint state) the chalkboard adds `letters_hint_look` with the first letter in a chalk tile and the matching basket pulses honey; stage 2 (4 misses or a second help) adds `shapes_hint_this` and a stronger ring; hints reset when the selection changes, after a correct drop, or on the next crate. Each correct drop adds its letter tile + word to the chalkboard recap; when all three fruits are sorted the chalkboard shows `letters_sorted` with the full recap and the crate feedback repeats it.
- **Sounds & motion:** `playSfx('place')` on each correct drop, `'correct'` on crate completion, `'wrong'` on a miss, `'win'` on level completion; basket shake, hint pulse, fruit-land 0.34 s pop, chalk/recap pop and crate-empty ✓; all animation and flying clones are disabled under `prefers-reduced-motion`.
- **Rounds & win:** completing a crate fills its pip and shows `Next crate` (last crate: `Finish sorting`); pressing it in the last crate shows the standard win screen (confetti, the three fruit stickers of the last crate, `levelComplete`, `cheer`, and `finishGame` on level 10) and saves progress via `clearLevel`/`saveProgress` (unlocking the next level). The top-right `? Help` button, 20 s idle hint, locked/invalid/loading states, back link and level overview are kept.
- **Home & overview:** home game card description (`letters_desc`) now tells the sorting story; the level overview tiles are unchanged.

**Files changed**

- `src/lib/letters.ts`: added `letterCase`, `LETTER_CRATE_SIZE`, `LetterBasket`, `CrateSortState`, `pickCrates`, `crateBaskets`, `crateSortInitial`, `crateSelectFruit`, `crateDropFruit`, `basketFruits`, `isCrateComplete`, `sortedPairs`. Kept every existing export and behavior (`LETTER_LEVELS`, `WORDS`, `INITIALS`, `SIMILAR_LETTERS`, `getLetterLevel`, `levelLetters`, `pickLetterTargets`, `makeLetterOptions`, `MAX_LETTER_LEVEL`, `LETTER_ROUNDS_PER_LEVEL`) for the iOS builder; the private `applyCase` became the exported `letterCase` with identical behavior.
- `src/routes/play/letters/[level]/+page.svelte`: rebuilt as Letter baskets — Classroom baskets + Chalkboard helper with tap and pointer drag-and-drop, hints, flying-fruit/landing/chalk animations, sounds, win screen and progress.
- `messages/{it,ro,en,de}.json`: updated `letters_desc`; added 10 keys: `letters_tap_sort`, `letters_tap_basket`, `letters_wrong`, `letters_sorted`, `letters_next`, `letters_finish`, `letters_crate`, `letters_pick`, `letters_basket`, `letters_drop_here`; existing `letters_name`, `letters_prompt`, `letters_hint_look`, `shapes_hint_this` and generic keys reused.
- `src/lib/letters.test.ts`: kept all existing tests and added 8 tests for `pickCrates`, `crateBaskets` (distinct initials, casing, Romanian duplicate P, tight look-alike distractor), crate selection/drop/retry/complete reducers, shared-basket completion + `sortedPairs`, and realistic fruit sticker existence for all 10 fruits.

**Stickers generated / kept**

- Style: **A — Realistic 3D film**; **no new sticker assets or art keys were generated** — the game reuses the shared realistic `fruit.*` stickers created for Count the fruit (`static/stickers/fruits/<fruit>.webp`, masters in `art/stickers/fruits/masters/`). The wicker baskets, chalkboard, chalk tray and crate are HTML/CSS chrome (no new art keys); `FruitArt.svelte` is untouched for other games.

**Prototype branches (throwaway, never merged)**

- `prototype/letters/round-1` — `6863363` (Letter baskets / Missing-letter stamps / Letter hunt).
- `prototype/letters/round-2` — `f41728d` (Classroom baskets / Spotlight baskets / Drag & drop market).
- `prototype/letters/round-3` — `c0a5444` (Chalkboard helper / Lidded wicker baskets / Cubby shelf).

**Verification**

- `pnpm test`: 103 test files / 235 tests pass (includes 8 new letters tests).
- `node --test scripts/ios/builders/letters.test.mjs`: 28 tests pass — the iOS builder still builds the legacy letters choice rounds from the kept exports.
- `pnpm check`: 0 errors/warnings in the changed letters files (the same 5 pre-existing errors + 3 warnings remain in unrelated `OppositeArt.svelte`, `SinkFloatTank.svelte`, `num-before-after/[level]/+page.svelte`).
- `pnpm build`: production build + prerender + service worker succeed for all 10 level pages.
- Playwright smoke (dev server): level 1 solved end-to-end with tap and drag (tap select → wrong basket hint “Look at the first letter. / A” + hinted A basket pulse → flying clone → recap “A / Apple”; drag Orange to O with ghost + hovered basket; drag Pear to wrong A → hint P → tap P; complete recap “A / Apple / P / Pear / O / Orange”, `Next crate`, 3 crates, `Finish sorting`, win screen with 3 fruit stickers, `letters.cleared = 1`); levels 4 (lowercase a/p/o), 7 (tight, 4 baskets incl. look-alike D for Peach/Watermelon/Lemon), 9 (mixed b/P with Peach + Pear sharing P) and 10 (tight mixed g/t/l/C, finish-game copy, `cleared = 10`); overview 10 tiles / 8 locked / 1 new badge and updated home description; Italian (`Quasi — La pera va in un altro cestino.`, `Guarda la prima lettera.`, `Sì — tutti i frutti sono ordinati!`, `Cassetta successiva`), Romanian duplicate P (Para + Portocala both in the P basket; `Lada următoare`) and German initial copy/labels; mobile 390×844 has no horizontal overflow, 3/4 baskets stay in one row and touch tap sorting works; no console errors or broken images.

**iOS impact note (for the later batch port; no iOS code changed here)**

- New payload/kind: `choice` is replaced by a **crate-sorting** round — three fruits with their art keys, the distinct basket keys (+ one look-alike distractor basket in tight levels), display casing, and the fruit→basket mapping; accepts tap fruit→tap basket and drag fruit→basket, shows a chalkboard prompt + word recap, first-letter hint + glowing basket after a miss/help/idle, and explicit Next crate / Finish sorting (last crate goes to the win screen). Needs a new SwiftUI scene/engine (wooden crate, wicker letter baskets, chalkboard with word recap, drag & drop + tap, flying fruit, shake/pulse) and a new payload struct/kind.
- Art: reuses the existing shared `fruit.*` keys — export PNG imagesets for the 10 fruits shared with Count the fruit / More or less; baskets and chalkboard are UI chrome (optional raster basket art later, no new keys required).
- Voice/localization: updated `letters_desc` and 10 new message keys (`letters_tap_sort`, `letters_tap_basket`, `letters_wrong`, `letters_sorted`, `letters_next`, `letters_finish`, `letters_crate`, `letters_pick`, `letters_basket`, `letters_drop_here`) need iOS voice clips in it/ro/en/de; existing `letters_prompt`, `letters_hint_look` and `shapes_hint_this` are reused. `scripts/ios/builders/letters.mjs` still emits the legacy three-letter choice rounds until the batch port.

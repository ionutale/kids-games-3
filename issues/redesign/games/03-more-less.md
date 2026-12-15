# Game: More or less (`more-less`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — done.
**Status:** closed (resolved 2026-12-15)
**Order:** 03 of 101 — free set
**Mechanic chosen:** **B — Balance scale** (two fruit groups on pans of a balance; predict which side has more/fewer; a correct tap tips the beam toward the heavier group, a wrong tap wobbles it), picked by the user from the round-1 prototype `prototype/more-less/round-1` (commit `03c2003`, pushed). Pair up (A) and Three plates (C) were also prototyped and not chosen.
**Iteration chosen:** **A — Classroom balance** (hanging plates on strings; tap a pan to predict; the wooden beam tips while the plates stay level), picked by the user from the round-2 prototype `prototype/more-less/round-2` (commit `dea1b80`, pushed). The user declined another iteration and asked to fold it into the real game.

**Area:** Numbers · **Access:** Free
**Current shape (before):** kind `choice`; native `fruitGroup`; web `src/routes/play/more-less/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Two groups of fruit. Tap the one with more, or the one with fewer.

## Question

Redesign **More or less** (`more-less`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `more-less` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/more-less/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done):** prototyped A Pair up (tap one fruit from each group to pair them 1:1; leftover fruit shows the bigger group, then tap that group), B Balance scale (two pans on a seesaw; predict which side has more/fewer and the beam tips toward the heavier side), C Three plates (compare three plates at once and tap the most/fewest) on `prototype/more-less/round-1` (`03c2003`, pushed). User chose **B — Balance scale**.
- **Round 2 — iteration (done):** 3 interaction + sticker/UI iterations of Balance scale on `prototype/more-less/round-2` (`dea1b80`, pushed), reusing the realistic shared `fruit.*` stickers and the StickerFace bunny: **A Classroom balance** (hanging wooden pans, tap a pan; beam tips, pans counter-rotate to stay level), **B Count & weigh** (market scale; tap fruit to tag numbered count dots, then tap a plate), **C Bunny seesaw** (park seesaw; tap a side, Bunny hops on and the plank tips to the heavier side / wobbles on a miss). User chose **A — Classroom balance** and asked to fold it into the real game.
- **Fold into the real game (done):** implemented Balance scale — Classroom balance in the SvelteKit `more-less` game with realistic fruit stickers, tipping-beam + counter-rotated plates animation, wobble retry, four locales and tests (details below).

## Resolution

**Verdict:** Redesigned **More or less** from “two flat fruit piles, tap one of the two — a 50/50 guess” into **Balance scale — Classroom balance**: the two fruit groups hang on plates from a wooden balance; the prompt asks “Which group has more?” (later “fewer?”); the child predicts by tapping a pan. A correct prediction tips the beam with a bouncy ease toward the heavier plate while the strings and plates counter-rotate to stay level, and the chosen plate glows green; a wrong prediction wobbles the beam and shakes the chosen plate with a calm retry. The title (`more_name`, “More or less”), the learning goal (compare two groups and find the one with more or fewer) and the calm/no-fail design are preserved.

**Gameplay as implemented**

- 10 levels (`MORE_LEVELS`), 3 rounds per level (`pickPairs`), level fruits unchanged (apple → pear → orange → banana → grapes → strawberry → lemon → cherry → peach → watermelon), ranges and `maxGap` unchanged, and the question still flips from “more” (levels 1–7) to “fewer” (levels 8–10). Compared groups are never equal (`pickPairs`).
- Each pan shows its group as realistic fruit stickers (`fruitStickerSrc`); levels 6, 7, 9 and 10 keep gap 1 (close comparisons). Both pans are buttons with localised `aria-label` (`Left: 4` via `lr_left`/`lr_right`) and a large tap target.
- Tapping a pan evaluates `correctSide(current, config.ask)`. Correct: `solved = true`, `tipped = heavierSide(current)` (the beam always tips toward the heavier side, even when the question asked for the fewer group), green plate glow + pop, “Yes — the heavier pan goes down!”, progress pip fills, `Next groups` button (last round: `Finish comparing`); after the third round the existing win screen shows with confetti and the fruit sticker, and progress saves/unlocks the next level. Wrong: calm “Not quite — the balance wobbles. Look again and tap a pan.”, the beam wobbles for ~0.5 s and the chosen plate shakes coral; the child can tap again (no fail state, no timer).
- **Hints:** `? Help`/idle/misses drive `hintStage`; stage 1 shows `more_hint` (“Count each group.”); stage 2 reuses `shapes_hint_this` (“This one!”) and pulses a green ring on the correct pan’s plate (`plate-hint`).
- **Animations:** the beam tips ±8° with a bouncy 0.65 s cubic-bezier while each hanger counter-rotates by the opposite angle so the strings stay vertical and the plates stay level; wrong taps run a `balance-wobble` keyframe (cleared after 560 ms); the solved plate pops and the stage-2 hinted plate pulses; all disabled under `prefers-reduced-motion`.
- The level overview (`/play/more-less`) now shows realistic fruit sticker thumbnails on open level tiles.

**Files changed**

- `src/lib/more-less.ts`: added `heavierSide(pair)` (side with more fruit, drives the beam tip direction); kept `MORE_LEVELS`, `getMoreLevel`, `correctSide`, `pickPairs`, `MAX_MORE_LEVEL`, `MORE_ROUNDS` unchanged (iOS numbers builder still imports them).
- `src/routes/play/more-less/[level]/+page.svelte`: rebuilt as the Balance scale / Classroom balance game (two pan buttons, tipping beam + counter-rotated hangers, wobble retry, hints, timers, sounds, win screen, progress and locked/invalid states unchanged).
- `src/routes/play/more-less/+page.svelte`: realistic fruit sticker thumbnails on level tiles.
- `messages/{it,ro,en,de}.json`: added `more_tap_more`, `more_tap_less`, `more_correct`, `more_wrong`, `more_next`, `more_finish`; existing `more_prompt_lead/word/tail`, `more_less_prompt_lead/word/tail`, `more_hint`, `shapes_hint_this`, `lr_left`, `lr_right`, `more_name`, `more_desc` reused.
- `src/lib/more-less.test.ts`: kept existing tests and added `heavierSide` tests (always points to the larger group, flips when sides swap) and a sticker-asset test verifying a realistic fruit sticker exists for every level fruit (227 tests total pass).

**Stickers generated / kept**

- Style: **A — Realistic 3D film**; **no new sticker assets or art keys were generated** — the game reuses the existing shared `fruit.*` realistic stickers created for Count the fruit (`static/stickers/fruits/<fruit>.webp`, masters in `art/stickers/fruits/masters/`). `FruitArt.svelte` is untouched for other games. In round 2 the prototype also reused the realistic happy bunny face sticker from Feelings for the seesaw iteration; the shipped Classroom balance iteration uses only fruit stickers.

**Prototype branches (throwaway, never merged)**

- `prototype/more-less/round-1` — `03c2003` (Pair up / Balance scale / Three plates).
- `prototype/more-less/round-2` — `dea1b80` (Classroom balance / Count & weigh / Bunny seesaw).

**Verification**

- `pnpm test`: 103 test files / 227 tests pass (includes new heavierSide + sticker tests).
- `node --test scripts/ios/builders/numbers.test.mjs`: 15 tests pass — the iOS builder still builds legacy more-less choice rounds from the kept exports.
- `pnpm check`: 0 errors/warnings in the changed more-less files (the same 5 pre-existing errors + 3 warnings remain in unrelated `OppositeArt.svelte`, `SinkFloatTank.svelte`, `num-before-after/[level]/+page.svelte`).
- `pnpm build`: production build + prerender succeeds for all 10 level pages.
- Playwright smoke (dev server): all 10 levels solved end-to-end with the right fruit per level (apple → watermelon), unequal piles, “fewer” on levels 8–10, wrong-tap wobble + calm retry, hint1/hint2 with the correct pan pulsed, beam tips toward the heavier side while the hanger counter-rotates (plates stay level), progress saved (`more-less.cleared = 1` after level 1) and overview tiles; `it`/`ro`/`de` render translated prompts, sub text and pan labels; no console errors or broken images.

**iOS impact note (for the later batch port; no iOS code changed here)**

- New payload/kind: `choice` is replaced by a **balance-scale prediction** round — left and right group counts, `ask` (`more` | `less`), the correct side, and the heavier side for the beam-tip direction; tapping a pan is the answer, right tips the beam toward the heavier plate, wrong wobbles and retries, explicit Next/Finish, stage-2 hint pulses the correct pan. Needs a new SwiftUI scene/engine (wooden balance with two hanging plates, realistic fruit stickers, tilt + counter-rotation animation, wobble) and a new payload struct/kind.
- Art: reuses the existing shared `fruit.*` keys; the realistic sticker masters and WebP derivatives already landed in `art/stickers/fruits/` and `static/stickers/fruits/` with Count the fruit — no new keys. Export PNG imagesets for the 10 fruit keys (shared with the other fruit games).
- Voice/localization: 6 new message keys (`more_tap_more`, `more_tap_less`, `more_correct`, `more_wrong`, `more_next`, `more_finish`) need iOS voice clips in it/ro/en/de; existing prompts, `more_hint`, `shapes_hint_this` and `lr_left`/`lr_right` are reused. `scripts/ios/builders/numbers.mjs` (`buildMoreLess`) still emits the legacy two-pile choice rounds (with the old visible count labels noted in the audit mismatch) until the batch port.

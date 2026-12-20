# Game: Double it (`double-number`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** 28 double-number round 2 (bead-wire iterations) in progress 2026-12-20, alongside the other two Numbers round-2 lanes and 30 how-many-more round 1.
**Order:** 28 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `numberCard`; web `src/routes/play/double-number/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See a number. Tap what is double.

## Question

Redesign **Double it** (`double-number`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `double-number` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/double-number/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/double-number/round-1` (`e384af8`, pushed; dev port 5251), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10: Board 1 Level 1 · shown 2 → 4 [4, 3]; Board 2 Level 4 · shown 4 → 8 [6, 8, 9]; Board 3 Level 7 · shown 6 → 12 [10, 12, 14, 16]; Board 4 Level 10 · shown 9 → 18 [14, 16, 18, 20, 12] — with localized title (`doublenum_name`), back link (`allLevels`), prompt (`doublenum_prompt` "What is double?"), hint (`doublenum_hint` "Double means two groups of that number."), `correctTap`/`tryAgain` (prototype helpers English by design; no new messages), 900 ms wrong lock (no fail state, misses counted), 1040 ms hold then honey pip, 6 sparks, Reset, state panel (progress label `Doubled` in A/B and `Slid` in C, `0 / 1` → `1 / 1`, choices `Picked N ✓` / `Picked N · not double` in A/B and `Slid to N ✓` / `Slid to N · not double` in C), Confetti win card + Play again + 3 stars and the 10-fruit shared tray. Fruit per board: apple, banana, lemon, watermelon. Every right answer shows the two equal groups (`shown + shown = answer`):
  - **A Butterfly wing mirror** — sunny flower meadow (sky, sun, 2 drifting clouds, hills, grass, 4 flowers) with a big friendly CSS butterfly: its open left wing shows the numeral badge + `shown` realistic fruit stickers; its right wing starts as a thin dashed folded outline. Scattered meadow **leaf cards** are the options. Tap the leaf showing the double → the right wing **unfolds mirroring the same fruit group** (same `shown` fruit stickers pop in at 60 ms stagger), a honey ribbon `shown + shown = answer` pops, the butterfly flutters, 6 sparks, helper green `Double {shown} is {answer} — two groups of {shown}!`, hold; wrong leaf → coral wobble + `Try again!` + 900 ms lock (wing stays folded).
  - **B Twin orchard baskets** — orchard table (sky, sun, 2 clouds, hills, apple tree, wooden table) with two wicker baskets: the left holds the numeral tag + `shown` fruit group; the right is empty with a honey dashed tag slot; option number tags sit in a tray. **Drag** (fixed rotated tag ghost, dimmed source, honey-hot basket slot, calm drop-away, 8 px threshold) **or tap** the right tag onto the empty basket: right → tag snaps green, the right basket fills with `shown` more matching fruit stickers (45 ms stagger), honey banner `shown + shown = answer`, 6 sparks, helper green, hold; wrong tag → coral shake + `Try again!` + 900 ms lock.
  - **C Bunny's bead-wire double** — sunny garden with a wooden **bead-wire number line 0–20** (21 integer tick stops; prominent labels 0,2,…,20), a large honey bead with a ≥44 px chunky handle starting at 0, a card with the numeral + `shown` fruit stickers, and shared realistic bunny `face.happy` peeking near the wire end. **Drag the bead** along the wire (nearest-tick snapping; release auto-checks) **or tap anywhere on the wire** to send the bead to the nearest tick: right tick (`2 × shown`) → bead glows green, two equal groups of `shown` fruit pop out with ribbon `shown + shown = answer`, 6 sparks, helper green `Double {shown} is {answer}!`, Bunny hop, hold; wrong tick → bead stops wobble coral + `Try again!` + 900 ms lock (drag/tap ignored), then springs back to 0 (misses counted).
  - Sticker/art note: no new art keys or messages; reuse the 10 approved shared realistic `fruit.*` stickers via `FruitArt` for both equal groups, and shared bunny `face.happy` in C only.
  - Verified all three variants end-to-end (**1585 checks** across 11 sections, locales it/ro/de 34 each): static boards; shell/banner/tabs/tray/switcher/URL/history/tab resets/mid-hold + mid-drag switches; desktop A/B/C full 4-board runs (wrong + sync lock probes, right + hold, wing unfold/mirror fruit, B drag ghost/hot/calm drop-away + drop-right + tap, C wire drag snapping + wire-tap path, wins + Play again + Reset mid-hold); reduced-motion runs (A to win with Confetti 0, B/C board 1→2); mobile 390×844 touch full 4-board tap runs A/B/C; 11 shared WebPs (10 fruits + bunny) 200 `image/webp`. Zero page/console errors, zero bad responses.

- **Pick (user, 2026-12-20):** chose **C Bunny's bead-wire double**; Round-2 bead-wire interaction + sticker/UI iterations are in progress on `prototype/double-number/round-2`.

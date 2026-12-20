# Game: Compare numbers (`compare-numbers`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** 26 compare-numbers round 2 (snail speed-race iterations) in progress 2026-12-20, alongside the other two Numbers round-2 lanes and 30 how-many-more round 1.
**Order:** 26 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `numberCard`; web `src/routes/play/compare-numbers/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See two numbers. Tap the bigger one — or the smaller one.

## Question

Redesign **Compare numbers** (`compare-numbers`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `compare-numbers` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/compare-numbers/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/compare-numbers/round-1` (`2f1bb39`, pushed; dev port 5248), all over the same four demo boards mirroring the level ladder and validated against `COMPARE_LEVELS`: Board 1 Level 1 · ask bigger · 2 vs 4 → 4 ("Which number is bigger?"); Board 2 Level 4 · ask smaller · 7 vs 5 → 5 ("Which number is smaller?"); Board 3 Level 7 · ask bigger · 14 vs 18 → 18; Board 4 Level 10 · ask smaller · 63 vs 58 → 58 — with localized prompt composed from `cmp_prompt_lead` + `cmp_prompt_bigger`/`cmp_prompt_smaller` + `cmp_prompt_tail`, hints `cmp_hint_bigger`/`cmp_hint_smaller`, `cmp_name`, back link (`allLevels`) and `correctTap`/`tryAgain` (prototype helpers English by design; no new messages), 900 ms wrong lock (no fail state, misses counted), 1040 ms hold then honey pip, 6 sparks, Reset, state panel (`Picked`, `0 / 1` → `1 / 1`, choices `Picked N ✓` / `Picked N · not bigger|smaller`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Bunny's see-saw meadow** — sunny playground meadow (sky, pulsing sun, 2 drifting clouds, hills, grass, picket fence, 4 flowers, 2 butterflies) with a chunky honey/red plank on a triangular fulcrum; two big cream/honey seat cards carry the two huge numerals, and shared realistic bunny `face.happy` referees beside it. Tap the card that is bigger (or smaller): right → the chosen card greens with 6 sparks + helper `Yes! 4 is bigger than 2.` and the see-saw **always tips down toward the bigger number** (even when the smaller card was chosen) + 1040 ms hold; wrong → coral shake, see-saw jiggles, Bunny oops, `Try again!` + 900 ms lock.
  - **B Hungry crocodile river** — sunny riverbank (sky, sun, 2 clouds, hills, grassy bank, blue river with 4 shimmer streaks, reeds, 3 lily pads, 2 rocks) with two floating CSS wooden number fish (left/right) and a friendly CSS crocodile head with an opening jaw. Tap the fish that is bigger (or smaller): right → the chosen fish greens + wiggles with 6 sparks while the crocodile swings its open mouth toward the **bigger** fish + helper green + hold; wrong fish → coral wobble + 3 splash drops, croc oops, `Try again!` + 900 ms lock.
  - **C Snail garden race** — sunny garden path (sky, sun, 2 clouds, hills, grass, 4 flowers, starting line + checkered finish flags/flowers) with two big CSS snails whose spiral shells carry the two numerals. Tap the snail that is bigger (or smaller): right → the chosen snail greens and **slides forward** along its lane to the checkered finish with a happy hop + 6 sparks + helper green + hold; wrong snail → coral wobble + `Try again!` + 900 ms lock (snails stay at the start).
  - Sticker/art note: no new art keys or messages; shared realistic `fruit.*` stickers appear in the tray and win art, shared bunny `face.happy` in A only (numbers are CSS numerals).
  - Verified all three variants end-to-end (**5825 checks** across 10 sections, two green runs, locales it/ro/de 103 combined): static board validation; shell/banner/tabs/tray/switcher/URL/history/tabs reset/timers; desktop A/B/C full 4-board runs with synchronous 900 ms lock probes, hold checks, see-saw tip toward bigger, croc aim toward bigger, snail slide; reduced motion (all three through to a completed win with Confetti 0); mobile 390×844 touch full 4-board runs A/B/C (options ≥44 px, no overflow, win + Play again); 10 fruit WebPs + bunny 200 `image/webp`. Zero page errors, zero console errors, zero HTTP ≥ 400 responses.

- **Pick (user, 2026-12-20):** chose **C Snail garden race** and asked to evolve it into a **speed race**: the numbers are written on the two snails as their speeds; the child taps one snail, the two snails race, and only after the race ends does the game reveal whether the pick was right or wrong. Round-2 speed-race iterations are in progress on `prototype/compare-numbers/round-2`.

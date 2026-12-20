# Game: Skip count (`skip-count`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — [Game: One more (one-more)](23-one-more.md) is still in flight in the same rolling lane (fold of 24 waits for 23 to close).
**Status:** claimed (rolling parallel lane widened to 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with games 21–23 finishing and 25 half-share (user-authorized 5-lane window).
**Order:** 24 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `numberRow`; web `src/routes/play/skip-count/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Count by 2s, 5s, or 10s. Tap the next number in the row.

## Question

Redesign **Skip count** (`skip-count`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `skip-count` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/skip-count/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/skip-count/round-1` (`5cf8382`, pushed; dev port 5243), all over the same four demo boards mirroring the level ladder (Board 1 Level 1 / step 2 / apple / 2, 4 → 6 [options 8, 6; trail 0–10]; Board 2 Level 4 / step 5 / banana / 15, 20 → 25 [30, 25; trail 0–35]; Board 3 Level 7 / step 10 / lemon / 30, 40 → 50 [60, 50; trail 0–70]; Board 4 Level 10 / mixed step 5 / watermelon / 5, 10, 15 → 20 [25, 18, 20; trail 0–30]) with localized `skip_name`, `skip_desc`, `skip_prompt({n})` ("Count by 2. What comes next?"), `skip_hint({n})`, back link (`allLevels`) and `correctTap`/`tryAgain` feedback (prototype helpers stay English by design; no new messages), 900 ms wrong lock (no fail state, misses counted), 1040 ms hold then honey pip fills, 6 sparks, Reset, prototype-state panel (`Hopped`/`Found`/`Stacked`, `0 / 1` → `1 / 1`, choices like `Hopped to 6 ✓` / `Hopped to 8 · not next`), Confetti win card + realistic apple + watermelon + 3 stars and the 10-fruit shared tray:
  - **A Kangaroo's skip-count trail** — warm outback meadow (sky, pulsing sun, 3 drifting clouds, layered hills, curving red-earth trail, gum trees, bushes, flowers, wooden `+{step}` sign); the trail is a row of stepping posts for every multiple of the step from 0 to `trailMax` (6–8 posts), shown numbers' posts honey-marked ✓ with dotted `+{step}` arcs between them, and a CSS kangaroo (ears, snout, tail, feet, pouch) sitting on the last shown post. Posts ≤ last shown are disabled history; tap an ahead post: right → kangaroo hops there, landing post greens + 6 sparks + helper green, hold; wrong ahead post → coral shake + `Try again!` + 900 ms lock.
  - **B Honeycomb number chart** — sunny garden/classroom scene with a wooden-framed **5 × 10 number chart (1–50, row-major)** on an easel, hive/comb motifs, 3 drifting CSS bees and a top strip `shown · ?`. Shown cells are honey-lit ✓, cells ≤ last shown disabled; the child finds and taps the next skip-count number on the chart: right → cell flips green ✓ with a honey `+{step}` chip, 6 sparks, green helper, hold; wrong future cell → coral + 900 ms lock.
  - **C Skip-count fruit crates** — market stall (striped scalloped awning, bunting, sunny sky/sun/clouds, `+{step}` chalkboard, wooden counter); each shown crate holds `step` realistic fruit minis with a wooden plaque showing the cumulative total (2, 4 / 15, 20 / 30, 40 / 5, 10, 15), beside an empty dashed next-crate spot; option crates sit on a pallet. **Drag or tap** the next crate onto the spot (fixed rotated crate ghost, dimmed source, honey-hot hover, calm drop-away): right → the crate lands, its `step` fruit minis pop in (45 ms stagger), plaque greens with a `+{step}` badge, 6 sparks, green helper, hold; wrong crate → coral shake + 900 ms lock.
  - Sticker/art note: no sticker assets, WebPs or art keys generated (819 keys unchanged; 518 sticker keys / 301 legacy unchanged); reuse the 10 approved shared realistic `fruit.*` stickers via `FruitArt` (shared bunny `face.happy` intentionally not used).
  - Verified all three variants end-to-end (**4157 checks** across 10 sections: board rules; shell/banner/tabs/tray; desktop A/B/C full 4-board runs with synchronous 900 ms lock probes, drag ghost/hot/calm drop-away and drop-right for C, holds/advances, wins + Play again; switcher/URL/history/tab reset/timers; reduced motion full runs with hidden bursts/static results/Confetti skipped; mobile 390×844 touch full 4-board runs with ≥44 px targets and `docW = 390`; locales it/ro/de 101 checks combined; 10 fruit WebPs 200 `image/webp`). Zero page errors, zero console errors, zero HTTP ≥ 400 responses.

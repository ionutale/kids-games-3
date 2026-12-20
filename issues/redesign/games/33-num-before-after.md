# Game: Number before / after (`num-before-after`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with 33 num-before-after, 31 make-ten, 32 same-number, 34 money-coins; alongside 30 how-many-more round 2.
**Order:** 33 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `numberCard`; web `src/routes/play/num-before-after/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See a number. Tap the one before or after.

## Question

Redesign **Number before / after** (`num-before-after`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `num-before-after` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/num-before-after/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/num-before-after/round-1` (`ba10b10`, pushed; dev port 5260; base `0aa5523`), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and validated against `NUM_BEFORE_AFTER_LEVELS`: Board 1 Level 1 · ask after · anchor 3 → 4 [5, 4]; Board 2 Level 4 · ask before · anchor 6 → 5 [4, 5, 7]; Board 3 Level 7 · ask after · anchor 9 → 10 [8, 10, 7]; Board 4 Level 10 · ask before · anchor 5 → 4 [3, 4, 6, 2]. Localized asks `numba_ask_before({n})` ("What comes before 5?") / `numba_ask_after({n})` ("What comes after 3?"), `numba_name` as play label, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; 10 shared `fruit.*` via `FruitArt` for tray/win/mini decor + shared bunny `face.happy` via `BunnyFace` in A/B/C), 900 ms wrong lock (option cards/buttons disabled/ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Found`, `0 / 1` → `1 / 1`, `Picked N ✓` / `Picked N · not the neighbour`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Bunny's number path** — sunny garden with a stepping-stone window `max(0, anchor−3)…min(10, anchor+3)`; larger bouncing anchor stone with wooden flag numeral and shared bunny beside it, both adjacent stones show `?`, outer stones keep numerals; wooden flower number cards (`.nba-tile[data-value]`) below. Right card → fills the adjacent before/after stone green with the answer, bunny hops onto it with 6 sparks + honey ribbon `anchor → answer` (e.g. `3 → 4`) + `Yes!` + hold; wrong card → coral shake + bunny stays + lock. Hooks `data-filled="before|after|none"`.
  - **B Missing-number train** — sunny countryside station (stationmaster bunny, signal, fence, platform, engine). Three wagons show `[?] [anchor] [anchor+1]` for before or `[anchor−1] [anchor] [?]` for after; the empty wagon is dashed with `?` and a small `←`/`→` pennant sits beside it. Platform ticket cards are the options. Right ticket → fills the dashed wagon green with the numeral, train puffs and chugs one wheel-turn, 6 sparks, ribbon `9 → 10`, stationmaster waves, hold; wrong ticket → coral shake + lock.
  - **C Neighbour lifts** — toy-building treehouse lift with numbered floors 1–10 stacked vertically (1 bottom, 10 top), a honey lift car carrying bunny + current floor numeral (anchor), and a wooden call panel with floor-number buttons. Right call button → `data-phase="travel"` for 640 ms while the car smoothly climbs/descends one floor to the target, target floor lights green with the answer, 6 sparks, ribbon, hold; wrong button → coral wobble + car jiggles in place + 900 ms lock. Reduced motion jumps the car instantly to target.
  - Verified all three variants end-to-end (**9074 checks** across 10 sections, 24 screenshots, locales it/ro/de 96 combined): board rules; shell/banner/tabs/tray/assets; desktop A/B/C full 4-board runs (localized ask prompts per board, sync 900 ms lock probes, ~110/255/745 ms hold probes, 640 ms lift travel probe, B wagon sequences, C floor positions, wins + Play again); switcher/URL/history/tab resets/mid-travel/mid-hold/mid-lock timers; reduced motion (static lift jump/Confetti 0); mobile 390×844 touch full 4-board runs (fits, ≥44 px, wins); 10 fruit WebPs + bunny 200 `image/webp`. Zero page errors, zero console errors, zero HTTP ≥400. Awaiting the user's pick.

- **Pick (user, 2026-12-20):** chose **B Missing-number train** from the Round-1 mechanics; Round-2 train interaction + sticker/UI iterations are in progress on `prototype/num-before-after/round-2`.

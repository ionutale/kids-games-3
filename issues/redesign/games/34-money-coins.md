# Game: Money coins (`money-coins`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with 34 money-coins, 31 make-ten, 32 same-number, 33 num-before-after; alongside 30 how-many-more round 2.
**Order:** 34 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `coin`; web `src/routes/play/money-coins/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Match a coin to its value: 1, 5, or 10.

## Question

Redesign **Money coins** (`money-coins`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `money-coins` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/money-coins/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/money-coins/round-1` (`a386dfc`, pushed; dev port 5261; base `0aa5523`), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and covering both modes: Board 1 Level 1 · coin-to-value · coin 5 → 5 [1, 5]; Board 2 Level 4 · coin-to-value · coin 10 → 10 [10, 5, 1]; Board 3 Level 7 · value-to-coin · value 1 → coin 1 [1, 5, 10]; Board 4 Level 10 · value-to-coin · value 5 → coin 5 [10, 5, 1]. Localized prompt `money_prompt_value` ("How much is this coin?") for coin-to-value and `money_prompt_coin` ("Which coin is this much?") for value-to-coin, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; coins use existing shared `CoinArt` component 1/5/10; shop/win context reuses 10 shared `fruit.*` via `FruitArt` + shared bunny `face.happy` in A/C), 900 ms wrong lock (options/drag ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Matched`, `0 / 1` → `1 / 1`, `Matched N ✓` / `Picked N · not right`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Bunny's fruit-stand checkout** — sunny market stall (red/cream scalloped awning, bunting, hanging `FRUIT STAND` sign, pulsing sun, 2 drifting clouds, hills, wooden counter, two shared-fruit produce crates, cash register, shared bunny shopkeeper in apron/bow). Coin-to-value: big coin on a honey dish + wooden price cards (`[data-value]`); value-to-coin: wooden price tag numeral + coins in a wicker tray (`[data-coin]`). Right → register bell rings + `DING!`, bunny hops, honey ✓, 6 sparks, green hop, hold; wrong → coral wobble + bunny oops + lock; no drag.
  - **B Toy vending machine** — cheerful rounded toy vending machine (blinking marquee bulbs, glass window with fruit prizes, coin slot, pickup flap, panel). Coin-to-value: window shows the coin + number keypad buttons (`[data-value]`); value-to-coin: lit LED price screen + coin paypad (`[data-coin]`). Right → fast bulbs, capsule with shared fruit drops/bounces into the opened flap, ribbon `5 = 5`, honey ✓, 6 sparks, hold; wrong → machine wobble + coral button + lock.
  - **C Piggy-bank coin sorter** — sunny playroom with bunny, shelf, labelled jars (`1`, `5`, `10`) / wooden piggy bank + price note, coin tray and table. **Drag or tap twist:** coin-to-value: drag the big coin into the matching jar (fixed rotated ghost, dimmed source, honey-hot jar, calm drop-away) or tap the jar (`[data-value]`); value-to-coin: drag the matching coin into the piggy bank slot (hot pulsing slot) or tap the coin (`[data-coin]`). Right → green jar/piggy glow + shine + ✓ + 6 sparks + bunny hop, hold; wrong → coral wobble + 900 ms lock ignoring taps/drags; no answer printed by options beyond coin faces/jar labels.
  - Sticker/art note: no new art keys/messages; coins use existing `CoinArt` (1/5/10), shared 10 realistic `fruit.*` for shop/win/tray and shared bunny `face.happy` in A/C.
  - Verified all three variants end-to-end (**2453 checks** across 10 sections, 21+ screenshots, locales it/ro/de 96 combined): board validation both modes; shell/banner/tabs/tray/switcher/URL/history/tab + mid-hold/mid-lock/mid-drag resets; desktop A/B/C full 4-board runs covering both modes, sync 900 ms lock probes, hold pip wait, C drag ghost/hot/cancel/drop + tap, B dispense; reduced motion incl. C drag; mobile 390×844 touch full 4-board tap runs A/B/C (no overflow, options ≥44 px, wins); assets 11 shared WebPs 200 `image/webp`; zero page errors, zero console errors, zero HTTP ≥400. Awaiting the user's pick.

- **Pick (user, 2026-12-20):** chose **A Bunny's fruit-stand checkout** from the Round-1 mechanics; Round-2 fruit-stand interaction + sticker/UI iterations are in progress on `prototype/money-coins/round-2`.

# Game: Same number? (`same-number`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with 32 same-number, 31 make-ten, 33 num-before-after, 34 money-coins; alongside 30 how-many-more round 2.
**Order:** 32 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/same-number/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Two piles. Tap same or different.

## Question

Redesign **Same number?** (`same-number`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `same-number` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/same-number/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/same-number/round-1` (`a437132`, pushed; dev port 5259; base `0aa5523`), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and validated against `SAME_NUMBER_LEVELS`: Board 1 Level 1 · apple · left 3, right 3 → same [same, different]; Board 2 Level 4 · banana · left 4, right 5 → different [different, same]; Board 3 Level 7 · lemon · left 6, right 6 → same [same, different]; Board 4 Level 10 · watermelon · left 8, right 10 → different [different, same]. Localized prompt `samenum_prompt` ("Same number or different?"), localized answer words `samenum_same` / `samenum_different` on controls, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; 10 shared `fruit.*` via `FruitArt` + shared bunny `face.happy` in A/B), 900 ms wrong lock (answer controls disabled/ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Checked`, `0 / 1` → `1 / 1`, `Same ✓` / `Different ✓` or `Picked Same · not right`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Picnic twin plates** — sunny picnic meadow (pulsing sun, 2 drifting clouds, hills, grass, red gingham blanket, wicker hamper, flowers, butterflies, shared bunny picnicking); two wooden plates hold the realistic fruit piles; wooden `Same` / `Different` signs. Right sign → staggered honey SVG one-to-one links draw between matching fruit across the plates (same: every fruit linked; different: `min(left,right)` pairs linked while leftover fruit glow coral/honey and bounce), signs green, 6 sparks, bunny hop, hold; wrong sign → coral wobble + `Try again!` + 900 ms lock.
  - **B Bunny's buddy-pair trays** — sunny farmhouse porch table with wooden crates left/right, a central honey **Pair tray** and shared bunny helper. **Manual pairing:** tap one fruit in one crate then one in the other (either order; same-side tap switches/deselects; honey selection ring; 220 ms busy guard), the pair forms a buddy pair card flying into the Pair tray (pair count increments, both crates shrink). Signs start asleep/disabled; when one crate empties (or both), the signs wake. Wrong sign → coral wobble + 900 ms lock (pairing preserved); right → signs green, pair cards glow, leftover fruit on the bigger crate glow coral/honey and bounce, 6 sparks, bunny hop.
  - **C Number-bot scanner** — toy-factory checkout with friendly CSS boxy number-bot (screen face, blinking antenna, rotating arms, panel lights), conveyor belt, two glass scanner windows holding the piles, chunky console `Same` / `Different` buttons. Right press → scanner beam sweeps both windows while honey one-to-one links draw at 45 ms stagger, the bot screen shows the localized answer word in green, arms raise, 6 sparks, hold; wrong → coral screen/button + robot shake + `Try again!` + 900 ms lock.
  - Verified all three variants end-to-end (**8310 checks** across 10 sections, 24 screenshots, locales it/ro/de 312 combined): board rules; shell/banner/tabs/tray/assets; desktop A/B/C full 4-board runs (async sync 900 ms lock probes, B pairing busy guard/deselect/reverse order/wake, hold probes, links/beam); switcher/URL/history/timers (mid-pair/mid-scan/mid-hold/mid-wrong switches + resets); reduced motion full runs with Confetti skipped; mobile 390×844 touch full 4-board runs (≥44 px targets, no horizontal overflow, wins); locales; 10 shared WebPs + bunny 200 `image/webp`. Zero page errors, zero console errors, zero HTTP ≥400. Awaiting the user's pick.

- **Pick (user, 2026-12-20):** chose **A Picnic twin plates** from the Round-1 mechanics; Round-2 twin-plate interaction + sticker/UI iterations are in progress on `prototype/same-number/round-2`.

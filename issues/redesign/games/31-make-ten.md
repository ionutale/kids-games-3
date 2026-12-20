# Game: Make 10 (`make-ten`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with 31 make-ten, 32 same-number, 33 num-before-after, 34 money-coins; alongside 30 how-many-more round 2.
**Order:** 31 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `numberCard`; web `src/routes/play/make-ten/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See a number. Tap what makes 10.

## Question

Redesign **Make 10** (`make-ten`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `make-ten` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/make-ten/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/make-ten/round-1` (`535b8dc`, pushed; dev port 5258; base `0aa5523`), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and validated against `MAKE_TEN_LEVELS`: Board 1 Level 1 · apple · shown 9 → 1 [1, 2]; Board 2 Level 4 · banana · shown 7 → 3 [8, 3, 4]; Board 3 Level 7 · lemon · shown 4 → 6 [6, 7, 5, 9]; Board 4 Level 10 · watermelon · shown 6 → 4 [5, 4, 6, 3, 8] — with localized `maketen_name`, `maketen_prompt` ("What makes 10?"), `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; 10 shared `fruit.*` via `FruitArt` + shared bunny `face.happy` in B/C), 900 ms wrong lock (tiles ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Made`, `0 / 1` → `1 / 1`, choices `Made 10 with N ✓` / `Picked N · not 10`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Ten-frame orchard** — sunny apple-orchard stall/garden (pulsing sun, 2 drifting clouds, hills, grass, apple tree + fence, flowers, butterflies, wicker basket); big wooden 2 × 5 **ten-frame** shows `shown` realistic fruit and empty dashed honey cells; wooden number tiles below. Right tile → remaining cells fill with `answer` fruit at 45 ms stagger, frame + honey ribbon `9 + 1 = 10` green, 6 sparks, `Yes!`, hold; wrong tile → coral shake + `Try again!` + 900 ms lock.
  - **B Bunny's hop to 10** — sunny garden **stepping-stone path 0–10** (11 labelled stones) with empty honey dots toward 10, shared bunny `face.happy` starting on the `shown` stone (9), floating numbered balloons as options. Right card → bunny hops `answer` stones one at a time at 65 ms/hop (max 10 hops ~650 ms), stone 10 glows green, honey ribbon `shown + answer = 10`, 6 sparks, joy-hop, hold; wrong card → bunny oops + coral card + 900 ms lock.
  - **C Make-ten balance** — sunny market garden with a wooden **two-pan balance**; left pan holds `shown` realistic fruit, right pan empty; paper produce tags are the options. Right tag → `answer` fruit drop into the right pan at 45 ms stagger, beam levels perfectly, honey ribbon + 6 sparks + green helper, hold; wrong tag → fading ghost fruit and the scale tips toward the heavier pan (`expectedTilt`: total < 10 → left, > 10 → right), coral wobble + `Try again!` + 900 ms lock, then settles back.
  - Verified all three variants end-to-end (**2308 checks** across 11 sections, 21 screenshots, locales it/ro/de 81 combined): board validation; shell/banner/tabs/tray/switcher/URL; mid-hold/mid-hop switches + Reset; desktop A/B/C full 4-board runs (sync 900 ms lock probes, right fills/hops/balances + ribbon + 6 sparks + hold pip wait + advance, C tilt direction, wins + Play again); shared assets 11 WebPs; reduced motion; mobile 390×844 touch full 4-board tap runs A/B/C; zero page errors, zero console errors, zero HTTP ≥400. Awaiting the user's pick.

- **Pick (user, 2026-12-20):** chose **A Ten-frame orchard** from the Round-1 mechanics; Round-2 ten-frame interaction + sticker/UI iterations are in progress on `prototype/make-ten/round-2`.

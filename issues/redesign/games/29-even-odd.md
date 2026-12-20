# Game: Even or odd (`even-odd`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** 29 even-odd round 2 (buddy-crate iterations) in progress 2026-12-20, alongside the other two Numbers round-2 lanes and 30 how-many-more round 1.
**Order:** 29 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/even-odd/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Count the pile. Tap even or odd.

## Question

Redesign **Even or odd** (`even-odd`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `even-odd` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/even-odd/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/even-odd/round-1` (`a57d37b`, pushed; dev port 5252), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and validated against `EVEN_ODD_LEVELS`: Board 1 Level 1 · apple · count 3 → odd [options even, odd]; Board 2 Level 4 · banana · count 6 → even [odd, even]; Board 3 Level 7 · lemon · count 7 → odd [even, odd]; Board 4 Level 10 · watermelon · count 10 → even [odd, even] — with localized prompt `evenodd_prompt` ("Even or odd?"), hint `evenodd_hint`, option words `evenodd_even` / `evenodd_odd`, `evenodd_name`, back link (`allLevels`) and `correctTap`/`tryAgain` (prototype helpers English by design; no new messages; state panel keeps English Even/Odd words for deterministic tests), 900 ms wrong lock (no fail state, misses counted), 1040 ms hold then honey pip, 6 sparks, Reset, state panel (labels `Paired` / `Packed` / `Sorted`, `0 / 1` → `1 / 1`, choices `Even ✓`/`Odd ✓` or `Picked Even|Odd · not right`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Bunny's pairing picnic** — sunny picnic scene (sky, sun, 2 CSS clouds, hills, meadow, 4 flowers, 2 butterflies, red gingham blanket, wicker hamper), a wooden platter holding the `count` realistic fruit stickers and shared bunny `face.happy` beside it; wooden Even/Odd signs start greyed/disabled. Phase 1: tap the platter (600 ms busy guard) → the fruit lay out into **honey-loop pairs** (2 columns; an odd leftover sits alone in a dashed honey ring with a tiny wiggle), then the Even/Odd signs wake. Phase 2: tap Even or Odd: right → sign greens, all pair loops light green (odd: lone fruit gets a honey “1 left over!” badge), 6 sparks, helper green (`6 is even — every fruit has a partner!` / `7 is odd — one fruit is left over!`), hold; wrong sign → coral shake + `Try again!` + 900 ms lock (signs locked; pairing stays; misses counted).
  - **B Buddy crates** — sunny packing porch (window/sun/clouds, wooden crate of loose tappable fruit, honey-wood buddy tray, Even/Odd tags asleep). The child **taps pairs of fruit** manually: first tap lifts/selects a fruit (honey ring; tapping it again deselects), second tap links the pair into a honey loop that slides into the buddy tray as a pair card (240 ms in-flight guard ignores extra taps); repeat until 0 (even) or 1 lonely fruit (odd) remains, then the Even/Odd tags wake. Tap the right tag → tag greys green? (greens), pair cards glow (odd: lone fruit gets a “1 left over!” badge), 6 sparks, helper green (`Every fruit has a buddy — 6 is even!` / `One fruit is left over — 7 is odd!`), hold; wrong tag → coral + `Try again!` + 900 ms lock.
  - **C Number-bot sorting belt** — toy robot factory with an animated conveyor belt carrying the fruit, a friendly boxy CSS number-bot (screen eyes/smile, blinking antenna, arms) and two big chutes/bins: teal **Even** and blue-coral **Odd** labelled with localized `evenodd_even()` / `evenodd_odd()`. Single phase: tap the right bin → the fruit slide along the belt into that bin (50 ms stagger), the chosen bin greens, robot smiles, 6 sparks, helper green, hold; wrong bin → chosen bin wobbles coral, robot surprised, `Try again!` + 900 ms lock (bins locked; fruit stays on belt; misses counted).
  - Sticker/art note: no new art keys or messages; reuse the 10 approved shared realistic `fruit.*` stickers via `FruitArt` and shared bunny `face.happy` in A only.
  - Verified all three variants end-to-end (**2565 checks** across 10 sections, locales it/ro/de 87 combined): board rules; shell/banner/tabs/tray/switcher/URL/keyboard/tab resets/mid-hold + mid-lock switches; desktop A/B/C full 4-board runs (exact pile counts, pairing/tray pair counts, deselect, tags waking, sync 900 ms lock probes, right results + hold, wins + Play again); reduced motion; mobile 390×844 touch full 4-board tap runs A/B/C (fruit/signs/bins ≥44 px, no overflow, win + Play again); 11 shared WebPs 200 `image/webp`. Zero page errors, zero console errors, zero bad responses.

- **Pick (user, 2026-12-20):** chose **B Buddy crates**; Round-2 buddy-crate interaction + sticker/UI iterations are in progress on `prototype/even-odd/round-2`.

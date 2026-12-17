# Game: What comes next? (`pattern`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: Memory (memory)](07-memory.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 08 of 101 — free set

**Area:** Logic · **Access:** Free
**Current shape:** kind `choice`; native `pattern`; web `src/routes/play/pattern/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Colors in a row. Tap the color that comes next.

## Question

Redesign **What comes next?** (`pattern`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `pattern` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/pattern/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/pattern/round-1` (`006db93`, pushed) over the same three demo rows (ABAB with 2 choices: `red, blue, red, blue → red`; ABC with 3 choices: `red, blue, yellow → red`; long AABB with 6 shown + 3 choices: `green, green, orange, orange, green, green → orange`), using the generated realistic shared shape stickers (`ShapeArt` circles — the same shape across a row so color is the only varying attribute) and the `StickerFace` realistic bunny face:
  - **A Pattern train** — colored shape-sticker freight cars repeat along a toy wooden train (CSS engine with cab, boiler, funnel, wheels and smoke puffs, sun, drifting clouds, grassy bank, rails, wooden platform and sky scene); the last car is an empty dashed “?” wagon. Large wooden flatbed candidate wagons with wheels (2/3 options) sit on the platform; tapping one rolls the right sticker into the last car with a pop, five mini sparkles, green ring and a puffing/chuffing engine (“Yes!”); a wrong wagon wobbles coral and rolls back during a 900 ms locked pause (“Try again!”). Next puzzle / Finish puzzles advance the rows; done screen “Pattern train complete!” with Play again.
  - **B Bead bracelet** — colored shape-sticker beads repeat on a threading lace (string line behind the beads) with curved repeat-chunk brackets under every complete unit in the shown beads (2 brackets under ABAB, 1 triple bracket under ABC, 1 quad bracket under the first 4 of AABB's 6) and a wooden bead tray of option beads; tapping the right loose bead threads it into the dashed empty bead with a spin-in, five sparkles, green rings and ties the lace with a bow (“Bracelet tied! The colors repeat.”); a wrong bead wobbles coral during the 900 ms pause. The repeat chunk is also shown in the state panel (e.g. “2 brackets · red, blue”). Done screen “Bead bracelet complete!” with Play again.
  - **C Bunny's pattern path** — colored shape-sticker stepping stones cross a pond (sky, cloud, sun, grass bank, pond water, ripples under each stone, dashed empty “?” stone and a dock of option stones); a wrong stone wobbles coral during the 900 ms pause; the right stone plops into the path with a pop and five sparkles, then Bunny (realistic `StickerFace` happy bunny, positioned by measuring the lane and stones) hops from the start above every stone in order (195 ms per hop, stone bobs under Bunny, Next/Finish hidden until the hop finishes) to the far bank; done screen “Bunny's path complete!” with Play again.
  - Verified all three end-to-end in English: initial row aria labels, option counts/colors, state panels; wrong → coral + “Try again!” + 900 ms lock then reset; right → filled slot + sparkles + “Yes!” + chosen/dim options + state sequence/next value/result; all 3 rows (shown 4, 3 and 6 + answer slot; 2, 3 and 3 options), row transitions and Finish puzzles → done screen → Play again reset to row 1; B bracket grid spans (`1 / span 2` + `3 / span 2`, `1 / span 3`, `1 / span 4`) and bow; C Bunny starts measured in the lane left of the first stone, hops across all 5 row-1 stones in order (observed `data-stone` 0→4, ~1.0 s), resets to start on row 2/replay and stays inside the scene after finishing; row 3 keeps 6 shown + slot inside the scene with no horizontal overflow on desktop and 390×844 touch, where full 3-row runs per variant work via taps; it/ro/de localized prompt, color aria labels, sequence row labels and correct feedback plus localized color names in state panels; reduced motion disables thread/bow/pop/chuff/engine/hop/stone/wrong animations and the Bunny transition, hides sparkles, and still completes each row; referenced shape sticker and bunny-face WebPs load HTTP 200; zero console errors. **User picked A — Pattern train.**

# Game: Memory (`memory`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: Colors and shapes (color-shapes)](06-color-shapes.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 07 of 101 — free set

**Area:** Logic · **Access:** Free
**Current shape:** kind `memory`; native `memoryGrid`; web `src/routes/play/memory/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Flip two cards that match.

## Question

Redesign **Memory** (`memory`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `memory` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/memory/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/memory/round-1` (`0e0e035`, pushed) over the same three demo boards (2 pairs fruits apple + pear, 3 pairs shapes red circle + blue star + yellow heart, 5 pairs fruits apple + banana + grapes + lemon + cherry), with the generated realistic stickers rendered through the existing `FruitArt`/`ShapeArt`/`StickerFace` components and the jigsaw scene WebPs:
  - **A Peek-a-boo doors** — Concentration as a painted playhouse: tap two little coloured doors to open them and peek at the realistic sticker inside; a matching pair pops with a green ring, its two stickers pop onto the friends shelf above the roof and the pair count advances; mismatched doors turn coral, shake and swing shut after 950 ms (“Try again!”); all pairs → “All pairs found!” + Next board (last: Finish boards → Playhouse complete!).
  - **B Bunny's twin** — visible-target memory: Bunny (realistic bunny face sticker) has turned the first card face up, marked with a bunny-ear badge and mirrored in Bunny's card bubble; flip one hidden paw-print card to find its twin. Wrong card turns coral, shakes and flips back after 850 ms; right card locks green, fills a heart and joins Bunny, then Bunny turns the next remaining card face up after 640 ms (no reflow, copies stay in fixed grid slots); all pairs → Next board (last: Finish boards → Bunny's twins complete!).
  - **C Mystery picture** — Concentration over a hidden realistic jigsaw scene (`sun` for 2 pairs, `flower` for 3 pairs, `tree` for 5 pairs, from `static/stickers/jigsaw/scenes/*.webp`): matched pairs pop away with sparkles leaving transparent rounded gaps that uncover the scene piece by piece; mismatches turn coral and flip back after 950 ms; all pairs gone → the full scene glows green (“picture complete”) + Next board (last: Finish boards → Mystery pictures complete!).
  - Verified all three variants end-to-end in English (wrong → coral + retry + auto flip-back, right → Yes! + shelf/hearts/gaps, all 3 boards with 4/6/10 cards, shelf slots/bunny easel card/embedded scene swap per board, Next board → Finish boards → done screen → Play again resets to board 1), state panel reflects every step (board, pairs, first/target card, wrong/flipped pair, misses, result), deterministic deals, it/ro/de localized labels (“La mela”, “Mărul”, “Birne”), 390×844 touch taps work with no horizontal overflow for all three, reduced motion removes flips/animations and hides sparkles, bunny face parts + fruit/shape stickers + all three jigsaw scene WebPs load HTTP 200, zero console errors. **User picked A — Peek-a-boo doors.**

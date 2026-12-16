# Game: Colors and shapes (`color-shapes`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: Opposites (opposites)](05-opposites.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 06 of 101 — free set

**Area:** Logic · **Access:** Free
**Current shape:** kind `choice`; native `shapeGroup`; web `src/routes/play/color-shapes/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Tap the figure with the right color and shape.

## Question

Redesign **Colors and shapes** (`color-shapes`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `color-shapes` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/color-shapes/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (in progress, user choice pending):** prototyped **A Shape sorter** (post the requested shape sticker into a wooden sorter box — a wish tag shows the phrase; wrong wobbles coral, right drops into the slot with sparkles), **B Sticker maker** (build the requested sticker: pick a shape mold and a paint pot, then press Print sticker; the circle mold is preset on color-only cards; a wrong print shakes gently, the right print pops onto the sticker sheet), and **C Shape hunt** (find the requested shape sticker among 5–8 rotated sticker cards scattered in a playroom scene, including same-shape and same-color distractors) on `prototype/color-shapes/round-1` (`617e041`, pushed), using the existing SVG `ShapeArt` figures as placeholders until the sticker iteration round and five demo cards (color-only, color + shape, same shape, same color, mixed). Verified all three in English (wrong → retry, right → Yes! / Next shape, 5 cards, finish/replay, state panel), it/ro/de localized prompts and labels, 390×844 touch tap with no overflow, reduced motion, no console errors or broken images. User choice pending.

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

- **Round 1 — mechanic (done — reworked):** prototyped **A Shape sorter** (post the requested shape sticker into a wooden sorter box — a wish tag shows the phrase; wrong wobbles coral, right drops into the slot with sparkles), **B Sticker maker** (build the requested sticker: pick a shape mold and a paint pot, then press Print sticker; the circle mold is preset on color-only cards; a wrong print shakes gently, the right print pops onto the sticker sheet), and **C Shape hunt** (find the requested shape sticker among 5–8 rotated sticker cards scattered in a playroom scene, including same-shape and same-color distractors) on `prototype/color-shapes/round-1` (`617e041`, pushed), using the existing SVG `ShapeArt` figures as placeholders until the sticker iteration round and five demo cards (color-only, color + shape, same shape, same color, mixed). Verified all three in English (wrong → retry, right → Yes! / Next shape, 5 cards, finish/replay, state panel), it/ro/de localized prompts and labels, 390×844 touch tap with no overflow, reduced motion, no console errors or broken images. The user asked to **rework all three** mechanics and moved on to round 2.

- **Round 2 — mechanics rework (done):** prototyped three NEW mechanics on `prototype/color-shapes/round-2` (`4503730`, pushed), now with the generated realistic 3D shape stickers rendered automatically by the sticker pipeline (`static/stickers/shapes/*.webp`): **A Prize claw** (steer a toy claw over three shapes with ◀ ▶ arrows or by tapping a shape, then press Grab! — a wrong grab bounces and shakes, the right one is picked up by the claw and lifted with sparkles), **B Midnight shelf** (a dark shelf hides the colors and shows only silhouettes; move the pointer or finger as a flashlight to reveal the true colors, then tap the asked shape; when right the lights come on with sparkles — on the same-shape card the circles look identical in the dark, so the light is the only way to tell the colors apart), and **C Magnet pond** (drag the magnet wand onto one of three lily-pad shapes or tap a shape to catch it — a wrong catch wobbles and the wand springs back, the right one lifts out with sparkles and fills a catch tray). Same five demo cards as round 1. Verified all three in English (wrong → retry, right → Yes! / Next shape, 5 cards, finish/replay, state panel), it/ro/de localized prompts and labels, 390×844 touch tap with no overflow, reduced motion, realistic sticker WebPs loaded, no console errors. **User picked A — Prize claw.**

- **Round 3 — interaction + sticker/UI iterations (in progress, user choice pending):** prototyped three Prize-claw iterations on `prototype/color-shapes/round-3` (`015c400`, pushed), all using the generated realistic 3D shape stickers and the same five demo cards: **A Classic arcade claw** (coral cabinet with marquee bulbs + phrase ticket, glass window with glare, glossy shape prizes, yellow ◀ ▶ arrows + big Grab! button, tap-a-shape also slides the claw; claw drops, picks, lifts with sparkles and collects a sticker stub in a ticket strip), **B Toy crane truck** (outdoor sandbox with a wooden beam; drag the crane hook along the beam or tap a block, then press the Lift! lever; wrong blocks wobble in the sand and the hook shakes, right ones lift and load into the shape truck's dump-bed slots), **C UFO catcher** (pastel night-sky scene where a friendly saucer drifts slowly back and forth above three glowing shapes; press Beam! when the saucer is over the asked shape, or tap a shape directly; wrong beams fizzle, right ones lift the shape up into the saucer with stars; reduced motion stops the drift and allows tap + Beam). Verified all three in English (wrong → retry, right → Yes! / Next shape, 5 cards, finish/replay, state panel, hook drag on B, drifting/Beam timing on C), it/ro/de localized prompts/labels, 390×844 touch tap with no overflow, reduced motion (static saucer), realistic sticker WebPs loaded, no console errors. User choice pending.

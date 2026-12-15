# Game: More or less (`more-less`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: Count the fruit (count-fruit)](02-count-fruit.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 03 of 101 — free set

**Area:** Numbers · **Access:** Free
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/more-less/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Two groups of fruit. Tap the one with more, or the one with fewer.

## Question

Redesign **More or less** (`more-less`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `more-less` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/more-less/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done):** prototyped A Pair up (tap one fruit from each group to pair them 1:1; leftover fruit shows the bigger group, then tap that group), B Balance scale (two pans on a seesaw; predict which side has more/fewer and the beam tips toward the heavier side), C Three plates (compare three plates at once and tap the most/fewest) on `prototype/more-less/round-1` (`03c2003`, pushed). User chose **B — Balance scale**.
- **Round 2 — iteration (in progress):** 3 interaction + sticker/UI iterations of Balance scale on `prototype/more-less/round-2` (pushed), reusing the realistic shared `fruit.*` stickers and the StickerFace bunny: **A Classroom balance** (hanging wooden pans, tap a pan; beam tips, pans counter-rotate to stay level), **B Count & weigh** (market scale; tap fruit to tag numbered count dots, then tap a plate), **C Bunny seesaw** (park seesaw; tap a side, Bunny hops on and the plank tips to the heavier side / wobbles on a miss). **User chose A — Classroom balance**; asking whether to iterate again before folding it into the real game.

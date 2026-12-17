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

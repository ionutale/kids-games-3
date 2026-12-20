# Game: Tens and ones (`place-value`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with 27 place-value; 22 one-less round 5, 26 compare-numbers, 28 double-number, 29 even-odd.
**Order:** 27 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `placeValue`; web `src/routes/play/place-value/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See tens rods and ones cubes. Tap the number — or count the tens or ones.

## Question

Redesign **Tens and ones** (`place-value`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `place-value` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/place-value/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

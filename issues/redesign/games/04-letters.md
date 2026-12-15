# Game: First letters (`letters`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: More or less (more-less)](03-more-less.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 04 of 101 — free set

**Area:** Letters · **Access:** Free
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/letters/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** What letter does the fruit start with? Tap it.

## Question

Redesign **First letters** (`letters`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `letters` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/letters/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (in progress):** prototyped A Letter baskets (tap a fruit, then tap the basket labelled with its first letter; sort three fruits per round), B Missing-letter stamps (the fruit word shows a blanked first letter; tap the letter stamp that completes the word), C Letter hunt (find the fruit's first letter sticker among seven scattered letter stickers in a picnic scene) on `prototype/letters/round-1` (pushed), using the realistic shared `fruit.*` stickers and all four locale word/initial data. User choice pending.

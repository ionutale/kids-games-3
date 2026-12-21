# Game: Above and below (`above-below`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-above-below` on `prototype/above-below/round-1`.
**Order:** 56 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemColumn`; web `src/routes/play/above-below/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See three fruits in a stack. Tap above, below, or between.

## Question

Redesign **Above and below** (`above-below`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `above-below` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/above-below/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-above-below` on branch `prototype/above-below/round-1`, dev port 5310. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/above-below/round-1` (`cda2a84`, pushed; dev port 5310; base `b498a45`). Three mechanics: **A Orchard tree ladder** (sunny orchard, wooden ladder with 3 fruit planks, tap fruit in named place), **B Bunny's market lift** (market hall with 3 shelf floors, call the lift floor whose fruit is in named place), **C Bunny's fruit crane** (toy claw cabinet, ▲/▼ basket move + Pick). 4 demo boards from seeded `pickRounds` validated in lib; shared `FruitArt`/`BunnyFace`/`Confetti`. 1397 checks passed, zero errors; 19 shots in `above-below-r1-shots/`. Try `http://100.95.171.37:5310/en/play/above-below/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Orchard tree ladder** from the Round-1 mechanics; fold now.


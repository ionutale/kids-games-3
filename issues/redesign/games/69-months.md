# Game: Months of the year (`months`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-months` on `prototype/months/round-1`.
**Order:** 69 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `mixed`; native `itemRow`; web `src/routes/play/months/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Put the months in order. Later levels: drag missing months into place.

## Question

Redesign **Months of the year** (`months`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `months` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/months/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-months` on branch `prototype/months/round-1`, dev port 5323. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/months/round-1` (`9023de6`, pushed; dev port 5323; base `b498a45`). Three mechanics: **A Month train** (sunny railway station, tap month carriage tile to couple to train or into open year-train carriage), **B Seasons garden wheel** (fenced garden with 12-station year wheel, tap/drag month seed into open spot), **C Calendar wall** (ring-bound calendar, flip month cards ◀ ▶ then confirm with `Yes!`). 4 demo boards derived from seeded `pickRounds`; shared `FruitArt`/`BunnyFace`/`Confetti`. 1349 checks passed, zero errors; 19 shots in `months-r1-shots/`. Try `http://100.95.171.37:5323/en/play/months/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Seasons garden wheel** from the Round-1 mechanics; fold now.


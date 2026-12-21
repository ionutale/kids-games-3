# Game: Sort by color (`sort-color`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-sort-color` on `prototype/sort-color/round-1`.
**Order:** 58 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `sort`; native `itemRow`; web `src/routes/play/sort-color/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Tap a shape, then tap its color group.

## Question

Redesign **Sort by color** (`sort-color`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sort-color` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sort-color/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-sort-color` on branch `prototype/sort-color/round-1`, dev port 5312. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/sort-color/round-1` (`c81df6d`, pushed; dev port 5312; base `b498a45`). Three mechanics: **A Bunny's toy bins** (playroom shelf, pick a shape then tap its matching color bin), **B Sorting station** (workshop conveyor auto-presents the next shape; tap its matching color chute directly), **C Garden baskets** (crate of shapes + colored wicker baskets; drag shape onto matching basket or tap-then-tap). 4 seeded demo boards validated against `SORT_LEVELS`/`pickRounds`; 560 ms non-final snap, 1040 ms final hold, 900 ms lock; localized it/ro/de/en. 1390 checks passed, zero errors; 19 shots in `sort-color-r1-shots/`. Try `http://100.95.171.37:5312/en/play/sort-color/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Sorting station** from the Round-1 mechanics; fold now.


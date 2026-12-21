# Game: Sort by kind (`sort-kind`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-sort-kind` on `prototype/sort-kind/round-1`.
**Order:** 59 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `sort`; native `itemRow`; web `src/routes/play/sort-kind/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Put animals, food, and toys into the right groups.

## Question

Redesign **Sort by kind** (`sort-kind`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sort-kind` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sort-kind/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-sort-kind` on branch `prototype/sort-kind/round-1`, dev port 5313. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/sort-kind/round-1` (`ed8f0cd`, pushed; dev port 5313; base `b498a45`). Three mechanics: **A Picnic basket sort** (pick the picture, then tap its basket), **B Market crate drop** (sunny stall, one tap on a crate), **C Sorting station** (garden shed with chutes + lever: aim a chute then pull). Shared 4 demo boards from real seeded `pickRounds` rounds; `KindArt` stickers/SVG fallback. 1613 checks passed, zero errors; 19 shots in `sort-kind-r1-shots/`. Try `http://100.95.171.37:5313/en/play/sort-kind/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Picnic basket sort** from the Round-1 mechanics; fold now.


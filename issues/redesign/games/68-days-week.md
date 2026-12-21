# Game: Days of the week (`days-week`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-days-week` on `prototype/days-week/round-1`.
**Order:** 68 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `mixed`; native `itemRow`; web `src/routes/play/days-week/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Put the days in order. Later levels: drag missing days into place.

## Question

Redesign **Days of the week** (`days-week`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `days-week` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/days-week/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-days-week` on branch `prototype/days-week/round-1`, dev port 5322. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/days-week/round-1` (`73b075c`, pushed; dev port 5322; base `b498a45`). Three mechanics: **A Week Train** (sunny station, 7-carriage week train; empty carriages glow one at a time, tap matching day ticket), **B Bunny's week garden** (garden stepping-stone path; drag or tap-then-tap day card onto empty stone), **C Seven days doors** (row of little houses; open an empty door then tap its day tag). 4 demo boards from `getDaysLevel` + seeded `pickRounds` (next + fill incl. L10 5 blanks + tight decoy) validated at module load. 2282 checks passed, zero errors; 19 shots in `days-week-r1-shots/`. Try `http://100.95.171.37:5322/en/play/days-week/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Week Train** from the Round-1 mechanics; fold now.


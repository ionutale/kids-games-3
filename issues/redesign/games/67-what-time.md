# Game: What time? (`what-time`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-what-time` on `prototype/what-time/round-1`.
**Order:** 67 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; native `clock`; web `src/routes/play/what-time/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a clock. Tap morning, day, night — or the hour.

## Question

Redesign **What time?** (`what-time`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `what-time` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/what-time/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-what-time` on branch `prototype/what-time/round-1`, dev port 5321. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/what-time/round-1` (`b9889e6`, pushed; dev port 5321; base `b498a45`). Three mechanics: **A Meadow clock tower** (part-tinted sky, stone clock tower with `ClockArt` face, tap wooden plaque/medallion), **B Balloon sky dial** (conic day-cycle dial with answer balloons around rim to pop), **C Clockmaker picker** (cosy workshop with mini-clock shelf, nudge picker ◀ ▶ then confirm with honey button). 4 demo boards (L1 morning, L4 day, L7 hour 4, L10 hour 10); shared `ClockArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1187 checks passed, zero errors; 19 shots in `what-time-r1-shots/`. Try `http://100.95.171.37:5321/en/play/what-time/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Meadow clock tower** from the Round-1 mechanics; fold now.


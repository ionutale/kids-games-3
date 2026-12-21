# Game: Day or night (`day-night`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-day-night` on `prototype/day-night/round-1`.
**Order:** 70 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `DayNightArt`; web `src/routes/play/day-night/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See the sky. Tap day or night.

## Question

Redesign **Day or night** (`day-night`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `day-night` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/day-night/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-day-night` on branch `prototype/day-night/round-1`, dev port 5324. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/day-night/round-1` (`6eecc4f`, pushed; dev port 5324; base `b498a45`). Three mechanics: **A Sky window** (cosy room wall with round sky window, sunlit Day / moonlit Night shutters), **B Sky sorting baskets** (sunny market meadow, drag or tap floating sky card into Day/Night baskets), **C Sky seesaw** (garden playground wooden seesaw with sun Day seat / moon Night seat). 4 demo boards (L1 sunny, L4 stars, L7 park, L10 city night); shared `DayNightArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1374 checks passed, zero errors; 19 shots in `day-night-r1-shots/`. Try `http://100.95.171.37:5324/en/play/day-night/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Sky window** from the Round-1 mechanics; fold now.


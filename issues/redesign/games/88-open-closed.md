# Game: Open or closed (`open-closed`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-open-closed` on `prototype/open-closed/round-1`.
**Order:** 88 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `OpenClosedArt`; web `src/routes/play/open-closed/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a door, box, or book. Tap open or closed.

## Question

Redesign **Open or closed** (`open-closed`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `open-closed` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/open-closed/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-open-closed` on branch `prototype/open-closed/round-1`, dev port 5377. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/open-closed/round-1` (`71ffdbf`, pushed; dev port 5377; base `4ceac97`). Three mechanics: **A Cozy porch doors** (golden-hour porch, subject in curtained window, two hinged answer doors), **B Playroom switch** (sunny playroom, subject on easel, two-way wooden light switch halves), **C Park basket toss** (sunny park, draggable subject card into two wicker baskets or tap). 4 demo boards (door/box/book, both answers/orders); shared `OpenClosedArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1289 checks passed, zero errors; 19 shots in `open-closed-r1-shots/`. Try `http://100.95.171.37:5377/en/play/open-closed/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Cozy porch doors** from Round 1 and asked to **iterate Round 2 on the A option**.


# Game: New or old (`new-old`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-new-old` on `prototype/new-old/round-1`.
**Order:** 86 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/new-old/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a thing. Tap new or old.

## Question

Redesign **New or old** (`new-old`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `new-old` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/new-old/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-new-old` on branch `prototype/new-old/round-1`, dev port 5375. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/new-old/round-1` (`c1d0f52`, pushed; dev port 5375; base `4ceac97`). Three mechanics: **A Toy shop window** (sunny shop, striped awning, glass display window/pedestal, bunny shopkeeper; tap hanging New/Old price tags), **B Conveyor sorting bins** (sorting room belt/rollers/gears; tap honey New or dusty blue Old crate and the toy slides toward it), **C Repair bench stamps** (cozy workbench pegboard/desk lamp/taped inspection card; press New/Old rubber stamp leaving ink label). 4 demo boards (shiny-shoe/new, worn-shoe/old, fresh-book/new, faded-toy/old); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1317 checks passed, zero errors; 19 shots in `new-old-r1-shots/`. Try `http://100.95.171.37:5375/en/play/new-old/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Toy shop window** from Round 1 and asked to **iterate Round 2 on the A option**.


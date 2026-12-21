# Game: Push or pull (`push-pull`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-push-pull` on `prototype/push-pull/round-1`.
**Order:** 87 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/push-pull/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a motion. Tap push or pull.

## Question

Redesign **Push or pull** (`push-pull`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `push-pull` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/push-pull/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-push-pull` on branch `prototype/push-pull/round-1`, dev port 5376. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/push-pull/round-1` (`3594dc9`, pushed; dev port 5376; base `4ceac97`). Three mechanics: **A Doorway signs** (sunny porch, magic doorway frame with `BatchSceneArt`, wooden Push/Pull plates), **B Workshop lever** (mint toy workshop with projector screen + chunky two-ended lever), **C Away-or-closer lane** (starry lavender lane where the picture card moves away for Push or closer for Pull when tapping arrow pads). 4 demo boards (L1 pull-door, L4 push-swing, L7 pull-rope, L10 push-cart); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1366 checks passed, zero errors; 19 shots in `push-pull-r1-shots/`. Try `http://100.95.171.37:5376/en/play/push-pull/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Doorway signs** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — doorway iterations (built — awaiting user pick):** `prototype/push-pull/round-2` (`99534c2`, pushed; dev port 5392; base `11382af`). Three refinements of A Doorway signs: **A Sunny porch doorway** (bright morning porch: awning, sun rays, birds, fence, cottage window/flower box, plant, doormat, brass crest; drag wooden Push/Pull plate onto magic doorway — 24 px threshold, ghost, drop highlight — or tap), **B Sunset lantern doorway** (golden-hour porch, setting sun, stars, fireflies, paper lanterns, pines, lit window, arched fanlight portal; slide big brass door bolt left/right or tap a side), **C Moonlit step doorway** (night porch, moon, shooting star, fireflies, string lights, fairy lights round frame, post lamp; press and slide across two glowing step pads or tap a pad). 1390 checks passed, zero errors; 22 shots in `push-pull-r2-shots/`. Try `http://100.95.171.37:5392/en/play/push-pull/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny porch doorway** from Round 2 ("A for all"); fold launched on `feat/fold-push-pull`.

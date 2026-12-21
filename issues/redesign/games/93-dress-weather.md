# Game: Dress for weather (`dress-weather`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-dress-weather` on `prototype/dress-weather/round-1`.
**Order:** 93 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `WeatherArt`; web `src/routes/play/dress-weather/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See the weather. Tap a hat for sun, a coat for cold, and more.

## Question

Redesign **Dress for weather** (`dress-weather`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `dress-weather` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/dress-weather/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-dress-weather` on branch `prototype/dress-weather/round-1`, dev port 5382. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/dress-weather/round-1` (`6de67ed`, pushed; dev port 5382; base `4ceac97`). Three mechanics: **A Bunny's dressing room** (cozy interior, weather window, wardrobe rail with outfits), **B Porch pegboard** (striped-awning porch, weather sign, gear on wooden pegs), **C Trail backpack** (sunny trail, weather badge, pack fitting gear from backpack pockets). 4 demo boards from seeded `pickRounds` validated against `CLOTHES_FOR`; shared `WeatherArt`/`ClothesArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1319 checks passed, zero errors; 19 shots in `dress-weather-r1-shots/`. Try `http://100.95.171.37:5382/en/play/dress-weather/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Bunny's dressing room** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — dressing room iterations (built — awaiting user pick):** `prototype/dress-weather/round-2` (`b11b6d6`, pushed; dev port 5398; base `11382af`). Three refinements of A Bunny's dressing room: **A Sunbeam dressing room** (morning room, sunbeams/dust motes, tie-back curtains, bunting, pendant lamp, prints, 3-drawer dresser with perfumes, oval mirror, braided rug; drag outfit onto Bunny's try-on mat or tap), **B Twilight boutique mirror** (dusk violet boutique, velvet drape, gilded oval mirror ringed with 8 glowing bulbs, sconce/floor light pool, hat boxes, rain-streaked window, brass rack; drag hanger outfit to mirror or tap), **C Snow-day attic trunk** (snowy attic nook, frosted dormer with drifting snow, 9 twinkling string lights, pine garland, cocoa/books shelf, glowing lantern, open wooden trunk; drag outfit into trunk or tap). 1471 checks passed, zero errors; 22 shots in `dress-weather-r2-shots/`. Try `http://100.95.171.37:5398/en/play/dress-weather/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunbeam dressing room** from Round 2 ("A for all"); fold launched on `feat/fold-dress-weather`.

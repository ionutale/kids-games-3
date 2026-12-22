# Game: Healthy choice (`healthy-choice`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** closed (folded Sunny meadow drag & tap)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-healthy-choice` on `prototype/healthy-choice/round-1`.
**Order:** 92 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `FoodArt`; web `src/routes/play/healthy-choice/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** Pick a snack that helps your body grow. Treats are okay too — another time!

## Question

Redesign **Healthy choice** (`healthy-choice`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `healthy-choice` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/healthy-choice/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-healthy-choice` on branch `prototype/healthy-choice/round-1`, dev port 5381. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/healthy-choice/round-1` (`455c6f8`, pushed; dev port 5381; base `4ceac97`). Three mechanics: **A Picnic plate pick** (sunny gingham picnic, two snacks on plates; tap the grow snack → lands in basket with ✓), **B Lunchbox pack** (sunny kitchen; pick a snack then tap open lunchbox to pack), **C Garden grow plot** (fenced garden with grow chart; tap the soil plot under the grow snack → sprout pops, chart climbs). 4 demo boards (4 healthy foods, 4 treats, both sides); shared `FoodArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1152 checks passed, zero errors; 19 shots in `healthy-choice-r1-shots/`. Try `http://100.95.171.37:5381/en/play/healthy-choice/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Picnic plate pick** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — picnic plate iterations (built — awaiting user pick):** `prototype/healthy-choice/round-2` (`0a936a6`, pushed; dev port 5397; base `11382af`). Three refinements of A Picnic plate pick: **A Sunny meadow drag & tap** (bright morning meadow, gingham blanket, butterflies; drag a snack with FoodArt ghost onto hot-glowing basket or tap its plate), **B Golden-hour lift & serve** (sunset sky, low sun, string lights, lantern, fireflies, daisy bunny; tap snack to lift then tap glowing basket to serve), **C Starlight flick & tap** (crescent moon, stars, shooting star, nightcap bunny, jar lanterns, fairy-lit basket; flick any plate ≥24 px or tap). 1298 checks passed, zero errors; 23 shots in `healthy-choice-r2-shots/`. Try `http://100.95.171.37:5397/en/play/healthy-choice/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny meadow drag & tap** from Round 2 ("A for all"); fold launched on `feat/fold-healthy-choice`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunny meadow drag & tap** ("A for all") and folded it.
- **Chosen mechanic:** bright morning meadow with gingham blanket and butterflies; drag a snack with `FoodArt` ghost onto the hot-glowing basket or tap its plate; right pick greens/bounces + 6 sparks + 1040 ms hold with pips waiting empty, wrong pick coral wobble + 900 ms lock ignoring taps; language-neutral `↓` drop pill; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-healthy-choice` @ `462a145`, pushed; cherry-picked onto `feat/game-redesign` @ `5038ee2`):** production page rebuilt over real rules (`HEALTHY_LEVELS`, `pickRounds`, `isHealthy`, 10 levels × 3 rounds; `src/lib/healthy-choice.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `FoodArt`, `FruitArt`, `BunnyFace`, `Confetti`).
- **Copy:** +2 keys/locale (`healthy_meadow_hint`, `healthy_meadow_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **3704 checks**, zero errors, 8 shots in `healthy-choice-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (worktree-local rootDirs override due to symlinked `node_modules`).
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Sunny meadow drag-to-basket scene/engine (or tap parity), shared `FoodArt`/`BunnyFace`/win fruit imagesets, and 2 new voice/UI strings (`healthy_meadow_hint`, `healthy_meadow_help`). Prototypes `round-1` (`455c6f8`) and `round-2` (`0a936a6`) remain throwaway history.

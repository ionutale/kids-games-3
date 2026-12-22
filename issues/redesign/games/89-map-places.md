# Game: Map places (`map-places`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-map-places` on `prototype/map-places/round-1`.
**Order:** 89 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `PlaceArt`; web `src/routes/play/map-places/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Hear a place. Tap home, school, park, or store.

## Question

Redesign **Map places** (`map-places`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `map-places` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/map-places/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-map-places` on branch `prototype/map-places/round-1`, dev port 5378. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/map-places/round-1` (`3d9c0fc`, pushed; dev port 5378; base `4ceac97`). Three mechanics: **A Town map pins** (folded paper town map with river/roads/park/compass rose, bunny guide, pinned photo-card places), **B Neighborhood street** (sunny street with houses, lamp posts, trees; places on hanging wooden signboards), **C Bunny's compass wheel** (round compass plaza with cardinal ticks, bunny hub, place tokens around the wheel). 4 demo boards from seeded `pickRounds` (2/3/4/5 options); shared `PlaceArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1407 checks passed, zero errors; 19 shots in `map-places-r1-shots/`. Try `http://100.95.171.37:5378/en/play/map-places/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Town map pins** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — town map iterations (built — awaiting user pick):** `prototype/map-places/round-2` (`2d69caa`, pushed; dev port 5394; base `11382af`). Three refinements of A Town map pins: **A Sunlit atlas desk** (morning honey/oak desk, folded illustrated town map, river shimmer, winding roads, bridge, park trees, houses, dotted trail, compass, sunbeams, bunny guide with hat/scarf; tap polaroid card or drag brass push-pin from tray onto a card, hover/ghost/cancel), **B Moonlit lantern map** (twilight indigo/lantern-gold town map, stars, moon, fairy lights, fireflies, shooting star, glowing windows, nightcap bunny; tap lantern card or pull its card/clip up ≥26 px, honey over glow, Esc cancels), **C Storybook pop-up map** (daylight sky-blue/coral open hardcover book with paper-cut pop-up map, bunny with bow tie, punched photo cards, glowing Pin-it-here ring; tap card or drag photo card onto ring with place label preview). 1872 checks passed, zero errors; 24 shots in `map-places-r2-shots/`. Try `http://100.95.171.37:5394/en/play/map-places/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunlit atlas desk** from Round 2 ("A for all"); fold launched on `feat/fold-map-places`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunlit atlas desk** ("A for all") and folded it.
- **Chosen mechanic:** morning honey/oak desk with folded illustrated town map (river shimmer, winding roads, bridge, park trees, houses, dotted trail, compass, sunbeams, bunny guide with hat/scarf), polaroid place cards and brass push-pin; tap a photo card or drag the brass pin onto it (ghost, hover/hot card, Escape/pointercancel cancel); wrong pick coral wobble + 900 ms lock ignoring taps, right pick + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-map-places` @ `135dda6`, pushed; cherry-picked onto `feat/game-redesign` @ `0465c6f`):** production page rebuilt over real rules (`PLACE_LEVELS`, `pickRounds`, 10 levels × 3 rounds; `src/lib/map-places.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `PlaceArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`map_atlas_hint`, `map_atlas_help`), 999 → 1001 keys/locale, identical four locales; hard-coded prototype map labels removed to keep all locales localized.
- **Verification:** fold smoke **2161 checks**, zero errors, 8 shots in `map-places-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local `$app` overlay).
- **iOS impact:** none required — rules/payload/scenes/art keys unchanged; if iOS mirrors the atlas copy, sync the two new localized strings. Drag-pin is a web enhancement with tap fallback. Prototypes `round-1` (`3d9c0fc`) and `round-2` (`2d69caa`) remain throwaway history.

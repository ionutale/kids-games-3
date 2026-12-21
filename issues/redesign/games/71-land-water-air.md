# Game: Land, water, air (`land-water-air`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Habitat landscape)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-land-water-air` on `prototype/land-water-air/round-1`.
**Order:** 71 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `LandWaterAirArt`; web `src/routes/play/land-water-air/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See an animal or vehicle. Tap where it goes.

## Question

Redesign **Land, water, air** (`land-water-air`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `land-water-air` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/land-water-air/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-land-water-air` on branch `prototype/land-water-air/round-1`, dev port 5345. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/land-water-air/round-1` (`ae43391`, pushed; dev port 5345; base `a002c07`). Three mechanics: **A Habitat landscape** (sunny panorama with sky/hills/pond; tap land/water/air zone), **B Bunny's sorting gates** (sorting station conveyor + arched habitat gates that slide open), **C Bunny's postcards** (post-office desk with picture postcards per habitat; tap matching postcard). 4 demo boards derived from seeded `pickRounds`; shared art only (no new art/messages). 1185 checks passed, zero errors; 19 shots in `land-water-air-r1-shots/`. Try `http://100.95.171.37:5345/en/play/land-water-air/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Habitat landscape** from Round 1; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Habitat landscape** from Round 1 and folded it.
- **Chosen mechanic:** sunny panorama with sky/sun/clouds/hills, grassy bank and pond, butterflies and bunny; round subject in framed card; tap the land, water or air zone → honey ring + ✓ + zone/subject/bunny hop + 6 sparks + `Yes!` + 1040 ms empty-pip hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-land-water-air` @ `4ccedf0`, pushed; cherry-picked onto `feat/game-redesign`):** production page over real rules (`LAND_WATER_AIR_LEVELS`, `SUBJECT_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `habitat_scene_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple; unused `LandWaterAirArt` home import removed. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`habitat_scene_hint`, `habitat_scene_help`), existing `habitat_*` preserved, four locales verified.
- **Verification:** fold smoke **1231 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run + finish copy, hints stage 1/2 + 20 s idle shim, locales it/ro/de, reduced motion, mobile full touch run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Habitat landscape scene/engine (panorama land/water/air zones, framed subject, holds/locks/reduced motion, `LandWaterAirArt` subject + fruit imagesets/win) and 2 new strings. Prototype `prototype/land-water-air/round-1` (`ae43391`) remains throwaway history.


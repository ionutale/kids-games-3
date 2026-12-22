# Game: Hungry or thirsty (`hungry-thirsty`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** closed (folded Golden lakeside picnic)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-hungry-thirsty` on `prototype/hungry-thirsty/round-1`.
**Order:** 96 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `HungryThirstyArt`; web `src/routes/play/hungry-thirsty/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See food or a drink. Tap hungry or thirsty.

## Question

Redesign **Hungry or thirsty** (`hungry-thirsty`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `hungry-thirsty` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/hungry-thirsty/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-hungry-thirsty` on branch `prototype/hungry-thirsty/round-1`, dev port 5385. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/hungry-thirsty/round-1` (`1326aca`, pushed; dev port 5385; base `4ceac97`). Three mechanics: **A Picnic plate** (sunny gingham picnic, round cue plate + two answer plates in option order), **B Café counter drag** (Bunny's café; drag cue tray into snack crate or drink crate, hover lift/glow), **C Meal dial** (cozy breakfast table, round two-half dial around the cue). 4 demo boards (L1 apple→hungry, L4 juice→thirsty, L7 cookie→hungry, L10 milk→thirsty); shared `HungryThirstyArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1258 checks passed, zero errors; 19 shots in `hungry-thirsty-r1-shots/`. Try `http://100.95.171.37:5385/en/play/hungry-thirsty/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Picnic plate** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — picnic plate iterations (built — awaiting user pick):** `prototype/hungry-thirsty/round-2` (`0836b84`, pushed; dev port 5401; base `11382af`). Three refinements of A Picnic plate: **A Golden lakeside picnic** (golden hour, low amber sun, lake/sailboat/lily pads/cattails, 6 glowing lantern bulbs, butterflies, red gingham, hamper/honey jar, ceramic plates; tap a plate or drag cue plate onto it), **B Orchard counter drag** (bright morning, picket fence, apple trees, blue gingham, slatted board, enamel plates, bandana bunny; drag-first cue with ghost/grip, hovered plate lifts with honey ring + drop chip; tap works too), **C Twilight garden story** (lilac twilight, stars, crescent moon, fairy bulbs, fireflies, hedge blossoms, polka teapot + steam, bunny host with localized speech bubble; scalloped pastel plates, tap). 1205 checks passed, zero errors; 20 shots in `hungry-thirsty-r2-shots/`. Try `http://100.95.171.37:5401/en/play/hungry-thirsty/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Golden lakeside picnic** from Round 2 ("A for all"); fold launched on `feat/fold-hungry-thirsty`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Golden lakeside picnic** ("A for all") and folded it.
- **Chosen mechanic:** golden-hour lakeside picnic with low amber sun, lake, sailboat, lily pads, cattails, 6 glowing lantern bulbs, butterflies, red gingham, hamper, honey jar, ceramic plates and Bunny; tap a plate or drag the cue plate onto it (ghost, hover/hot plate, Escape cancel); wrong pick coral wobble + 900 ms lock ignoring taps, right pick + 6 sparks + bunny hop + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels (L10 finish); reduced motion, mobile 390×844 (mobile CSS compacted so the whole round fits 390×844 without scroll).
- **Fold (`feat/fold-hungry-thirsty` @ `58ce39f`, pushed; cherry-picked onto `feat/game-redesign` @ `7baea0b`):** production page rebuilt over real rules (`HUNGRY_THIRSTY_LEVELS`, `pickRounds`, `CUE_ANSWER`, 10 levels × 3 rounds; `src/lib/hungry-thirsty.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `HungryThirstyArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`hunger_plate_hint`, `hunger_plate_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **1528 checks**, zero errors, 8 shots in `hungry-thirsty-fold-shots/` (mobile layout compacted + smoke transition/option-timing waits fixed during main-agent takeover after the fold agent stalled); `vitest` 101/259; `vite build` OK; prettier clean; merged main `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Golden lakeside picnic scene/engine (drag cue plate or tap, holds/locks/reduced motion, apple+watermelon win card) and the 2 new localized strings. Prototypes `round-1` (`1326aca`) and `round-2` (`0836b84`) remain throwaway history.

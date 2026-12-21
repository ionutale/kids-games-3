# Game: Above and below (`above-below`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Orchard tree ladder)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-above-below` on `prototype/above-below/round-1`.
**Order:** 56 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemColumn`; web `src/routes/play/above-below/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See three fruits in a stack. Tap above, below, or between.

## Question

Redesign **Above and below** (`above-below`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `above-below` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/above-below/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-above-below` on branch `prototype/above-below/round-1`, dev port 5310. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/above-below/round-1` (`cda2a84`, pushed; dev port 5310; base `b498a45`). Three mechanics: **A Orchard tree ladder** (sunny orchard, wooden ladder with 3 fruit planks, tap fruit in named place), **B Bunny's market lift** (market hall with 3 shelf floors, call the lift floor whose fruit is in named place), **C Bunny's fruit crane** (toy claw cabinet, ▲/▼ basket move + Pick). 4 demo boards from seeded `pickRounds` validated in lib; shared `FruitArt`/`BunnyFace`/`Confetti`. 1397 checks passed, zero errors; 19 shots in `above-below-r1-shots/`. Try `http://100.95.171.37:5310/en/play/above-below/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Orchard tree ladder** from the Round-1 mechanics; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Orchard tree ladder** from Round 1 and folded it.
- **Chosen mechanic:** sunny orchard with wooden ladder holding 3 fruit planks; tap the fruit in the named place (above/below/between) → honey ring + arrow badge ↑/↓/↕ + localized label + 6 sparks + fruit/Bunny hop; wrong → coral wobble + `Try again!` + 900 ms lock; 1040 ms empty-pip hold then advance.
- **Fold (`feat/fold-above-below` @ `15e0722`, pushed; cherry-picked onto `feat/game-redesign` as `0d1a4ac`):** production page rebuilt over real rules (`ABOVE_LEVELS`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `above_ladder_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`above_ladder_hint`, `above_ladder_help`; 947 → 949), existing `above_*` preserved, four locales verified.
- **Verification:** fold smoke **1145 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 all asks full run, hints stage 1/2 incl. 20 s idle, locales it/ro/de, reduced motion, mobile full touch run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice` / native `itemColumn`); later iOS batch port needs Orchard tree ladder scene/engine (orchard chrome + ladder planks + arrow badge/label, holds/locks/reduced motion, shared `fruit.*` imagesets) and 2 new strings. Prototype `prototype/above-below/round-1` (`cda2a84`) remains throwaway history.


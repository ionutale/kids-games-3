# Game: Full or empty (`full-empty`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Picnic answer cards)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-full-empty` on `prototype/full-empty/round-1`.
**Order:** 84 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/full-empty/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a bowl or glass. Tap full or empty.

## Question

Redesign **Full or empty** (`full-empty`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `full-empty` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/full-empty/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-full-empty` on branch `prototype/full-empty/round-1`, dev port 5358. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/full-empty/round-1` (`8a1901b`, pushed; dev port 5358; base `a002c07`). Three mechanics: **A Picnic answer cards** (sunny gingham picnic, container on wooden board, tap Full/Empty card), **B Delivery sorting bins** (parcel depot conveyor with wicker bins; parcel turns honey and slides toward chosen bin), **C Cupboard peek doors** (cosy kitchen, cupboard doors swing open to honey peek + star). 4 demo boards (L1 bowl-full, L4 glass-empty, L7 box-full, L10 box-empty); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1348 checks passed, zero errors; 19 shots in `full-empty-r1-shots/`. Try `http://100.95.171.37:5358/en/play/full-empty/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Picnic answer cards** from Round 1; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Picnic answer cards** from Round 1 and folded it.
- **Chosen mechanic:** sunny gingham picnic blanket with sun/clouds/hills/hamper/butterflies/flowers and bunny; wooden board with `BatchSceneArt` container; Full/Empty cards in round option order with dot + label; tap card → honey/green ring/✓ + 6 sparks + bunny hop + `Yes!` + 1040 ms empty-pip hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-full-empty` @ `b128dca`, pushed; cherry-picked onto `feat/game-redesign`):** production page over real rules (`FULL_EMPTY_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `fullempty_picnic_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`fullempty_picnic_hint`, `fullempty_picnic_help`), existing `fullempty_*` preserved, four locales verified.
- **Verification:** fold smoke **2446 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run + finish copy, hints + 20 s idle, locales it/ro/de full runs, reduced motion, mobile full tap run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Picnic answer cards scene/engine (gingham picnic, wooden board `BatchSceneArt`, Full/Empty cards, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototype `prototype/full-empty/round-1` (`8a1901b`) remains throwaway history.


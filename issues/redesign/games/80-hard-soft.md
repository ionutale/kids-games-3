# Game: Hard or soft (`hard-soft`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Test mat)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-hard-soft` on `prototype/hard-soft/round-1`.
**Order:** 80 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/hard-soft/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See an object. Tap hard or soft.

## Question

Redesign **Hard or soft** (`hard-soft`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `hard-soft` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/hard-soft/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-hard-soft` on branch `prototype/hard-soft/round-1`, dev port 5354. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/hard-soft/round-1` (`973d339`, pushed; dev port 5354; base `a002c07`). Three mechanics: **A Test mat** (sunny lab-garden table, framed `BatchSceneArt` object on blue-striped mat, slate Hard vs blush Soft pads), **B Sorting baskets** (garden stall, stone crate vs plush basket), **C Feel-o-meter lever** (cozy workshop lever ends + big Check button). 4 demo boards derived from seeded `pickRounds`; shared art only (no new art/messages). 1357 checks passed, zero errors; 19 shots in `hard-soft-r1-shots/`. Try `http://100.95.171.37:5354/en/play/hard-soft/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Test mat** from Round 1; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Test mat** from Round 1 and folded it.
- **Chosen mechanic:** sunny lab-garden table with bunny helper; framed `BatchSceneArt` object on a blue-striped test mat above slate Hard / blush Soft pads (round option order); tap matching pad → honey glow, hop, 6 sparks, bunny hop, `Yes!`, 1040 ms hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-hard-soft` @ `0709532`, pushed; cherry-picked onto `feat/game-redesign`):** production page over real rules (`HARD_SOFT_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `hardsoft_mat_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`hardsoft_mat_hint`, `hardsoft_mat_help`; 977 → 979 at fold), existing `hardsoft_*` preserved, four locales verified.
- **Verification:** fold smoke **632 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 finish, hints, locales it/ro/de full runs, reduced motion, mobile touch run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Test mat scene/engine (`BatchSceneArt` on striped mat, Hard/Soft pads, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototype `prototype/hard-soft/round-1` (`973d339`) remains throwaway history.


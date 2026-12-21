# Game: Left or right (`left-right`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Meadow path fork)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-left-right` on `prototype/left-right/round-1`.
**Order:** 57 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; image via `LeftRightArt`; web `src/routes/play/left-right/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See an arrow or a side cue. Tap left or right.

## Question

Redesign **Left or right** (`left-right`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `left-right` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/left-right/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-left-right` on branch `prototype/left-right/round-1`, dev port 5311. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/left-right/round-1` (`9abd097`, pushed; dev port 5311; base `b498a45`). Three mechanics: **A Meadow path fork** (meadow signpost with shared `LeftRightArt` cue + two pill path buttons), **B Market crate sort** (striped-awning stall, stall-sign cue, two wooden crate buttons), **C Moonlit rocket launch** (starry night, moon, bunny astronaut + CSS rocket cue, two glowing launch-pad buttons). 1358 checks passed, zero page/console errors, zero HTTP ≥400; 19 shots in `left-right-r1-shots/`. Try `http://100.95.171.37:5311/en/play/left-right/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Meadow path fork** from the Round-1 mechanics; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Meadow path fork** from Round 1 and folded it.
- **Chosen mechanic:** sunny meadow (sun, clouds, hills, trees, bushes, flowers, butterflies, bunny) with a wooden framed signpost holding `LeftRightArt` cue; two pill meadow paths with arrow badges and localized labels; correct → green/honey + 6 sparks + bunny hop; wrong → coral wobble + `Try again!` + 900 ms lock; 1040 ms empty-pip hold then advance.
- **Fold (`feat/fold-left-right` @ `5f214da`, pushed; cherry-picked onto `feat/game-redesign`):** production page rebuilt over real rules (`LEFT_RIGHT_LEVELS`, `pickRounds`, arrow/side cues incl. subtle, 3 rounds, 10 levels, hints 20 s idle + Help + `lr_fork_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`lr_fork_hint`, `lr_fork_help`; 947 → 949 at fold), existing `lr_*` preserved, four locales verified.
- **Verification:** fold smoke **1146 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 both sides/cues/subtle full run, hints stage 1/2 + idle, locales it/ro/de full runs, reduced motion, mobile full tap run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Meadow path fork scene/engine (`LeftRightArt` signpost cue, two meadow path buttons, holds/locks/reduced motion, shared fruit imagesets/win) and 2 new strings. Prototype `prototype/left-right/round-1` (`9abd097`) remains throwaway history.


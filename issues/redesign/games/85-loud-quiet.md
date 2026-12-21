# Game: Loud or quiet (`loud-quiet`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded B Volume fader studio)
**Parallel lane:** round 1 batch 71–85 starting 2026-12-21 (ports 5345–5359); prototype worktree `prototype-loud-quiet` on `prototype/loud-quiet/round-1`.
**Order:** 85 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/loud-quiet/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a sound cue. Tap loud or quiet.

## Question

Redesign **Loud or quiet** (`loud-quiet`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `loud-quiet` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/loud-quiet/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-loud-quiet` on branch `prototype/loud-quiet/round-1`, dev port 5359. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/loud-quiet/round-1` (`f05758e`, pushed; dev port 5359; base `a002c07`). Three mechanics: **A Sound pads meadow** (sunny meadow cue bubble + two big sound pads), **B Volume fader studio** (night studio, wooden fader with sliding knob), **C Sound seesaw** (garden seesaw plank with hanging pans; tapping a pan tips beam). 4 demo boards from seeded `pickRounds`; shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1471 checks passed, zero errors; 19 shots in `loud-quiet-r1-shots/`. Try `http://100.95.171.37:5359/en/play/loud-quiet/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Volume fader studio** from Round 1; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **B Volume fader studio** from Round 1 and folded it.
- **Chosen mechanic:** night studio with 8 string lights, wooden floor, speaker cones, bunny engineer and framed `BatchSceneArt` cue; tall wooden fader with sliding knob, stops stacked top/bottom in round option order; tap a stop → knob slides there, honey ring/green border/✓ + 6 sparks + bunny hop + speaker thump + `Yes!` + 1040 ms empty-pip hold; wrong → coral wobble + knob returns to middle + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-loud-quiet` @ `fe5cde4`, pushed; cherry-picked onto `feat/game-redesign`):** production page over real rules (`LOUD_QUIET_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `loudquiet_fader_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`loudquiet_fader_hint`, `loudquiet_fader_help`), existing `loudquiet_*` preserved, four locales verified.
- **Verification:** fold smoke **3621 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run + finish copy, hints stage 1/2 + 20 s idle shim, locales it/ro/de full runs, reduced motion, mobile L1 + L10 tap runs, levels 1–10 contract); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Volume fader studio scene/engine (night studio, tall fader with sliding knob, stop taps, holds/locks/reduced motion, `BatchSceneArt` cue + fruit imagesets/win) and 2 new strings. Prototype `prototype/loud-quiet/round-1` (`f05758e`) remains throwaway history.


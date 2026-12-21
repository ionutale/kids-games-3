# Game: Days of the week (`days-week`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** closed (folded A Week Train)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-days-week` on `prototype/days-week/round-1`.
**Order:** 68 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `mixed`; native `itemRow`; web `src/routes/play/days-week/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Put the days in order. Later levels: drag missing days into place.

## Question

Redesign **Days of the week** (`days-week`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `days-week` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/days-week/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-days-week` on branch `prototype/days-week/round-1`, dev port 5322. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/days-week/round-1` (`73b075c`, pushed; dev port 5322; base `b498a45`). Three mechanics: **A Week Train** (sunny station, 7-carriage week train; empty carriages glow one at a time, tap matching day ticket), **B Bunny's week garden** (garden stepping-stone path; drag or tap-then-tap day card onto empty stone), **C Seven days doors** (row of little houses; open an empty door then tap its day tag). 4 demo boards from `getDaysLevel` + seeded `pickRounds` (next + fill incl. L10 5 blanks + tight decoy) validated at module load. 2282 checks passed, zero errors; 19 shots in `days-week-r1-shots/`. Try `http://100.95.171.37:5322/en/play/days-week/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Week Train** from the Round-1 mechanics; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Week Train** from Round 1 and folded it.
- **Chosen mechanic:** sunny station platform with 7-carriage week train, station clock, bunny stationmaster and platform ticket rack; `next` levels show carriages → glowing `?` carriage + day-ticket options; `fill` levels show 7 carriages with clickable blank carriages and scrambled tray incl. decoy (slot-first, ticket-first or drag onto carriage). Correct → green/honey + 6 sparks + bunny hop + 1040 ms hold (pip empty until hold ends); wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-days-week` @ `4070a9f`, pushed; cherry-picked onto `feat/game-redesign`):** production page rebuilt over real rules (`DAYS_LEVELS`, `pickRounds`, `next` + `fill` modes, 3 rounds, 10 levels, hints 20 s idle + Help + `days_train_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile 4-column train grid, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`days_train_hint`, `days_train_help`; 947 → 949 at fold), existing `days_*`/`day_*` preserved, four locales verified.
- **Verification:** fold smoke **1382 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 3-round fill with 5 blanks + decoy incl. drag + finish copy, hints stage 1/2 + 20 s idle shim, locales it/ro/de, reduced motion, mobile L1 touch run + L10 layout); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`mixed` / native `itemRow`); later iOS batch port needs Week Train scene/engine for both `next` and `fill` (train carriages, ticket rack, fill drag/tap, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototype `prototype/days-week/round-1` (`73b075c`) remains throwaway history.


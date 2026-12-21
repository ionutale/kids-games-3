# Game: Months of the year (`months`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** closed (folded B Seasons garden wheel)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-months` on `prototype/months/round-1`.
**Order:** 69 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `mixed`; native `itemRow`; web `src/routes/play/months/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** Put the months in order. Later levels: drag missing months into place.

## Question

Redesign **Months of the year** (`months`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `months` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/months/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-months` on branch `prototype/months/round-1`, dev port 5323. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/months/round-1` (`9023de6`, pushed; dev port 5323; base `b498a45`). Three mechanics: **A Month train** (sunny railway station, tap month carriage tile to couple to train or into open year-train carriage), **B Seasons garden wheel** (fenced garden with 12-station year wheel, tap/drag month seed into open spot), **C Calendar wall** (ring-bound calendar, flip month cards ◀ ▶ then confirm with `Yes!`). 4 demo boards derived from seeded `pickRounds`; shared `FruitArt`/`BunnyFace`/`Confetti`. 1349 checks passed, zero errors; 19 shots in `months-r1-shots/`. Try `http://100.95.171.37:5323/en/play/months/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Seasons garden wheel** from the Round-1 mechanics; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **B Seasons garden wheel** from Round 1 and folded it.
- **Chosen mechanic:** fenced garden with four season sectors and a round 12-station year wheel with month seed tray; pick a month seed then plant it in the open spot (tap seed→spot, spot→seed or drag); correct → honey/green + 6 sparks + bunny hop + `Yes!`; wrong → coral wobble + `Try again!` + 900 ms lock; round-completing placement holds 1040 ms with pip empty then fills/advances (partial fill placements clear after 520 ms).
- **Fold (`feat/fold-months` @ `7593be0`, pushed; cherry-picked onto `feat/game-redesign` as `3adc53d`):** production page rebuilt over real `next` + `fill` rules (`MONTHS_LEVELS`, `pickRounds`, multiple blanks + decoy, 3 rounds, 10 levels, hints 20 s idle + Help + `months_wheel_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`months_wheel_hint`, `months_wheel_help`; 947 → 949 at fold), existing `months_*`/`month_*` preserved, four locales verified.
- **Verification:** fold smoke **596 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 3-round fill with decoy/tap/drag, hints Help/idle, locales it/ro/de next+fill content, reduced motion, mobile full touch run + L10 fit); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`mixed` / native `itemRow`); later iOS batch port needs Seasons garden wheel scene/engine for `next` + `fill` (12-station season wheel, seed tray, tap/drag, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototype `prototype/months/round-1` (`9023de6`) remains throwaway history.


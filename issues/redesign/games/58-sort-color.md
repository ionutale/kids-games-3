# Game: Sort by color (`sort-color`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded B Sorting station)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-sort-color` on `prototype/sort-color/round-1`.
**Order:** 58 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `sort`; native `itemRow`; web `src/routes/play/sort-color/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Tap a shape, then tap its color group.

## Question

Redesign **Sort by color** (`sort-color`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sort-color` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sort-color/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-sort-color` on branch `prototype/sort-color/round-1`, dev port 5312. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/sort-color/round-1` (`c81df6d`, pushed; dev port 5312; base `b498a45`). Three mechanics: **A Bunny's toy bins** (playroom shelf, pick a shape then tap its matching color bin), **B Sorting station** (workshop conveyor auto-presents the next shape; tap its matching color chute directly), **C Garden baskets** (crate of shapes + colored wicker baskets; drag shape onto matching basket or tap-then-tap). 4 seeded demo boards validated against `SORT_LEVELS`/`pickRounds`; 560 ms non-final snap, 1040 ms final hold, 900 ms lock; localized it/ro/de/en. 1390 checks passed, zero errors; 19 shots in `sort-color-r1-shots/`. Try `http://100.95.171.37:5312/en/play/sort-color/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Sorting station** from the Round-1 mechanics; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **B Sorting station** from Round 1 and folded it.
- **Chosen mechanic:** Bunny's workshop with gears, hanging lamp, conveyor and colored chutes; auto-present the next loose shape on the star pad and tap its matching color chute directly (one tap per item); non-final items snap in 560 ms then next item appears; round-ending item holds 1040 ms with pip waiting empty; wrong chute → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-sort-color` @ `bb3cea5`, pushed; cherry-picked onto `feat/game-redesign`):** production page rebuilt over real multi-item rounds (`SORT_LEVELS`, `pickRounds`, 2–6 items/chutes, 3 rounds, 10 levels, hints 20 s idle + Help + `sort_station_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`sort_station_hint`, `sort_station_help`; 947 → 949 at fold), existing `sort_*` preserved, four locales verified.
- **Verification:** fold smoke **776 checks**, zero errors (home/overview, L1 wrong-lock probe + snap/hold + win/Play again/progress, locked L2 & invalid 11, L10 cleared=9 full 3×6 run across all colors/shapes + finish copy, hints stage 1/2 + real 20 s idle, locales it/ro/de, reduced motion, mobile full touch run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`sort`); later iOS batch port needs Sorting station scene/engine (workshop conveyor/chutes, auto-presented item, 560 ms snap + 1040 ms round hold, 900 ms lock, shared `shape.*` imagesets, fruit win art) and 2 new strings. Prototype `prototype/sort-color/round-1` (`c81df6d`) remains throwaway history.


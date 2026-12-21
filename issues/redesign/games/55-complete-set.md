# Game: Complete the set (`complete-set`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Picnic trio plates)
**Parallel lane:** round 1 starting 2026-12-20 with complete-set; rolled into the lane freed by last-sound round 1 alongside 36–54 round 1.
**Order:** 55 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/complete-set/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See two matching pictures. Tap the missing one to make three.

## Question

Redesign **Complete the set** (`complete-set`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `complete-set` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/complete-set/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 builder was interrupted by the OpenCode Go weekly usage limit after writing only `src/lib/complete-set-prototype.ts` (no page yet); ticket stays claimed for a follow-up.**
- **Round 1 built & pushed (2026-12-20):** three mechanics prototypes on `prototype/complete-set/round-1` (`7ada834`, port 5288, never merged): **A Picnic trio plates** (gingham picnic, two wooden plates + dashed `?` plate, option cards in picnic tray), **B Bunny's market shelf** (striped awning market shelf, dashed slot, bunny shopkeeper, option crate), **C Toy-box workshop** (pegboard workbench, 3 pegs with dashed `?`, paint pots, option box). 1313 checks passed, zero errors; shots in `complete-set-r1-shots/`. Awaiting the user's mechanic pick (A/B/C).
- **Pick (user, 2026-12-21):** **A Picnic trio plates**.
- **Fold decision (user, 2026-12-21):** fold **A Picnic trio plates** into the real game now (no iteration round) on `feat/fold-complete-set` from main line `54ae43d` (port 5309).

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Picnic trio plates** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** sunny gingham picnic (sky, sun, clouds, hills, grass, hamper, flowers, butterflies, bunny guest); two wooden plates holding the two matching shown faces (`SetFaceArt`) plus a dashed `?` plate; option cards in a wooden picnic tray. Tap the right option → card snaps onto the dashed plate green with honey loop + ✓, all three plates glow, 6 sparks, bunny hop, localized `Yes!`, 1040 ms hold (pip waits empty then fills/advances); wrong → coral wobble + `Try again!` + 900 ms lock (misses counted, no fail state).
- **Fold (`feat/fold-complete-set` @ `3d6f0e4`, pushed; cherry-picked onto `feat/game-redesign` as `a2d176f`):** production page `src/routes/play/complete-set/[level]/+page.svelte` rebuilt over the real rules (`SET_LEVELS`, `pickRounds`, 3 rounds, 10 levels, `hintStage` 20 s idle + `? Help` + stage-1 `set_picnic_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced motion static with holds/locks kept and Confetti skipped, mobile 390×844 5 options in one row ≥44 px, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` via `LEVEL_FRUITS`; home card apple thumb (`FruitArt`, unused `SetFaceArt` import removed). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`set_picnic_hint`, `set_picnic_help`; 943 → 945 keys/locale), existing `set_*` keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **3108 checks**, zero page/console errors, zero HTTP ≥400 (home 99 + apple thumb, overview 10 / 1 open / 2–10 locked + cleared=10, level 1 wrong-lock probe + hold + win/Play again/progress, level 2 locked guard, invalid 11, level 10 5-option mixed faces full run with finish copy, hints stage 1/2 incl. 20 s idle, it/ro/de, reduced motion, mobile full tap runs for L1 + L10).
- **iOS impact:** rules/payload unchanged (`choice` / native `itemRow`); later iOS batch port needs the Picnic trio plates scene/engine over the existing complete-set payload (`SetFaceArt` / shared fruit imagesets, holds/locks/reduced motion) and 2 new voice/UI strings (`set_picnic_hint`, `set_picnic_help`). Prototype `prototype/complete-set/round-1` (`7ada834`) remains throwaway history.

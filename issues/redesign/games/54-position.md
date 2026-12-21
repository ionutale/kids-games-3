# Game: First or last (`position`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** closed (folded C Bunny's fruit row)
**Parallel lane:** round 1 starting 2026-12-20 with position; rolled into the lane freed by real-word round 1 alongside 36–53 round 1.
**Order:** 54 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/position/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** A row of fruit. Tap the first one or the last one.

## Question

Redesign **First or last** (`position`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `position` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/position/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 builder was interrupted by the OpenCode Go weekly usage limit before writing any files; ticket stays claimed for a follow-up.**
- **Round 1 built & pushed (2026-12-21):** three mechanics prototypes on `prototype/position/round-1` (`1c91ae5`, port 5287, never merged): **A Picnic fruit row** (gingham picnic blanket, long wooden platter of fruit, bunny guest, honey ring + arrow badge + localized label), **B Market fruit shelf** (striped-awning market stall, bunny shopkeeper, fruit tray on counter), **C Bunny's fruit row** (sunny garden trellis with hanging baskets, bunny gardener). 1322 checks passed, zero errors; shots in `position-r1-shots/`. Awaiting the user's mechanic pick (A/B/C).
- **Pick (user, 2026-12-21):** **C Bunny's fruit row**; fold now on `feat/fold-position` from main line `54ae43d` (port 5308).

## Resolution

- **Verdict (user, 2026-12-21):** chose **C Bunny's fruit row** from Round 1 and folded it (no more iterations).
- **Chosen mechanic:** sunny garden with wooden trellis (bars, slats, posts), beam with wicker hanging baskets on ropes, leaves, blooms, sun, cloud, butterflies and bunny gardener; the round's copies of the level fruit sit in a row on the garden row; tap the named place → honey ring with arrow badge (← / → / ↓ / ••) and localized honey label, fruit hop, 6 sparks, bunny hop, localized `Yes!`, 1040 ms hold (pip waits empty then fills/advances); wrong fruit → coral ring + wobble + `Try again!` + 900 ms lock (misses counted, no fail state).
- **Fold (`feat/fold-position` @ `be2b717`, pushed; cherry-picked onto `feat/game-redesign` as `442484a`):** production page `src/routes/play/position/[level]/+page.svelte` rebuilt over the real rules (`POSITION_LEVELS`, `pickRounds`, 3 rounds, 10 levels, all four asks first/second/middle/last, `hintStage` 20 s idle + `? Help` + stage-1 `pos_row_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced motion static with holds/locks kept and Confetti skipped, mobile 390×844 5-fruit rows 54 px, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels). Overview already used realistic `FruitArt fruit={entry.fruit}`; home thumb changed to `<FruitArt fruit="strawberry" />`. Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`pos_row_hint`, `pos_row_help`; 943 → 945 at fold; merged 947 keys/locale after complete-set), existing `pos_*` keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **6141 checks**, zero page/console errors, zero HTTP ≥400 (home 99 + strawberry thumb, overview 10 / 1 open / 2–10 locked + cleared=10, level 1 wrong-lock probe + hold + win/Play again/progress, level 2 locked guard, invalid 11, level 10 length-5 full run covering all four asks, hints stage 1/2 incl. 20 s idle, it/ro/de full level 1, reduced motion, mobile full touch run).
- **iOS impact:** rules/payload unchanged (`choice` / native `itemColumn`); later iOS batch port needs the Bunny's fruit row scene/engine over the existing position payload (trellis garden chrome, bunny gardener, honey ring + arrow badge + label, holds/locks/reduced motion) and 2 new voice/UI strings (`pos_row_hint`, `pos_row_help`). Prototype `prototype/position/round-1` (`1c91ae5`) remains throwaway history.

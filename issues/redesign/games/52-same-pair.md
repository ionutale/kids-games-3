# Game: Same or not (`same-pair`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Mirror frames)
**Parallel lane:** round 1 starting 2026-12-20 with same-pair; rolled into the lane freed by letter-case round 1 alongside 36–51 round 1.
**Order:** 52 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/same-pair/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Two pictures. Tap if they match.

## Question

Redesign **Same or not** (`same-pair`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `same-pair` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/same-pair/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/same-pair/round-1` (`b0a7a17`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Mirror frames / Bunny's photo booth / Twin-bot scanner. localized `same_prompt` + `same_yes`/`same_no`; two pictures via existing art; tap Same or Different; picture source kinds follow levels. Verified by main-session Playwright smoke (140 checks across same-pair + shadow-match: A/B/C full 4-board runs, wrong lock probes, win card, Play again, locales, mobile 390×844 fit, zero errors; screenshots not captured).
- **Pick (user, 2026-12-20):** chose **A Mirror frames** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

## Resolution

- **Verdict (user, 2026-12-20):** chose **A Mirror frames** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** sunny wall with two ornate wooden frames and bunny; framed pictures via real art per kind; tap localized Same or Different button → frames glow honey + heart link or cross badge + 6 sparks + bunny hop, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-same-pair` @ `0f30312`, pushed; cherry-picked onto `feat/game-redesign` as `099c3b4`):** production page `src/routes/play/same-pair/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `same_frame_hint` / `same_frame_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`same_frame_hint` / `same_frame_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **1387 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). home thumb was already realistic apple; tight level-10 kinds and mismatches.
- **iOS impact:** rules/payload unchanged for `same-pair`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`same_frame_hint` / `same_frame_help`). Prototype `prototype/same-pair/round-1` (`b0a7a17`) remains throwaway history.

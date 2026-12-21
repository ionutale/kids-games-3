# Game: Sentence order (`sentence-order`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters/Logic tickets run in the same lane.
**Status:** closed (folded C Photo line)
**Parallel lane:** round 1 starting 2026-12-20 with sentence-order; rolled into the freed Number before / after fold lane alongside 36–47 round 1 and 31 fold.
**Order:** 48 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/sentence-order/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** Three pictures. Tap first, next, or last.

## Question

Redesign **Sentence order** (`sentence-order`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sentence-order` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sentence-order/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/sentence-order/round-1` (`6fd5cf9`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Storybook table / Story train / Photo line. localized `sentord_ask_first/next/last`; pictures via existing `SentenceOrderArt`; tap the picture that is first/next/last; on right 1-2-3 honey medals show story order. Verified end-to-end (**1224 checks**, zero page/console errors, zero bad responses, screenshots in `sentence-order-r1-shots/`).
- **User question after Round 1 (2026-12-20):** “isn't clear what this game is about” — explanation: **Sentence order** shows three picture cards of a small everyday story in mixed order (for example wash hands: turn on the tap → rub with soap → dry with a towel; plant a seed; make a snack) and asks “Which picture is first?”, “Which picture is next?” or “Which picture is last?”. The child taps the picture that is in that place in the story. Learning goal: first / next / last and story sequencing. Awaiting the user's choice for 48 (A/B/C or remove from Lumi).
- **Pick & fold decision (user, 2026-12-20):** after the explanation of the game (three shuffled story pictures; tap first, next or last) the user chose to **Keep — C Photo line** and fold it with the others.
- **Fold in progress** on `feat/fold-sentence-order` from `6275841` (port 5302).

## Resolution

- **Verdict (user, 2026-12-20):** chose **C Photo line** from Round 1 and chose **Fold now** (no more iterations).
- **Chosen mechanic:** sunny garden clothesline with three pegged polaroids in display order via `SentenceOrderArt`, bunny photographer; tap the photo answering first/next/last → green + honey ring, 3 honey story-order medals pop above photos (1→2→3), 6 sparks + bunny hop, 1040 ms hold, 900 ms coral lock.
- **Fold (`feat/fold-sentence-order` @ `731fefe`, pushed; cherry-picked onto `feat/game-redesign` as `27088b1`):** production page `src/routes/play/sentence-order/[level]/+page.svelte` rebuilt over the real rules (10 levels, real round count for pips, `hintStage` 20 s idle + `? Help` + stage-1 `sentord_line_hint` / `sentord_line_help` → stage-2 `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, locked/invalid guards, reduced-motion static with holds/locks kept and Confetti skipped, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon in dashed frame + 3 stars + Next/Play again/All levels). Overview uses realistic `FruitArt` per level (`LEVEL_FRUITS`); home card uses `<FruitArt fruit="apple" />` (no reformat; same-pair already had it). Rules untouched; no new art keys (sticker index unchanged 518/819, 301 legacy).
- **Copy:** +2 keys/locale (`sentord_line_hint` / `sentord_line_help`; 907 → 909 at fold; merged 943 keys/locale after the 18-fold batch), existing keys preserved and all four locales verified.
- **Verification:** fold Playwright smoke **1276 checks**, zero page/console errors, zero HTTP ≥400 (home/overview, full level 1 with wrong-lock probe + hold + win/Play again + progress, locked level 2 & invalid 11, level 10 full run, hints stage 1/2, locales it/ro/de, reduced motion, mobile full tap run). user kept the game after explanation; all three asks on L10; 3 inline SVG photos.
- **iOS impact:** rules/payload unchanged for `sentence-order`; later iOS batch port needs the new production scene/engine over the existing payload (existing shared art components/imagesets reused, no new sticker keys), holds/locks/reduced-motion behavior, and 2 new voice/UI strings (`sentord_line_hint` / `sentord_line_help`). Prototype `prototype/sentence-order/round-1` (`6fd5cf9`) remains throwaway history.

# Game: Capital and small (`letter-case`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with letter-case; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 41 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `letterCard`; web `src/routes/play/letter-case/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See a letter. Tap its capital or small twin.

## Question

Redesign **Capital and small** (`letter-case`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `letter-case` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/letter-case/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/letter-case/round-1` (`e1e2ae4`, pushed; dev port 5274; base `2520d34`), all over four demo boards mirroring levels 1 / 4 / 7 / 10 validated against `CASE_LEVELS`: Board 1 Level 1 · `A → a` (options c, a); Board 2 Level 4 · `d → D` (F, D, A); Board 3 Level 7 tight · `P → p` (o, p, q); Board 4 Level 10 tight · `w → W` (V, W, N, X). Localized prompts `case_prompt_lower` / `case_prompt_upper`, `case_name`, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; letters are big CSS type, shared `BunnyFace` happy + `FruitArt` tray/win art), 900 ms wrong lock (options ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Matched`, `0 / 1` → `1 / 1`, `Picked X ✓` / `Picked X · not the twin`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Twin doors** — sunny striped house wall (window, potted plant, wooden doorplate with big shown letter, little wooden doors as options). Right door swings open green, twin letter flies along a honey dotted loop with heart, 6 sparks, bunny hop; wrong coral wobble + lock. Hooks on `.td-root`: `data-phase`, `data-board`, `data-ask`, `data-shown`, `data-answer`, `data-feedback`; options `.lc-option[data-option]`.
  - **B Bunny's letter garden** — pulsing sun, clouds, hills, grass, daisies, butterflies, honey flower sign with shown letter, shared bunny gardener with watering can, option flowers with real petal rings. Right flower blooms, waters with drops, honey loop links to big letter, bunny hops, 6 sparks; wrong coral + lock.
  - **C Chalkboard twins** — classroom wall, window/sunbeam, plant, books, chalk dust, bunny teacher with pointer, easel chalkboard showing big letter + dashed slot, chalk letter tiles on a wooden tray. Right tile snaps green onto board next to its twin with horizontal honey link, 6 sparks, hop; wrong coral + lock. Hooks `data-feedback`, `data-filled`.
  - Verified all three variants end-to-end (**1180 checks**, 8 sections, 21 screenshots, locales it/ro/de): board rules; shell/banner/back/tabs/tray/switcher/URL/history; desktop A/B/C full 4-board runs with sync 900 ms lock probes, 1040 ms holds with pip wait, wins + Play again + Reset; locales; reduced motion (static results, hidden sparks, holds held, Confetti 0); mobile 390×844 touch full runs A/B/C (options ≥44 px, no overflow, wins). Zero page errors, zero console errors, zero bad responses. Post-prettier smoke previews desktop/mobile re-verified zero errors. Awaiting the user's pick.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/letter-case/round-1` (`e1e2ae4`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Twin doors / Bunny's letter garden / Chalkboard twins. localized `case_prompt_lower`/`case_prompt_upper`; tap the capital/small twin door, letter flower or chalk tile; honey link joins the twin to the shown letter. Verified end-to-end (**1180 checks**, zero page/console errors, zero bad responses, screenshots in `letter-case-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **A Twin doors** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

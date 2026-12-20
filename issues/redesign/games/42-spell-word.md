# Game: Spell the word (`spell-word`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with spell-word; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 42 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `spell`; native `word`; web `src/routes/play/spell-word/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See a picture. Tap letters into the boxes to spell the word.

## Question

Redesign **Spell the word** (`spell-word`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `spell-word` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/spell-word/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/spell-word/round-1` (`ec1b473`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Chalkboard spell / Spelling train / Spelling garden. localized `spell_prompt`/`spell_tap`; tap letters one by one into boxes; right letters lock green, wrong locks 900 ms keeping typed progress; chunks revealed on completion. Verified end-to-end (**3625 checks**, zero page/console errors, zero bad responses, screenshots in `spell-word-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **C Spelling garden** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

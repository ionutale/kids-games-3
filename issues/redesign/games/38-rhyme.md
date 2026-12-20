# Game: Rhyming pair (`rhyme`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with rhyme; alongside make-ten, same-number, num-before-after, money-coins and read-word folds and abc-order…real-word round 1.
**Order:** 38 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `wordPair`; web `src/routes/play/rhyme/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See a word. Tap the word that rhymes.

## Question

Redesign **Rhyming pair** (`rhyme`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `rhyme` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/rhyme/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/rhyme/round-1` (`29280a6`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Rhyme picnic plates / Bunny's rhyme stage / Rhyme bookshelf. localized `rhyme_prompt` + bank words/emoji per locale; tap rhyming word card on picnic plate, lyric sheet or book spine; honey link between rhyming endings. Verified end-to-end (**1284 checks**, zero page/console errors, zero bad responses, screenshots in `rhyme-r1-shots/`).
- **Pick (user, 2026-12-20):** chose **C Rhyme bookshelf** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).

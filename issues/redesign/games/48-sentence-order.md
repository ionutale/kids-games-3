# Game: Sentence order (`sentence-order`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized 15-game window, 2026-12-20); adjacent Letters/Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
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

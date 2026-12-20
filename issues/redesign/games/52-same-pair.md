# Game: Same or not (`same-pair`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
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

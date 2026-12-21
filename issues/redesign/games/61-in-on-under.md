# Game: In, on, under (`in-on-under`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-in-on-under` on `prototype/in-on-under/round-1`.
**Order:** 61 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/in-on-under/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See where it is. Tap in, on, or under.

## Question

Redesign **In, on, under** (`in-on-under`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `in-on-under` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/in-on-under/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-in-on-under` on branch `prototype/in-on-under/round-1`, dev port 5315. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/in-on-under/round-1` (`f891a45`, pushed; dev port 5315; base `b498a45`). Three mechanics: **A Playroom word cards** (sunny playroom, framed round scene via `BatchSceneArt`, tap the matching word card), **B Bunny's kitchen places** (tiled kitchen bunny chef, recipe-card scene, tap the place spot pot/table/stool), **C Bunny's bubble pond** (pond garden bunny keeper, lily-pad scene, pop the floating word bubble). 1363 checks passed, zero errors; 19 shots in `in-on-under-r1-shots/`. Try `http://100.95.171.37:5315/en/play/in-on-under/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **B Bunny's kitchen places** from the Round-1 mechanics, and asked for **massive improvements** → Round 2 interaction + sticker/UI iterations started.
- **Round 2 — kitchen place interaction + sticker/UI iterations (built — awaiting user pick):** `prototype/in-on-under/round-2` (`4c97bf9`, pushed; dev port 5335; base `0941c0a`). Three massive upgrades of B Bunny's kitchen places (pot = in, table = on, stool = under; only allowed places show): **A Sunny breakfast kitchen** (morning light, blue gingham valance/drapes, sky window, copper pans, shelf jars + herb pot, steaming kettle; drag dish plate to a place mat or tap a mat), **B Golden hour bistro** (sunset arched window, pendant lamps, terracotta tiles, garlic braid, candle + kettle; brass cloche domes — pull a cloche up ≥26 px to lift or tap it), **C Twilight storybook kitchen** (night window with crescent moon + stars, 8-bulb string lights, glowing jars, braided rug, fireflies; lantern tokens — drag onto recipe-card slot or tap). 1705 checks passed, zero errors; 22 shots in `in-on-under-r2-shots/`. Try `http://100.95.171.37:5335/en/play/in-on-under/prototype?variant=A|B|C`.
- **Round 2 pick (user, 2026-12-21):** chose **A Sunny breakfast kitchen** (`prototype/in-on-under/round-2` `4c97bf9`) and folded it.


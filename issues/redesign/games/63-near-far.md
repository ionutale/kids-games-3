# Game: Near or far (`near-far`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-near-far` on `prototype/near-far/round-1`.
**Order:** 63 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; image via `NearFarArt`; web `src/routes/play/near-far/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See an object. Tap near or far.

## Question

Redesign **Near or far** (`near-far`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `near-far` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/near-far/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-near-far` on branch `prototype/near-far/round-1`, dev port 5317. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/near-far/round-1` (`06e81ff`, pushed; dev port 5317; base `b498a45`). Three mechanics: **A Camera viewfinder** (wooden viewfinder with `NearFarArt` picture, word tiles; picture zooms big/small on tap), **B Sort the picture** (floating polaroid sorted onto big-lens near / small-horizon far pads), **C Distance lever** (telescope lens with picture and wooden lever: drag knob, tap stop, or keyboard slider). 4 demo boards via seeded `pickRounds`; shared `NearFarArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1378 checks passed, zero errors; 19 shots in `near-far-r1-shots/`. Try `http://100.95.171.37:5317/en/play/near-far/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **C Distance lever** from the Round-1 mechanics, and asked for **massive improvements** → Round 2 interaction + sticker/UI iterations started.
- **Round 2 — distance-lever interaction + sticker/UI iterations (built — awaiting user pick):** `prototype/near-far/round-2` (`7f1b419`, pushed; dev port 5337; base `0941c0a`). Three massive upgrades of C Distance lever: **A Golden-hour brass lever** (sunset rooftop observatory with LumiSun, stars, clouds, hills, deck/railing/lanterns, brass telescope; chunky brass lever with live proportional zoom preview, drag/tap/←→), **B Moonlit focus rail** (midnight hilltop with stars, crescent moon, shooting star, pines, dome, fireflies, indigo telescope whose iris opens/shuts for near/far; huge dock-card stops, rail gems, star knob, drag/tap/←→), **C Meadow detent lever** (sunny morning lookout, clouds, butterflies, apple trees, flowers, bunting, toy wooden telescope + knurled lever with 3 clicky detents, padded stops, drag/tap/←→). 1336 checks passed, zero errors; 22 shots in `near-far-r2-shots/`. Try `http://100.95.171.37:5337/en/play/near-far/prototype?variant=A|B|C`.
- **Round 2 pick (user, 2026-12-21):** chose **A Golden-hour brass lever** (`prototype/near-far/round-2` `7f1b419`) and folded it.


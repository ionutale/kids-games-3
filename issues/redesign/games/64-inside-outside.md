# Game: Inside or outside (`inside-outside`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Sunny cottage doorstep)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-inside-outside` on `prototype/inside-outside/round-1`.
**Order:** 64 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; image via `InsideOutsideArt`; web `src/routes/play/inside-outside/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See a place. Tap inside or outside.

## Question

Redesign **Inside or outside** (`inside-outside`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `inside-outside` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/inside-outside/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-inside-outside` on branch `prototype/inside-outside/round-1`, dev port 5318. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/inside-outside/round-1` (`7164fd8`, pushed; dev port 5318; base `b498a45`). Three mechanics: **A Doorstep home** (cozy house wall with place in attic window, tap inside front door or outside garden gate), **B Garden sorting baskets** (postcard place sorted into inside/outside wicker baskets), **C Twilight lanterns** (moonlit hill, hanging sign with place, light inside/outside lantern). Shared `InsideOutsideArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1396 checks passed, zero errors; 19 shots in `inside-outside-r1-shots/`. Try `http://100.95.171.37:5318/en/play/inside-outside/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Doorstep home** from the Round-1 mechanics, and asked for **massive improvements** → Round 2 interaction + sticker/UI iterations started.
- **Round 2 — doorstep interaction + sticker/UI iterations (built — awaiting user pick):** `prototype/inside-outside/round-2` (`41c583a`, pushed; dev port 5338; base `0941c0a`). Three massive upgrades of A Doorstep home: **A Sunny cottage doorstep** (layered honey-stucco cottage, shingle roof, chimney smoke, clouds/birds/hills, picket fence, stone path, mailbox, shutters, flower box, porch; tap door or gate to swing open), **B Twilight lantern porch** (dusk drag + tap: indigo sky, moon, stars, pines, fireflies, string lights, lantern posts; drag scene medallion to door/gate with hover/slop/cancel or tap), **C Autumn sticker lodge** (sticker book: oaks, hay bales, pumpkins, drifting leaves, washi-taped scene frame; drag/tap die-cut Inside/Outside stickers onto the frame for a stamped honey finish). 1208 checks passed, zero errors; 21 shots in `inside-outside-r2-shots/`. Try `http://100.95.171.37:5338/en/play/inside-outside/prototype?variant=A|B|C`.
- **Round 2 pick (user, 2026-12-21):** chose **A Sunny cottage doorstep** (`prototype/inside-outside/round-2` `41c583a`) and folded it.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Doorstep home** in Round 1, asked for **massive improvements**, then chose **A Sunny cottage doorstep** from Round 2 and folded it.
- **Chosen mechanic:** daytime honey-stucco cottage with shingled roof, chimney smoke, clouds, birds, hills, picket fence, stone path, trees, flowers, butterflies, mailbox, shutters, flower box, porch and happy bunny; round place via `InsideOutsideArt` in the round attic window; tap coral Inside front door or mint Outside garden gate → door/gate swings open with honey glow + 6 sparks + bunny hop + `Yes!`; wrong → coral wobble + `Try again!` + 900 ms lock; 1040 ms empty-pip hold.
- **Fold (`feat/fold-inside-outside` @ `cd7ea9b`, pushed; cherry-picked onto `feat/game-redesign` as `10b5f5c`):** production page rebuilt over real rules (`INSIDE_OUTSIDE_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `inout_door_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple; unused `InsideOutsideArt` home import removed. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`inout_door_hint`, `inout_door_help`; 967 → 969 at fold), existing `inout_*` preserved, four locales verified.
- **Verification:** fold smoke **600 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run + finish copy, hints stage 1/2 + 20 s idle, locales it/ro/de, reduced motion, mobile full tap run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Sunny cottage doorstep scene/engine (`InsideOutsideArt` in attic window, door/gate swing, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototypes `prototype/inside-outside/round-1` (`7164fd8`) and `round-2` (`41c583a`) remain throwaway history.


# Game: Follow the path (`follow-path`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-follow-path` on `prototype/follow-path/round-1`.
**Order:** 60 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `path`; web `src/routes/play/follow-path/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Blue is start. Green is the goal. Which way next?

## Question

Redesign **Follow the path** (`follow-path`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `follow-path` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/follow-path/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-follow-path` on branch `prototype/follow-path/round-1`, dev port 5314. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/follow-path/round-1` (`9d0bfc7`, pushed; dev port 5314; base `b498a45`). Three mechanics: **A Signpost compass garden** (sunny garden fork map with wooden signposts up/down/left/right), **B Stepping-stone river** (fork map on wooden stand, 2×2 stepping stones across a river), **C Campfire trail lanterns** (night camp with tent, campfire, lit map and glowing lanterns). 4 demo boards from seeded `pickRounds` validated against `PATH_LEVELS`; shared `PathArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1182 checks passed, zero errors; 19 shots in `follow-path-r1-shots/`. Try `http://100.95.171.37:5314/en/play/follow-path/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** game objective unclear ("not clear what the objective is") — explanation given (Blue is start, Green is the goal, which way next?); awaiting pick/clearer iteration.
- **Follow-up (user, 2026-12-21):** after the objective explanation (blue start, green goal, which way next?) the user chose **Round 2 with clearer cues** → iteration started on `prototype/follow-path/round-2` (port 5339); blue start marker, green goal marker, visible path and prompt must be unmistakable.
- **Round 2 — clearer path interaction + UI iterations (built — awaiting user pick):** `prototype/follow-path/round-2` (`ca980ae`, pushed; dev port 5339; base `0941c0a`). Three variants of the follow-the-path mechanic with unmistakable start→goal cues: **A Blueprint signpost garden** (big wooden map board with blue START + green ★ GOAL badges, rings, dotted trail on shared `PathArt`; big wooden arrow signpost buttons), **B Stepping-stone river crossing** (blue-trimmed dock map card above river band with lilies/reeds; stepping-stone arrow buttons; ripple on correct), **C Campfire trail lanterns** (night camp with lit map board, string-light bulbs, lantern arrow buttons, nightcap bunny). All: 330 px map (~246 px mobile), guide light runs START → GOAL on correct + 6 sparks + bunny hop, 900 ms lock, 1040 ms hold, localized player copy. 1344 checks passed, zero errors; 19 shots in `follow-path-r2-shots/`. Try `http://100.95.171.37:5339/en/play/follow-path/prototype?variant=A|B|C`.
- **Round 2 pick (user, 2026-12-21):** chose **A Blueprint signpost garden** (`prototype/follow-path/round-2` `ca980ae`) and folded it.


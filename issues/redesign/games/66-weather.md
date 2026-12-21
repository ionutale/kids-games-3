# Game: Weather (`weather`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent World tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-weather` on `prototype/weather/round-1`.
**Order:** 66 of 101 — remaining, area order

**Area:** World · **Access:** Paid
**Current shape:** kind `choice`; image via `WeatherArt`; web `src/routes/play/weather/`; iOS builder `scripts/ios/builders/world.mjs`.
**Learning goal:** See a scene. Tap sunny, rainy, cloudy, or snowy.

## Question

Redesign **Weather** (`weather`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `weather` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/weather/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-weather` on branch `prototype/weather/round-1`, dev port 5320. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/weather/round-1` (`cd4f1fa`, pushed; dev port 5320; base `b498a45`). Three mechanics: **A Sky window** (cozy curtained window, scene in arched frame, weather word cards on wooden sill), **B Weather dial** (round teal/brass dial with scene hub + weather wedges, needle swings on tap), **C Forecast shutters** (wooden forecast booth with scene sign and weather-word shutter doors that roll open). 4 demo boards covering all four weathers; shared `WeatherArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1309 checks passed, zero errors; 19 shots in `weather-r1-shots/`. Try `http://100.95.171.37:5320/en/play/weather/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Sky window** from the Round-1 mechanics; fold now.


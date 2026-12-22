# Game: Ask or grab (`ask-grab`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-ask-grab` on `prototype/ask-grab/round-1`.
**Order:** 99 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/ask-grab/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** See a choice. Tap ask or grab.

## Question

Redesign **Ask or grab** (`ask-grab`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `ask-grab` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/ask-grab/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-ask-grab` on branch `prototype/ask-grab/round-1`, dev port 5388. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/ask-grab/round-1` (`002c725`, pushed; dev port 5388; base `4ceac97`). Three mechanics: **A Playground pick** (sunny playground with slide/swing/hopscotch/easel, two Ask/Grab cards), **B Garden gate doors** (garden with hanging sign and wooden gate; Ask/Grab door panels swing open), **C Café bubbles** (cosy café corner, bunny host; pop Ask/Grab speech bubbles). 4 demo boards (raise-hand→ask, push-in→grab, wait-turn→ask, take-without→grab); shared `BatchSceneArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1378 checks passed, zero errors; 19 shots in `ask-grab-r1-shots/`. Try `http://100.95.171.37:5388/en/play/ask-grab/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Playground pick** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — playground pick iterations (built — awaiting user pick):** `prototype/ask-grab/round-2` (`12eee34`, pushed; dev port 5404; base `11382af`). Three refinements of A Playground pick: **A Sunny slide** (morning playground, LumiSun, clouds, slide, swing, hopscotch, flowers, butterflies, easel picture + bunny; tap chunky icon cards or drag up onto easel with 44 px threshold/ghost/cancel), **B Golden hour pull** (sunset playground, low sun, sunrays, long-shadow hills, kites, lamps, hanging sign on beam; tap ribbon card or pull handle down — strap stretches, pull bar fills at 44 px), **C Night lights** (moonlit playground, crescent moon, stars, fairy lights, fireflies, glowing frame, hanging paper lantern; tap glowing orb or drag to lantern, lantern `.drop-hot` → lit). 1445 checks passed, zero errors; 22 shots in `ask-grab-r2-shots/`. Try `http://100.95.171.37:5404/en/play/ask-grab/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunny slide** from Round 2 ("A for all"); fold launched on `feat/fold-ask-grab`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunny slide** ("A for all") and folded it.
- **Chosen mechanic:** morning playground with LumiSun, clouds, slide, swing, hopscotch, flowers, butterflies, easel picture and bunny; tap chunky icon cards or drag a card up onto the easel (44 px threshold, ghost, hot/ready easel, pointer/Escape cancel); wrong pick coral wobble + 900 ms lock ignoring taps, right pick + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-ask-grab` @ `94c696c`, pushed; cherry-picked onto `feat/game-redesign` @ `5f80035`):** production page rebuilt over real rules (`ASK_GRAB_LEVELS`, `pickRounds`, `SCENE_ANSWER`, 10 levels × 3 rounds; `src/lib/ask-grab.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `BatchSceneArt` → `AskGrabArt`, `BunnyFace`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`askgrab_easel_hint`, `askgrab_easel_help`), 999 → 1001 keys/locale, identical four locales.
- **Verification:** fold smoke **108 checks** passed, zero errors, 8 shots in `ask-grab-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port can mirror Sunny slide using existing `AskGrabArt`/imagesets and route `askgrab_easel_hint`/`askgrab_easel_help`; drag-up gesture is web-only with tap fallback. Prototypes `round-1` (`002c725`) and `round-2` (`12eee34`) remain throwaway history.

# Game: Up or down (`up-down`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Sky Lift)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-up-down` on `prototype/up-down/round-1`.
**Order:** 65 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; image via `UpDownArt`; web `src/routes/play/up-down/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See something moving. Tap up or down.

## Question

Redesign **Up or down** (`up-down`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `up-down` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/up-down/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-up-down` on branch `prototype/up-down/round-1`, dev port 5319. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/up-down/round-1` (`90d6703`, pushed; dev port 5319; base `b498a45`). Three mechanics: **A Sky Lift** (tap Up or Down to send the lift car with the scene up/down a glass tower with pulley, clouds, bunny operator), **B Sorting Garden** (drag or tap scene card into Up cloud / Down pond baskets), **C Direction Dial** (tap Up/Down pad to swing a brass weather-vane needle, 12 ticks, dial-keeper bunny). 1569 checks passed, zero errors; 19 shots in `up-down-r1-shots/`. Try `http://100.95.171.37:5319/en/play/up-down/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Sky Lift** from the Round-1 mechanics; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Sky Lift** from Round 1 and folded it.
- **Chosen mechanic:** glass tower with roof/lamp, shaft, cable, spinning pulley, 3 floors, clouds, hills and bunny lift operator; lift car carries the round's `UpDownArt` scene; tap Up or Down to send the car the way the scene moves → honey ring/chip/arrow, car glides, 6 sparks, bunny hop; wrong → coral car + option wobble + `Try again!` + 900 ms lock; 1040 ms empty-pip hold then advance.
- **Fold (`feat/fold-up-down` @ `2acd24d`, pushed; cherry-picked onto `feat/game-redesign`):** production page rebuilt over real rules (`UP_DOWN_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `updown_lift_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`updown_lift_hint`, `updown_lift_help`; 947 → 949 at fold), existing `updown_*` preserved, four locales verified.
- **Verification:** fold smoke **3478 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 all 6 scenes full run, hints stage 1/2 + 20 s idle, locales it/ro/de, reduced motion, mobile full tap run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Sky Lift scene/engine (`UpDownArt` car in glass tower, Up/Down calls, holds/locks/reduced motion, shared fruit imagesets/win) and 2 new strings. Prototype `prototype/up-down/round-1` (`90d6703`) remains throwaway history.


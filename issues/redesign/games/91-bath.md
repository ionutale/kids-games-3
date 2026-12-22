# Game: Take a bath (`bath`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-bath` on `prototype/bath/round-1`.
**Order:** 91 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `sequence`; image via `BathArt`; web `src/routes/play/bath/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** Tap the steps in the right order.

## Question

Redesign **Take a bath** (`bath`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `bath` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/bath/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-bath` on branch `prototype/bath/round-1`, dev port 5380. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/bath/round-1` (`ee3bc7a`, pushed; dev port 5380; base `4ceac97`). Three mechanics: **A Tub-side caddy** (tiled bathroom, claw-foot tub, bunny; porcelain step cards in a row on wooden caddy across the tub), **B Bubble cloud** (foamy bubble bath, duck, bunny; steps float as soap bubbles to pop into bubble slots), **C Tiled wall grid** (tiled wall, sunny window, striped towel; steps as 3-column wall tiles filling numbered rim tokens). Multi-step sequences of 3/4/5/6 steps from seeded `dealBathSteps` validated against `BATH_ORDER`/`isNextBathStep`. 1204 checks passed, zero errors; 19 shots in `bath-r1-shots/`. Try `http://100.95.171.37:5380/en/play/bath/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Tub-side caddy** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — tub caddy iterations (built — awaiting user pick):** `prototype/bath/round-2` (`7e8fd27`, pushed; dev port 5396; base `11382af`). Three refinements of A Tub-side caddy: **A Sunrise caddy** (sunlit mint tiles, arched window + sun/clouds, round mirror, shelf bottles/towels, hanging plant, claw-foot tub with faucet/water/foam/steam/duck, bunny; drag porcelain card to glowing tub-rim tray — ghost/hover/hot tray/drop/cancel/Escape — or tap), **B Twilight spa caddy** (evening candlelit violet spa, stars, moonlit arch window, 7 string bulbs, oval mirror, flickering candles, foamy spa tub, bunny peeking; tap card to pick up then tap glowing rail slot which previews picked BathArt), **C Starlight carousel** (night starry porthole + moon, shooting star, bunting, pendant lamp light cone, slipper tub, wooden turntable carousel with brass frame cards; tap side cards or ‹ › arrows to turn a card to front, then tap big front card). 1331 checks passed, zero errors; 29 shots in `bath-r2-shots/`. Try `http://100.95.171.37:5396/en/play/bath/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunrise caddy** from Round 2 ("A for all"); fold launched on `feat/fold-bath`.

## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunrise caddy** ("A for all") and folded it.
- **Chosen mechanic:** sunlit mint bathroom with arched window/sun/clouds, round mirror, shelf bottles/towels, hanging plant, claw-foot tub (faucet, water, foam, steam, duck, bunny), porcelain step cards and a glowing tub-rim tray; drag a card to the tray (ghost/hover/hot tray/drop/cancel/Escape) or tap; correct step green + 6 sparks + 1040 ms hold with honey pips waiting empty, wrong step coral wobble + 900 ms lock ignoring taps.
- **Fold (`feat/fold-bath` @ `19c2cdf`, pushed; cherry-picked onto `feat/game-redesign` @ `c941868`):** production `src/routes/play/bath/[level]/+page.svelte` rebuilt over real rules (`BATH_LEVELS`, `dealBathSteps`, `isNextBathStep`, 10 levels, 3–6 step rounds; `src/lib/bath.ts` untouched); 20 s idle hint + `? Help` stage 1/2, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile 390×844 fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels (L10 finish). Overview now 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb. No new art keys/assets.
- **Copy:** +2 keys/locale (`bath_caddy_hint`, `bath_caddy_help`), 999 → 1001 keys/locale, identical en/it/ro/de; existing `bath_*` keys untouched.
- **Verification:** fold smoke **417 checks**, zero errors, 8 shots in `bath-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (using local rootDirs override because symlinked `node_modules` resolves `$types` to the main repo).
- **iOS impact:** rules/payload unchanged (`sequence`); later iOS batch port needs Sunrise caddy scene/engine (sunlit mint bathroom, claw-foot tub, porcelain cards, drag-to-tray + tap, holds/locks/reduced motion, shared `BathArt`/`BunnyFace`/win fruit imagesets) and the 2 new strings. Prototype `prototype/bath/round-1` (`ee3bc7a`) and `round-2` (`7e8fd27`) remain throwaway history.

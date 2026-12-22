# Game: Brush your teeth (`brush-teeth`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — final expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Daily tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** final round-1 batch 86–101 starting 2026-12-21 (ports 5375–5390); prototype worktree `prototype-brush-teeth` on `prototype/brush-teeth/round-1`.
**Order:** 90 of 101 — remaining, area order

**Area:** Daily life · **Access:** Paid
**Current shape:** kind `sequence`; image via `BrushArt`; web `src/routes/play/brush-teeth/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** Tap the steps in the right order.

## Question

Redesign **Brush your teeth** (`brush-teeth`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `brush-teeth` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/brush-teeth/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** final expanded parallel lane; prototype worktree `prototype-brush-teeth` on branch `prototype/brush-teeth/round-1`, dev port 5379. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/brush-teeth/round-1` (`b200c0d`, pushed; dev port 5379; base `4ceac97`). Three mechanics: **A Sink-side step shelf** (tiled bathroom with sink/mirror/cup/drops and bunny; tap next shuffled step card on wooden shelf), **B Brushing dial** (round bubbly dial with toothbrush pointer; tap next step wedge around dial at its `BRUSH_ORDER` angle), **C Routine sticker chart** (sunny wall with numbered routine chart; pick step tile from tray then tap next empty slot). Multi-step sequences from seeded `dealBrushSteps` validated against `BRUSH_ORDER`/`isNextBrushStep`; shared `BrushArt`/`BunnyFace`/`FruitArt`/`Confetti`. 1112 checks passed, zero errors; 19 shots in `brush-teeth-r1-shots/`. Try `http://100.95.171.37:5379/en/play/brush-teeth/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Sink-side step shelf** from Round 1 and asked to **iterate Round 2 on the A option**.
- **Round 2 — step shelf iterations (built — awaiting user pick):** `prototype/brush-teeth/round-2` (`5604bb8`, pushed; dev port 5395; base `11382af`). Three refinements of A Sink-side step shelf: **A Sunbeam sink shelf** (morning sunlit mint tiles, frosted window with LumiSun, sunbeams, oval mirror, sink/faucet drips, toothbrush cup, towel rail; tap step card or drag onto sink — ghost/hot green sink/cancel; wrong drop lock), **B Twilight glow shelf** (evening deep-teal tiles, arch window with moon/stars, mirror ringed by 6 vanity bulbs, steam wisps, walnut shelf with amber strip; tap-only — tile hops and a fly clone arcs to numbered routine rail above mirror, next slot glows), **C Starry sticker shelf** (starry night wall, moonlit window + shooting star, nightlight, lavender sink; pick puffy sticker then tap next numbered slot or drag straight in — slots heat green, slap animation). 1190 checks passed, zero errors; 21 shots in `brush-teeth-r2-shots/`. Try `http://100.95.171.37:5395/en/play/brush-teeth/prototype?variant=A|B|C`.
- **Art remediation (2026-12-21):** user asked for better scene illustrations than the placeholder/abstract SVG shapes; replaced with clearer children's-book SVG art using existing art keys/components (main `faa3e4c`, `f1a0a3a`, `0e35dc7`, `b78f61c`; no new art keys, no new messages), prototype worktrees updated in place (dev server HMR). Awaiting user art review + Round-2 pick.
- **Pick (user, 2026-12-22):** chose **A Sunbeam sink shelf** from Round 2 ("A for all"); fold launched on `feat/fold-brush-teeth`.
## Resolution

- **Verdict (user, 2026-12-22):** chose Round-2 **A Sunbeam sink shelf** ("A for all") and folded it.
- **Chosen mechanic:** morning sunlit mint-tile bathroom with frosted LumiSun window, sunbeams, oval mirror, faucet drips, toothbrush cup and towel rail; tap step cards or drag a card onto the sink (ghost, hot green sink, cancel/Escape; wrong drop triggers lock); wrong step coral wobble + 900 ms lock ignoring taps/drops, right step + 6 sparks + 1040 ms hold with pips waiting empty; 20 s idle + `? Help` stage 1/2; win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars + Next/Play again/All levels; reduced motion, mobile 390×844.
- **Fold (`feat/fold-brush-teeth` @ `6609203`, pushed; cherry-picked onto `feat/game-redesign` @ `2875c0e`):** production sequence page rebuilt over real rules (`BRUSH_LEVELS`, `dealBrushSteps`, `isNextBrushStep`, `keepsBrushOrder`, 10 levels; `src/lib/brush-teeth.ts` untouched); overview 10 realistic `FruitArt` thumbs via `LEVEL_FRUITS`; home card apple thumb; no new art keys/assets (shared `BrushArt`, `BunnyFace`, `LumiSun`, `FruitArt`, `Confetti`).
- **Copy:** +2 keys/locale (`brush_sink_help` helper copy, `brush_drop_sink` localized sink drop-target label), 999 → 1001 keys/locale, identical four locales; hints reuse existing `brush_hint_first`/`brush_hint_next` + `shapes_hint_this`.
- **Verification:** fold smoke **3908 checks**, zero errors, 8 shots in `brush-teeth-fold-shots/`; `vitest` 101/259; `vite build` OK; prettier clean; `svelte-check` 0 errors + 3 pre-existing `OppositeArt` warnings (local rootDirs override).
- **iOS impact:** no new art keys/payload/scene changes (`sequence`); later iOS sync only needs the 2 new localized strings if native reuses web helper copy. Prototypes `round-1` (`b200c0d`) and `round-2` (`5604bb8`) remain throwaway history.

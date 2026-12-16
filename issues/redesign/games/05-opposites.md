# Game: Opposites (`opposites`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: First letters (letters)](04-letters.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 05 of 101 — free set

**Area:** Letters · **Access:** Free
**Current shape:** kind `choice`; native `wordPair`; web `src/routes/play/opposites/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See one picture. Tap the opposite.

## Question

Redesign **Opposites** (`opposites`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `opposites` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/opposites/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (in progress):** prototyped A Magic mirror (drag or tap a sticker into a magic mirror; the opposite snaps in with a sparkle and links the pair), B Sticker hunt (find the opposite sticker hidden among seven stickers in a busy classroom scene; it flies onto the prompt card), C Opposite dial (drag the honey pointer ring around the prompt hub — or tap a sticker — to aim at the opposite and lock the dial) on `prototype/opposites/round-1` (pushed), reusing the realistic bunny-face and shared fruit stickers for feelings/size with placeholder SVG icons for sky/way until the iteration round; 4 demo pairs (one per kind) verified in English with wrong/correct interactions, reset/replay, plus it/ro/de labels and mobile overflow checks, no console errors or broken images. **User picked C — Opposite dial.**
- **Round 2 — interaction + sticker/UI iterations (in progress):** prototyped three Opposite-dial iterations on `prototype/opposites/round-2` (`ef0ad75`, pushed), all using realistic stickers in the locked Realistic 3D film style and 4 demo pairs (feelings, size, sky, way): **A Turntable carousel** (wooden lazy-Susan wheel spins under a fixed coral arrow — drag around the dial or tap a sticker; seat plates counter-rotate to stay upright; 0/±60/180° snap, wrong snaps back), **B Compass dial** (fixed sticker wells on a compass face with tick ring; drag the honey pointer or tap a sticker; the aimed sticker lifts and shows its localized word chip), **C Flip-reveal dial** (bare die-cut stickers on a soft pastel dial with a coral pointer ring; on success the hub flips to the opposite and the chosen sticker flips to the prompt, swapping the pair with sparkles). Generated Opposites' stickers via the qwen-image-studio MCP service (`http://192.168.1.10:4173/mcp`, flux2-klein-4b-bf16, 768×768, 4 steps, seeds 14101–14106): 6 masters (`sun`, `moon`, `cloud`, `star`, `rainbow`, `arrow`) → 9 transparent WebPs for `opposite.sky.{sun,moon,cloud,star,rainbow}` and `opposite.way.{up,down,side,left}` (down/side/left derived as rotations of the up arrow), with masters in `art/stickers/opposites/masters/`, review contact sheet in `art/stickers/opposites/review/contact-sheet.png`, manifest in `art/stickers/opposites/sources.json`, generation/prep scripts in `scripts/stickers/opposites/` and assets in `static/stickers/opposites/` (all on the prototype branch; `opposite.size.*` reuse the shared fruit stickers scaled and `face.*` uses the existing bunny-face parts). Verified all three in English (drag + tap, wrong → retry/reset, 4 rounds, finish/replay, sky/way sticker images loaded), it/ro/de localized labels, 390×844 no overflow, no console errors or broken images. User choice pending.

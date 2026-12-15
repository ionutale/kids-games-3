# Game: Count the fruit (`count-fruit`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: Feelings faces (feelings)](01-feelings.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 02 of 101 — free set

**Area:** Numbers · **Access:** Free
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/count-fruit/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Count the fruit and tap the right number.

## Question

Redesign **Count the fruit** (`count-fruit`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `count-fruit` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/count-fruit/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done):** prototyped A Tap & pack (tap each fruit to pack the basket with numbered 1:1 badges, then tap the number), B Number path hop (count fruit, then hop Bunny along a 1–10 number path to the answer), C Mixed fruit picnic (count only the named fruit among other fruits scattered in a picnic scene) on `prototype/count-fruit/round-1` (`324e117`, pushed). User chose **A — Tap & pack**.
- **Round 2 — iteration (in progress):** 3 interaction + sticker/UI iterations of Tap & pack in the locked Realistic 3D film style, on `prototype/count-fruit/round-2` (`9315b1d`, pushed): **A Sticker basket** (crate + woven basket, numbered badges, wooden number tiles), **B Ten-frame tray** (fruit pile + pre-numbered 1–10 ten-frame, number sticker cards), **C Picnic bag + number sticker** (pack into a paper bag, stick the matching number sticker on the tag). Realistic fruit stickers generated locally for all 10 `fruit.*` fruits (raw masters + cut-out WebP in the prototype branch). **User chose B — Ten-frame tray**; asking whether to iterate again before folding it into the real game.

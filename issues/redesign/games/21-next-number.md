# Game: What number is next? (`next-number`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: Match the number (match-count)](20-match-count.md) is closed.
**Status:** claimed (rolling parallel lane 21–23; in progress)
**Parallel lane:** round 1 starting in parallel with games 22–23 (user-authorized 2026-12-19).
**Order:** 21 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `numberRow`; web `src/routes/play/next-number/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** Numbers in a row. Tap the number that comes next.

## Question

Redesign **What number is next?** (`next-number`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `next-number` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/next-number/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/next-number/round-1` (`a22a2c8`, pushed; dev port 5240), all over the same four demo boards mirroring the level ladder: Board 1 Level 1 / apple / 1, 2 → 3 (options 3, 5; 2 shown); Board 2 Level 4 / banana / 4, 5, 6 → 7 (options 9, 7, 2); Board 3 Level 7 / lemon / 2, 4, 6 → 8 (step 2, options 8, 10, 12); Board 4 Level 10 / watermelon / 6, 7, 8, 9 → 10 (4 shown, tight, options 11, 10, 12) — using the localized title (`next_name`) and back link (`allLevels`), wrong choices coral + `tryAgain` with a 900 ms lock (no fail state, misses counted total across boards), right choices 6 sparkles + `correctTap` + honey pip after the 1040 ms hold, done screens with Confetti + Play again + 3 stars, Reset, a prototype-state panel and the 10-fruit shared tray:
  - **A Orchard number trail** — sunny orchard trail: two-tone sky, glowing sun, 2 drifting clouds, 2 layered green hills, grass, 2 apple trees with 6 red apples, picket fence, 4 flowers and a wooden boardwalk path; a trail of wooden tiles each shows its numeral and that many fruit minis, ending in a dashed “?” tile; three wooden number coins sit in a little tray below. Tap the coin that comes next: it hops green, the blank tile fills green with the answer numeral and answer-many fruit minis popping in (45 ms stagger) behind 6 sparks, helper turns green “N comes next in the row!”; wrong coin shakes coral + locks 900 ms. Done “Orchard trail complete!”.
  - **B Counting train station** — sunny station with coral/cream striped scalloped awning, 3-dot station sign, sky/sun/2 clouds/hills/grass, wooden platform, rails and a teal toy engine (cab, window, stripe, boiler, funnel, dome, headlight, 2 steam puffs, 3 wheels); a row of numbered fruit crates ends in an empty dashed crate, and numbered cargo crates sit on a slatted trolley. Drag the crate that comes next onto the empty crate (fixed rotated ghost crate, dimmed source, hot honey target, calm drop-away with no penalty, 8 px drag threshold, pointer + mouse/touch) or just tap it: right fills the target crate green with the answer numeral + fruit minis, the engine toots, 6 sparks; wrong crate shakes coral + 900 ms lock.
  - **C Bunny's block tower** — cozy sunlit playroom (striped wallpaper, window with sky/sun/cloud/bars, wooden shelf + potted plant, plank floor, braided oval rug) with the shared realistic bunny `face.happy` peeking beside a vertical tower of numbered fruit blocks stacked upward and a dashed “?” slot on top. Tap the chunky wooden number block that comes next: it hops onto the tower top green with the answer numeral + fruit minis, the tower bounces, Bunny hops, 6 sparks; wrong block shakes coral, Bunny oops-wobbles, 900 ms lock.
  - Sticker/art note: no sticker assets, WebPs or art keys generated (819 keys unchanged; 518 sticker keys / 301 legacy unchanged); all three reuse the 10 approved shared realistic `fruit.*` stickers via `FruitArt`/`StickerImage`, and C reuses the shared realistic bunny `face.happy` sticker via `BunnyFace`.
  - Verified all three variants end-to-end (**995 checks**): banner/back/tabs/taglines; 10-fruit shared tray; fixed dev-only bottom switcher (arrows/keyboard ←/→ wrap, `?variant=` via replaceState, history stable, tabs reset fresh, mid-hold timer clearing); A/B/C full four-board desktop runs with synchronous 900 ms lock probes, wrong → coral shake + lock clears keeping misses, right → green/6 sparks/hold keeps pip waiting then honey pip fills and advances, Reset mid-hold, win cards + Play again + Reset; locales it/ro/de (21 checks each: html lang, localized back link/title/feedback `Try again!`/`Yes!`, advances); dedicated reduced-motion context full A/B/C board 1→2 (cloud drift off, transitions 0 s, static pops, static green results, hidden sparks, static ghost with no rotation, static engine toot/Bunny hop, hold still 1040 ms, instant honey pip); mobile 390×844 touch full four-board runs for A/B/C (tap targets ≥44 px, no overflow, win + Play again). 11 shared sticker WebPs (10 fruits + bunny) verified 200 `image/webp`; 10 shared fruits referenced in DOM. Zero page errors, zero console errors, zero HTTP ≥ 400 responses.

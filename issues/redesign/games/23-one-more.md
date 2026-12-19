# Game: One more (`one-more`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — rolling parallel lane window 21–23 (user-authorized 2026-12-19); [Game: One less (one-less)](22-one-less.md) runs in the same lane.
**Status:** claimed (rolling parallel lane 21–23; in progress)
**Parallel lane:** round 1 starting in parallel with games 21 and 22 (user-authorized 2026-12-19).
**Order:** 23 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/one-more/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See a pile. Tap the number that is one bigger.

## Question

Redesign **One more** (`one-more`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `one-more` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/one-more/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/one-more/round-1` (`44ef0fa`, pushed; dev port 5242), all over the same four demo boards mirroring the level ladder: Board 1 Level 1 / apple / 1 + 1 = 2 (options 4, 2); Board 2 Level 4 / banana / 3 + 1 = 4 (options 4, 1, 6); Board 3 Level 7 / lemon / 5 + 1 = 6 (options 8, 6, 7); Board 4 Level 10 / watermelon / 7 + 1 = 8 (tight, options 9, 8, 10, 6) — using localized title (`omore_name`), back link (`allLevels`) and `correctTap`/`tryAgain` feedback (prototype scene helpers stay English by design; no new messages), 900 ms wrong lock (no fail state, misses counted), short hold then honey pip fills (3 honey pips across boards 1–3; board 4 completion wins), 6 sparks, Reset, prototype-state panel, Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Orchard add-one basket** — sunny orchard market stall with scalloped striped awning, wooden tray holding the fruit pile, a small empty wicker “+1” basket and gold number coins. Tap the number coin that is one more: the right coin turns green and hops into the wooden tag, one realistic fruit hops into the +1 basket, tray/rim turn green, 6 sparks + `Yes!`; wrong coin shakes coral + 900 ms lock.
  - **B Ten-frame garden row** — cool morning garden with sky/sun/clouds/hills and a wooden ten-frame crate (5 × 2 cells) plus a dashed “+1 slot” crate; stone number blocks wait below. Drag the stone number block that is one more into the +1 slot (fixed ghost follows the pointer, honey-hot slot glow, calm drop-away cancels with no penalty) or just tap it: right slides the block into the slot and one more realistic fruit fills the next ten-frame cell, crate greens + 6 sparks; wrong block shakes coral + 900 ms lock.
  - **C Bunny's next plate** — pastel picnic with shared realistic bunny `face.happy`, bunting, gingham blanket, two plates (first plate with the fruit pile, next plate with a “+1” token) and pastel number cards. Drag the number card that is one more onto Bunny's next plate (hot honey glow, calm drop-away) or tap it: right lands the card token, one realistic fruit pops onto the next plate, both plates green, Bunny hops/glows + 6 sparks; wrong card shakes coral + 900 ms lock.
  - Sticker/art note: no sticker assets, WebPs or art keys generated (819 keys unchanged; 518 sticker keys / 301 legacy unchanged); all three reuse the 10 approved shared realistic `fruit.*` stickers; C reuses shared bunny `face.happy` via `BunnyFace`.
  - Verified all three variants end-to-end (**2168 checks** across 10 sections): board rules validated against `ONE_MORE_LEVELS`; shell/banner/tabs/tray/switcher/URL/history/tabs reset/mid-hold timer clearing; A/B/C full four-board desktop runs (wrong → coral shake + synchronous 900 ms lock probe blocks taps → clears, right → green/6 sparks/hold keeps pip waiting then fills + advances), drag + calm drop-away for B/C, win cards with realistic apple + watermelon + 3 stars, Play again + Reset; locales it/ro/de (91 checks combined); dedicated reduced-motion full runs (ambient/transitions off, static results, hidden sparks, static ghost, instant honey pips); mobile 390×844 touch full runs for A/B/C (chunky targets, no overflow, wins); 11 shared sticker WebPs (10 fruits + bunny) verified 200 `image/webp`. Zero page errors, zero console errors, zero HTTP ≥ 400 responses.

# Game: One less (`one-less`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — rolling parallel lane window 21–23 (user-authorized 2026-12-19); [Game: What number is next? (next-number)](21-next-number.md) runs in the same lane.
**Status:** claimed (rolling parallel lane 21–23; in progress)
**Parallel lane:** round 1 starting in parallel with games 21 and 23 (user-authorized 2026-12-19).
**Order:** 22 of 101 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/one-less/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See a pile. Tap the number that is one smaller.

## Question

Redesign **One less** (`one-less`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `one-less` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/one-less/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/one-less/round-1` (`095758d`, pushed; dev port 5241), all over the same four demo boards mirroring the level ladder and validated against `ONE_LESS_LEVELS`: Board 1 Level 1 / apple / shown 3 → 2 (options 4, 2); Board 2 Level 4 / banana / shown 5 → 4 (options 2, 4, 6); Board 3 Level 7 / lemon / shown 7 → 6 (options 5, 6, 8); Board 4 Level 10 / watermelon / shown 9 → 8 (tight, options 7, 10, 8, 6) — using localized title (`oless_name`), back link (`allLevels`) and `correctTap`/`tryAgain` feedback (prototype helpers stay English by design; no new messages), 900 ms wrong lock (no fail state, misses counted), 1040 ms hold then honey pip fills, 6 sparks, Reset, prototype-state panel, Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Orchard one-less cart** — sunny market cart with red/cream scalloped awning, posts, hanging “−1 one less” sign, wooden counter + ledge, wheels, tufts and flowers; the shown fruit pile sits in a slatted wooden crate with a count chip and “?” tag beside a green-rimmed wicker “−1” basket. Tap the wooden number coin that is one less: the coin hops green, the crate greens, the last fruit leaves a dashed spot, the tag shows the answer and one fruit pops into the −1 basket with 6 sparks; wrong coin shakes coral + 900 ms lock.
  - **B Bunny's garden stall** — mint/cream awning garden stall with 13 pastel bunting flags, fence, flowers, gingham-trimmed counter and chalkboard, hosted by the shared realistic bunny `face.happy` peeking over the awning; a big plate holds the fruit pile. Drag the pastel number card onto the chalkboard (fixed rotated ghost, dimmed source, honey-hot chalkboard, calm drop-away) or tap it: right turns card + chalkboard + plate green, the last fruit leaves a dashed “−1” spot with a floating −1 tag, Bunny hops, 6 sparks; wrong card/chalkboard shake coral + 900 ms lock.
  - **C Pond stepping stones** — sunny lily pond (sky, sun, clouds, reeds, shimmering water, 5 lilies, 4 blooms, wooden dock tray + “−1” lily pad) with numbered stones and a frog perched on the shown number. Tap the option stone that is one less: the frog hops back one stone and lands, the tray count updates with a dashed spot and a mini fruit lands on the −1 lily pad; right → green landing stone + 6 sparks + `Yes!`; wrong → coral stone + frog lands on the true one-less stone with a honey ring and the helper reveals “Tap N!”, 900 ms lock, then the frog returns to the shown stone (miss kept).
  - Sticker/art note: no sticker assets, WebPs or art keys generated (819 keys unchanged; 518 sticker keys / 301 legacy unchanged); all three reuse the 10 approved shared realistic `fruit.*` stickers; B reuses shared bunny `face.happy` via `BunnyFace`.
  - Verified all three variants end-to-end (**1375 checks**): ladder/static verification; shell/tabs/tray/switcher/URL/history/mid-hold timer clears; A/B/C full four-board desktop runs (wrong → coral shake + synchronous 900 ms lock probe blocks taps → clears, right → green/6 sparks/1040 ms hold/pip → advance), drag + calm drop-away for B, win cards + Play again + Reset; locales it/ro/de (23 checks each); dedicated reduced-motion full four-board runs for A/B/C (ambient/transition off, static results, hidden sparks, static ghost, instant pips); mobile 390×844 touch full four-board runs for A/B/C (chunky targets, no overflow, wins + Play again); 11 shared sticker WebPs (10 fruits + bunny) 200 `image/webp`. Zero page errors, zero console errors (filtered AudioContext list empty), zero HTTP ≥ 400 responses.

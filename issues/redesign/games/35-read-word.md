# Game: Read the word (`read-word`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Letters ticket runs in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with 35 read-word; 31 make-ten, 32 same-number, 33 num-before-after and 34 money-coins wrap up round 1 / await picks.
**Order:** 35 of 100 — remaining, area order

**Area:** Letters · **Access:** Paid
**Current shape:** kind `choice`; native `word`; web `src/routes/play/read-word/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** See the word. Tap the matching picture.

## Question

Redesign **Read the word** (`read-word`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `read-word` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/read-word/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/read-word/round-1` (`b369faa`, pushed; dev port 5263; base `f5b67d0`), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and validated against `READ_LEVELS`: Board 1 Level 1 · fruit · answer `apple` → options [apple, banana]; Board 2 Level 4 · shape · answer `star` → [star, circle]; Board 3 Level 7 · feeling · answer `happy` → [happy, sad, angry]; Board 4 Level 10 · fruit (tight) · answer `pear` with close partner `apple` included → [apple, pear, orange] (all in CLOSE_FRUIT). Display words use the exact real-page `wordFor` localization: fruit via `WORDS[locale]`, shapes/feelings via capitalized localized `shape_*`/`emotion_*` messages (e.g. it `La mela` / `La stella` / `Felice`; ro `Mărul` / `Steaua` / `Fericit`; de `Apfel` / `Stern` / `Glücklich`); localized `read_name`, `read_tap`, `allLevels`, `correctTap`/`tryAgain` (prototype helper/banner/state panel English by design; no new messages/art keys; reuse existing shared `FruitArt` realistic fruit stickers, `ShapeArt`, and `BunnyFace` emotion faces — no new art keys), 900 ms wrong lock (picture options disabled/ignored; misses counted; no fail state), 1040 ms hold then honey pip, 6 sparks, 3 pips, Reset, state panel (`Read`, `0 / 1` → `1 / 1`, `Picked ${word} ✓` / `Picked ${word} · not right`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray:
  - **A Storybook nook** — cozy sunlit reading nook (window/sky/sun/clouds, 8-book shelf, potted plant, braided rug), open big **storybook** on a wooden stand: left page shows the localized target word in big friendly type with a bobbing star pointer, right page has an empty dashed picture frame; picture cards (2–4) in a tray below. Tap matching picture → art pops into the book frame with green ring/✓, word glows green, 6 sparks, bunny reading buddy hops, hold; wrong → coral card wobble, bunny oops, lock. Hook `data-page-filled`.
  - **B Label the market crates** — sunny FARM MARKET stall (bunting, hanging sign, hills, wooden table, bunny shopkeeper, clipboard, 2–4 wooden **picture crates** with produce-tag strings). Chunky wooden word tag `.rw-tag` lies on the clipboard; **drag** it onto the matching picture crate (8 px threshold, fixed rotated ghost `[data-drag-ghost]`, dimmed source, honey-hot crate ring on hover, calm drop-away cancels with no penalty) **or tap** a crate. Right → label snaps onto the crate with a green ✓ sticker + pop, crate hops with honey ring, word tag glows green, 6 sparks, bunny hop, hold; wrong → crate + tag coral wobble, tag springs back, 900 ms lock blocking taps/drags. Hooks `data-label-placed`, `data-dragging`.
  - **C Word-bot scanner** — toy reading factory with a friendly CSS boxy word-bot (screen face, blinking antenna, arms, body screen displaying the localized target word) behind a rolling conveyor belt carrying 2–4 picture tiles. Tap the matching tile → phase `scanning` (420 ms beam sweep, conveyor pauses), tile lifts/greens with honey ring + ✓, bot screen/face turns green, arms up, antenna blinks fast, 6 sparks, hold; wrong tile → coral wobble + surprised coral bot shake + 900 ms lock. Hooks `data-phase="answer|scanning|done"`, `data-scanned`, `data-bot-state`.
  - Verified all three variants end-to-end (**2836 checks** across 10 sections, three consecutive clean runs, 21 screenshots, locales it/ro/de 90 combined): board/demo validation vs READ_LEVELS; shell/banner/tabs/tray/switcher/URL/history + mid-hold/mid-lock/mid-drag switches; desktop A/B/C full 4-board runs (localized target word for the board kind, exact `[data-option]` keys + real art, wrong + sync 900 ms lock probes, right + 6 sparks + hold pip wait + advance, B drag ghost/hot/crate/calm drop-away + drop-right + tap, wins + Play again + Reset mid-scan/mid-drag); locales; reduced motion (static results, hidden sparks, holds 1040/900, Confetti 0 on win); mobile 390×844 touch full 4-board runs A/B/C (no overflow, options ≥44 px, wins); assets 10 fruit WebPs + shapes + bunny 200 `image/webp`. Zero page errors, zero console errors, zero HTTP ≥400. Awaiting the user's pick.

- **Pick (user, 2026-12-20):** chose **A Storybook nook** from the Round-1 mechanics; Round-2 storybook interaction + sticker/UI iterations are in progress on `prototype/read-word/round-2`.

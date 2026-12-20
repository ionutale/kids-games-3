# Game: Tens and ones (`place-value`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — rolling lane window (user-authorized 5-lane rolling window, 2026-12-20); adjacent Numbers tickets run in the same lane.
**Status:** claimed (rolling parallel lane 5; in progress)
**Parallel lane:** 27 place-value round 2 (simplified single design) in progress 2026-12-20, alongside the other two Numbers round-2 lanes and 30 how-many-more round 1.
**Order:** 27 of 100 — remaining, area order

**Area:** Numbers · **Access:** Paid
**Current shape:** kind `choice`; native `placeValue`; web `src/routes/play/place-value/`; iOS builder `scripts/ios/builders/numbers.mjs`.
**Learning goal:** See tens rods and ones cubes. Tap the number — or count the tens or ones.

## Question

Redesign **Tens and ones** (`place-value`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `place-value` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/place-value/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (done — awaiting user pick):** prototyped three genuinely different mechanics on `prototype/place-value/round-1` (`f203365`, pushed; dev port 5249), all over the same four demo boards mirroring levels 1 / 4 / 7 / 10 and validated against `PLACE_LEVELS`: Board 1 Level 1 · ask number · 1 ten + 3 ones = 13 → 13 [options 23, 13] ("What number is this?"); Board 2 Level 4 · ask tens · 3 tens + 4 ones = 34 → 3 [4, 3, 2] ("How many tens?"); Board 3 Level 7 · ask ones · 4 tens + 7 ones = 47 → 7 [8, 6, 7] ("How many ones?"); Board 4 Level 10 · ask number · 6 tens + 5 ones = 65 → 65 [55, 65, 64, 75] — running prompts `place_prompt_number` / `place_prompt_tens` / `place_prompt_ones`, hints `place_hint_number` / `place_hint_tens` / `place_hint_ones`, `place_name`, back link (`allLevels`) and `correctTap`/`tryAgain` (prototype helpers English by design; no new messages), 900 ms wrong lock (no fail state, misses counted), 1040 ms hold then honey pip, 6 sparks, Reset, state panel (labels `Built`/`Packed`/`Typed`, `0 / 1` → `1 / 1`, choices `… N ✓` / `… N · not right`), Confetti win card + Play again + 3 stars and the 10-fruit shared tray. Every scene clearly shows the pure-CSS base-ten blocks of the round: honey wooden **tens rods** (10 beads/segments each, up to 6 on the boards) and teal **ones cubes** (up to 7 on the boards), countable without revealing the total:
  - **A Carpenter's workbench** — sunny timber workshop (window with sky/sun/clouds, pegboard hammer/saw/ruler, shelf with wood offcuts + paint pots, wooden workbench). Tens rods and ones cubes lie on a honey-wood cutting mat; answer choices are chunky wooden number tokens on the bench. Tap the right token → token hops green, rods/cubes glow honey, 6 sparks, helper green (`13 is 1 ten and 3 ones.` / `3 tens.` / `7 ones.`), hold; wrong token → coral shake + `Try again!` + 900 ms lock.
  - **B Parcel packing station** — cozy packing shed (twine spools, boxes, brown paper, scissors, packing table). Ten-sticks are timber rods bound with a twine band; ones cubes sit in a little wooden crate beside a kraft parcel with a dashed label slot; option tags are cream shipping tags in a tray. **Drag** (fixed rotated tag ghost, dimmed source, honey-hot parcel label slot, calm drop-away, 8 px threshold) **or tap** the right shipping tag onto the parcel: right → tag snaps on green, parcel gets a honey ✓ stamp, blocks glow, 6 sparks, helper, hold; wrong tag → coral shake + `Try again!` + 900 ms lock.
  - **C Number-bot workshop** — toy robot factory with a friendly CSS boxy number-bot (screen face, blinking antenna, arms, chest display with `data-typed`) behind a conveyor/mat holding bolt-segmented rods and hex/gear cubes. A 5 × 2 keypad `0–9` + `⌫` clear + green `Check` (disabled while empty; max 2 digits; `number` asks type 13/65, `tens`/`ones` asks type 3/7). Right Check → display/robot greens, arms raise, antenna blinks, blocks glow, 6 sparks, helper, hold; wrong Check → display/robot coral + `Try again!` + 900 ms lock keeping typed digits (then ⌫/retype), misses counted.
  - Sticker/art note: no new art keys or messages; base-ten rods/cubes are pure CSS; shared realistic `fruit.*` stickers appear in the tray and win art.
  - Verified all three variants end-to-end (**6007 checks** across 11 sections, locales it/ro/de 1161 combined): board rules; shell/banner/tabs/tray/assets; desktop A/B/C full 4-board runs (exact rod/cube counts per board, prompts per ask, synchronous 900 ms lock probes, B drag ghost/hot/calm drop-away + drop-right, C multi-digit/cingle-digit typing, ⌫ clear, Check disabled when empty, wrong-check digits kept, wins + Play again); switcher/URL/history/timers/tab resets; reduced motion full runs; mobile 390×844 touch full 4-board tap runs A/B/C (keypad/tokens/tags ≥44 px, no overflow, keypad+Check typing); zero page/console errors, zero HTTP ≥ 400 responses.

- **Pick / direction (user, 2026-12-20):** the user found round 1 too complicated to play, understand and explain (“maybe we should delete this game. do you think we can make it easier to grasp?”), then chose **“Try one stripped-down design first”** — if the simplified design still feels hard to grasp, the game will be deleted. Round 2 prototypes one simplified, stripped-down **Tens & ones tray** design on `prototype/place-value/round-2` (calm mat, large tens rods + ones cubes, short prompt, plain wooden number tiles; no tabs, workshop, shed, robot, keypad or drag).

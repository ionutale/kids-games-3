# Game: Sort by kind (`sort-kind`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Picnic basket sort)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-sort-kind` on `prototype/sort-kind/round-1`.
**Order:** 59 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `sort`; native `itemRow`; web `src/routes/play/sort-kind/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** Put animals, food, and toys into the right groups.

## Question

Redesign **Sort by kind** (`sort-kind`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `sort-kind` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/sort-kind/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-sort-kind` on branch `prototype/sort-kind/round-1`, dev port 5313. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/sort-kind/round-1` (`ed8f0cd`, pushed; dev port 5313; base `b498a45`). Three mechanics: **A Picnic basket sort** (pick the picture, then tap its basket), **B Market crate drop** (sunny stall, one tap on a crate), **C Sorting station** (garden shed with chutes + lever: aim a chute then pull). Shared 4 demo boards from real seeded `pickRounds` rounds; `KindArt` stickers/SVG fallback. 1613 checks passed, zero errors; 19 shots in `sort-kind-r1-shots/`. Try `http://100.95.171.37:5313/en/play/sort-kind/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Picnic basket sort** from the Round-1 mechanics; fold now.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Picnic basket sort** from Round 1 and folded it.
- **Chosen mechanic:** sunny gingham picnic with hamper, hills, flowers, butterflies and bunny guest; pick a loose picture then tap its kind basket (baskets locked until picked); correct → honey basket + item placed in tray + 6 sparks + bunny hop + `Yes!` + 1040 ms empty-pip hold; wrong → coral wobble + `Try again!` + 900 ms lock.
- **Fold (`feat/fold-sort-kind` @ `aefa53c`, pushed; cherry-picked onto `feat/game-redesign`):** production page rebuilt over real multi-item rounds (`KIND_LEVELS`, `pickRounds`, 2–3 kind buckets, 2–8 items, 3 rounds, 10 levels, `KindArt` stickers/SVG fallback, hints 20 s idle + Help + `kind_picnic_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`kind_picnic_hint`, `kind_picnic_help`; 947 → 949 at fold), existing `kind_*` preserved, four locales verified.
- **Verification:** fold smoke **1623 checks**, zero errors (home/overview, L1 pick lock + wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 3×8 full run + finish copy, hints stage 1/2 + 20 s idle, locales it/ro/de, reduced motion, mobile full touch run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`sort`); later iOS batch port needs Picnic basket sort scene/engine (picnic chrome, loose pictures + kind baskets with pick-up step, holds/locks/reduced motion, `KindArt` imagesets/SVG fallback, fruit win art) and 2 new strings. Prototype `prototype/sort-kind/round-1` (`ed8f0cd`) remains throwaway history.


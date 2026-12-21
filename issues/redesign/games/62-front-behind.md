# Game: Front or behind (`front-behind`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-21); adjacent Logic tickets run in the same lane.
**Status:** closed (folded A Gilded matinee)
**Parallel lane:** round 1 batch 56–70 starting 2026-12-21 (ports 5310–5324); prototype worktree `prototype-front-behind` on `prototype/front-behind/round-1`.
**Order:** 62 of 101 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; image via `BatchSceneArt`; web `src/routes/play/front-behind/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See two things. Tap front or behind.

## Question

Redesign **Front or behind** (`front-behind`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `front-behind` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/front-behind/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 claimed (2026-12-21):** expanded parallel lane; prototype worktree `prototype-front-behind` on branch `prototype/front-behind/round-1`, dev port 5316. Building three mechanics prototypes (A/B/C), reusing shared art and existing messages, no new art keys.
- **Round 1 — mechanics (built — awaiting user pick):** `prototype/front-behind/round-1` (`289ddfc`, pushed; dev port 5316; base `b498a45`). Three mechanics: **A Picture-window theatre** (red-curtain theatre, `BatchSceneArt` in glowing picture window, Front/Behind cards), **B Toy-shelf blocks** (dotted-wallpaper playroom shelf, front near ledge vs behind back shelf blocks), **C Garden peek fence** (picket-fence garden, scene in fence window, Front/Behind wooden tags on twine). 933 checks passed, zero errors; 19 shots in `front-behind-r1-shots/`. Try `http://100.95.171.37:5316/en/play/front-behind/prototype?variant=A|B|C`.
- **Pick (user, 2026-12-21):** chose **A Picture-window theatre** from the Round-1 mechanics, and asked for **massive improvements** → Round 2 interaction + sticker/UI iterations started.
- **Round 2 — theatre interaction + sticker/UI iterations (built — awaiting user pick):** `prototype/front-behind/round-2` (`021aeab`, pushed; dev port 5336; base `0941c0a`). Three massive upgrades of A Picture-window theatre: **A Gilded matinee** (sunlit gold-and-crimson opera house: gilded proscenium + crest, velvet swags, tie-back drapes, twinkling marquee bulbs, sunbeams/dust motes, wooden apron, glowing footlights, usher bunny among velvet seats; huge gilded Front/Behind window cards with hover/press/honey ring/✓/6 sparks/curtain bow), **B Moonlit premiere** (indigo night gala: crescent moon, stars, shooting star, silver-trimmed swags, moonbeams, lanterns, candle footlights, glowing bunny; drag a ticket stub onto the silver picture window or tap it, drag ghost/hover/drop ring/cancel), **C Sunset storybook** (golden-hour pop-up paper theatre: paper arches, low sun, clouds, birds, string lights, floating lanterns; tall curtain-door cards flanking the honey window, hover peeks mini curtains open). 955 checks passed, zero errors; 21 shots in `front-behind-r2-shots/`. Try `http://100.95.171.37:5336/en/play/front-behind/prototype?variant=A|B|C`.
- **Round 2 pick (user, 2026-12-21):** chose **A Gilded matinee** (`prototype/front-behind/round-2` `021aeab`) and folded it.

## Resolution

- **Verdict (user, 2026-12-21):** chose **A Picture-window theatre** in Round 1, asked for **massive improvements**, then chose **A Gilded matinee** from Round 2 and folded it.
- **Chosen mechanic:** sunlit gold-and-crimson opera house — gilded proscenium arch + crest, scalloped velvet swags with fringe/beads, tie-back drapes, 9 twinkling marquee bulbs, sunbeams/dust motes, wooden apron with footlights, velvet seats, usher bunny; round's `BatchSceneArt game="front-behind"` in the gilded picture window; huge gilded Front/Behind cards; right → honey ring/chip/✓ + glow flash + curtain bow + 6 sparks + bunny hop; wrong → coral wobble + `Try again!` + 900 ms lock; 1040 ms empty-pip hold.
- **Fold (`feat/fold-front-behind` @ `5e3abb5`, pushed; cherry-picked onto `feat/game-redesign`):** production page rebuilt over real rules (`FRONT_BEHIND_LEVELS`, `SCENE_ANSWER`, `pickRounds`, 3 rounds, 10 levels, hints 20 s idle + Help + `fb_theatre_help` → `shapes_hint_this`, `playSfx`, `clearLevel`/`saveProgress`, guards, reduced motion, mobile fit, win card `<Confetti />` + realistic apple/watermelon dashed frame + 3 stars). Overview now realistic `LEVEL_FRUITS` per level; home thumb apple. Rules untouched; no new art keys.
- **Copy:** +2 keys/locale (`fb_theatre_hint`, `fb_theatre_help`; 967 → 969 at fold), existing `frontbehind_*` preserved, four locales verified.
- **Verification:** fold smoke **1281 checks**, zero errors (home/overview, L1 wrong-lock probe + hold + win/Play again/progress, locked L2 & invalid 11, L10 full run, hints stage 1/2 + 20 s idle, locales it/ro/de, reduced motion, mobile full touch run); `vitest` 102/260; build OK; prettier clean.
- **iOS impact:** rules/payload unchanged (`choice`); later iOS batch port needs Gilded matinee opera-house scene/engine (`BatchSceneArt` in gilded window, huge Front/Behind cards, curtains/footlights/marquee, holds/locks/reduced motion, fruit imagesets/win) and 2 new strings. Prototypes `prototype/front-behind/round-1` (`289ddfc`) and `round-2` (`021aeab`) remain throwaway history.


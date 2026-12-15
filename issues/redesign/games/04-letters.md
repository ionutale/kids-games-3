# Game: First letters (`letters`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — [Game: More or less (more-less)](03-more-less.md) is closed.
**Status:** claimed (frontier; in progress)
**Order:** 04 of 101 — free set

**Area:** Letters · **Access:** Free
**Current shape:** kind `choice`; native `fruitGroup`; web `src/routes/play/letters/`; iOS builder `scripts/ios/builders/letters.mjs`.
**Learning goal:** What letter does the fruit start with? Tap it.

## Question

Redesign **First letters** (`letters`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `letters` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/letters/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic:** prototyped A Letter baskets (tap a fruit, then tap the basket labelled with its first letter; sort three fruits per round), B Missing-letter stamps (the fruit word shows a blanked first letter; tap the letter stamp that completes the word), C Letter hunt (find the fruit's first letter sticker among seven scattered letter stickers in a picnic scene) on `prototype/letters/round-1` (`6863363`, pushed), using the realistic shared `fruit.*` stickers and all four locale word/initial data. **User picked A — Letter baskets.**
- **Round 2 — interaction + sticker/UI iterations (in progress):** prototyped three Letter-basket iterations on `prototype/letters/round-2` (pushed), all using realistic `fruit.*` stickers, four-locale word/initial data, 3 crates of 3 fruits, calm retry: A Classroom baskets (tap fruit in crate → tap wicker basket; 340 ms flying-fruit hop + landing pop), B Spotlight baskets (one big fruit card at a time with a 3-pip progress strip → tap its basket directly), C Drag & drop market (pointer-drag fruit sticker from market board onto wooden letter crate with drag ghost + hover lift). Verified in English and Italian with no console errors or broken images. **User picked A — Classroom baskets** and asked to iterate again (round 3).
- **Round 3 — interaction + sticker/UI iterations (in progress):** prototyped three Classroom-basket refinements on `prototype/letters/round-3` (pushed), all reusing realistic `fruit.*` stickers, four-locale word/initial data, 3 crates of 3 fruits, calm retry: A Chalkboard helper (classroom chalkboard shows the prompt, builds an A · Apple word recap, and reveals the first letter + glowing correct basket after a wrong basket or the `? Hint` chip), B Lidded wicker baskets (woven baskets with hinged lids that flip open as the fruit hops in on a 380 ms arc, ✓ seals pop on, sparkle burst on crate complete), C Cubby shelf (wooden classroom cubby shelf whose trays slide out and hold sorted fruit, with ★ shelf stamp on completion). Verified in English, Italian and Romanian (including duplicate Romanian initials sharing one basket/cubby: Para & Portocala → P) with no console errors or broken images. User choice pending.

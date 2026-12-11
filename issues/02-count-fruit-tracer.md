# 02: Tracer bullet: count-fruit

**What to build:** A child can open count-fruit from the home, play all three rounds of level 1 from a generated content pack, and find the completed level again after relaunch.

**Blocked by:** 01 — App shell and Lumi design.

**Status:** ready-for-agent

- [ ] A content-pack schema and generator produce count-fruit 10 levels × 3 rounds for IT/RO/EN/DE; every correct answer is validated against its options.
- [ ] Fruit art and the choice engine render each round; correct/wrong feedback, hints and the level-complete sheet work.
- [ ] The level picker shows the open/cleared state, and local progress (cleared level, last played) survives relaunch.
- [ ] Unit and UI tests cover the flow; the app fetches nothing at runtime and adds no third-party dependency.

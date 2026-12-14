# Sticker style pilot

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — can run in parallel with [Game: Feelings faces](games/01-feelings.md)
**Status:** claimed (frontier; in progress)

## Question

Which sticker art style should replace the vector/PDF art across the 819 art keys?

Use the prototype skill (UI branch) and the image generation tool to produce **3 genuinely different sticker style directions** on the same representative slice:

- a fruit/prop (`fruit.apple`);
- the `feelings` bunny face/character;
- a `wash-hands` step or scene;
- a jigsaw scene (for example the `jigsaw.sun` scene);
- a shape/icon (for example a `shape.*` key);
- plus the real `feelings` level-1 web screen rendered in context, so the style is judged on a real game surface.

Present the 3 directions to the user. The user chooses 1. Ask the user whether to iterate on the chosen style (3 more style iterations if yes) before locking it.

Record the chosen style guide in the ticket: palette, outline/border, shading, shadow, character/face treatment, background, do/don't rules, and a reusable prompt template for per-game sticker generation. Link the throwaway prototype branch(es) (`prototype/sticker-style/<round>`, never merged). Do not generate all 819 keys yet or change production art.

This ticket and `Game: Feelings faces` are both on the frontier and can run in parallel; the pilot game's iteration round uses the style chosen here.

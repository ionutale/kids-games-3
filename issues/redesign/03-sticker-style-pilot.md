# Sticker style pilot

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — can run in parallel with [Game: Feelings faces](games/01-feelings.md)
**Status:** closed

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

## Resolution

**Answer (2026-12-14):** Round 1 locked **A — Glossy die-cut**, but the user rejected it as not realistic enough (“images must be more realistic”). Round 2 reworked all three directions around realism (same slice, same 3-option choice) and the user locked **A — Realistic 3D film**. No further style iterations requested.

**Style guide: Realistic 3D film**

- **Form:** one centered subject per sticker with a thick white die-cut border (matching the round-2 slice border), a subtle soft drop shadow, clean cut-out silhouette and generous padding. Rendered like a studio 3D animated-film still — realistic, not cartoon/clay.
- **Color & light:** natural, rich true-to-life colors (real red apple skin, fresh green leaf, clear water and white soap foam, warm sunset hills, glossy blue toy); soft cinematic studio lighting, shallow depth of field, ambient occlusion and natural material highlights. App UI chrome keeps the Lumi palette (cream `#FFF7EC`, card `#FFFDF7`, ink `#4A342E`, coral `#E4574F`, honey `#F5A623`, sky `#5AA9E6`, leaf `#5DA85F`, lilac `#9B7ED9`, blush `#F4A3A3`). No clay/vinyl toy shading, no flat fills, no halftone dots, no paper grain.
- **Characters/faces:** realistic cute white bunny head with soft natural white fur, pink inner ears and rosy cheeks, just the head, kid-friendly; realistic detailed expressive eyes and mouth. Use the same bunny character across all keys and expressions (the `a/happy.png`, `a/sad.png`, `a/angry.png` character; avoid the off-model second bunny that appeared on the round-2 slice sheet). Happy = closed smiling eyes + big open smile; sad = droopy brows + small round eyes + small blue tear + downturned mouth; angry = angled brows + round eyes + frown + puffed cheeks. Expressions must read at 64 px.
- **Scenes/props:** single realistic subject per sticker (real apple with leaf, hands washing with soap bubbles, jigsaw scene as a square tile, star/shape, bunny face); realistic materials and textures; no extra objects, no text, labels, logos or watermarks, no duplicate subjects.
- **Generation background:** flat warm cream `#FFF7EC`; production derivatives are cut out around the white border with alpha (WebP on web, PNG on iOS) per the sticker pipeline.
- **Do:** real fur/material texture, photoreal surfaces, soft cinematic 3D light, expressive readable faces, consistent bunny character, thick white die-cut border, subtle soft shadow, one clear subject.
- **Don't:** cartoon/clay/glossy toy look, flat vector fills, thin ink outlines, gouache/paper grain, halftone dots, off-model characters, ambiguous or scary expressions, busy backgrounds, duplicate subjects, text.
- **Prompt template:** `Sticker of <subject>, kid-friendly, centered. Style: realistic 3D animated-film still — studio 3D render with realistic materials and textures, soft cinematic studio lighting, shallow depth of field, high detail, photorealistic surfaces. Thick white die-cut sticker border around the sticker, subtle soft drop shadow. Flat warm cream background (#FFF7EC), no text, no logos, no watermark, single sticker only.`
- **Bunny face template:** `A realistic cute white bunny face, just the head, soft natural white fur, pink inner ears, rosy cheeks, realistic detailed expressive eyes and mouth, kid-friendly. Expression: <expression>. Style: realistic 3D animated-film still — studio 3D render with realistic materials and textures, soft cinematic studio lighting, shallow depth of field, high detail, photorealistic surfaces. Thick white die-cut sticker border around the sticker, subtle soft drop shadow. Centered, flat warm cream background (#FFF7EC), no text, no logos, no watermark, single sticker only.`
- **Pilot slice:** `static/prototype/sticker-style/a/slice.png` + `a/happy.png`, `a/sad.png`, `a/angry.png`; 12 realistic images generated locally with FLUX.2-klein 4B BF16 (4 steps, guidance 1.0, fixed seeds 10101–10132).
- **Prototype evidence:** throwaway branch `prototype/sticker-style/round-2` at commit `46cd966` (prompts/metadata) and `0ca5e12` (12 realistic images), pushed to origin, no PR, never merged; page/switcher from `prototype/sticker-style/round-1` (`2459e41`, `9b4aaf0`); live page `/en/play/feelings/1?variant=A` with `?variant=A|B|C` (dev only). Rejected round-1 glossy branch: `prototype/sticker-style/round-1` (`9487fae`).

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

**Answer (2026-12-14):** Locked **A — Glossy die-cut**. The user chose it from the 3 directions and declined further style iterations (locked immediately).

**Style guide: Glossy die-cut**

- **Form:** one centered subject per sticker with a thick white die-cut border (~10–14% of the subject width), a subtle soft drop shadow, clean rounded silhouettes and generous padding.
- **Color & light:** saturated candy colors from the Lumi palette (cream `#FFF7EC`, card `#FFFDF7`, ink `#4A342E`, coral `#E4574F`, honey `#F5A623`, sky `#5AA9E6`, leaf `#5DA85F`, lilac `#9B7ED9`, blush `#F4A3A3`); smooth 3D clay/vinyl shading, one bright glossy highlight, soft ambient occlusion. No flat fills, no halftone dots, no paper grain.
- **Characters/faces:** round white bunny head with pink inner ears and rosy cheeks, just the head; simple expressive eyes/mouth. Happy = closed smiling eyes + open smile; sad = droopy brows + small blue tear + downturned mouth; angry = angled brows + frown + puffed cheeks. Expressions must read at 64 px.
- **Scenes/props:** single subject per sticker (fruit, washing hands with soap bubbles, jigsaw scene as a square tile with white border, shape/icon, bunny face); no extra objects; no text, labels, logos or watermarks.
- **Generation background:** flat warm cream `#FFF7EC`; production derivatives are cut out around the white border with alpha (WebP on web, PNG on iOS) per the sticker pipeline.
- **Do:** glossy highlight, thick white border, soft shadow, rounded friendly shapes, high contrast, one clear subject.
- **Don't:** thin ink outlines, gouache/paper texture, halftone dots, scary or ambiguous expressions, busy backgrounds, duplicate subjects, text.
- **Prompt template:** `Sticker of <subject>, kid-friendly, centered. Style: glossy die-cut sticker — thick white die-cut border around the sticker, subtle soft drop shadow, saturated candy colors, smooth 3D clay-like shading with bright glossy highlights, clean rounded shapes, playful toy-like finish. Flat warm cream background (#FFF7EC), no text, no logos, no watermark, single sticker only.`
- **Bunny face template:** `A cute round white bunny face sticker with pink inner ears and rosy cheeks, just the head, kid-friendly. Expression: <expression>. Style: glossy die-cut sticker — thick white die-cut border around the sticker, subtle soft drop shadow, saturated candy colors, smooth 3D clay-like shading with bright glossy highlights, clean rounded shapes, playful toy-like finish. Centered, flat warm cream background (#FFF7EC), no text, no logos, no watermark, single sticker only.`
- **Pilot slice:** `static/prototype/sticker-style/a/slice.png` (apple, washing hands, jigsaw sun tile, blue star, bunny face) + `a/happy.png`, `a/sad.png`, `a/angry.png`; 12 images generated locally with FLUX.2-klein 4B BF16 (4 steps, guidance 1.0, fixed seeds 9101–9132).
- **Prototype evidence:** throwaway branch `prototype/sticker-style/round-1` at commit `9487fae`, pushed to origin, no PR, never merged (page/switcher commits `2459e41`, `9b4aaf0`; images `9487fae`); live page `/en/play/feelings/1?variant=A` with `?variant=A|B|C`; contact sheet at `/private/var/folders/j7/sjlw7b1579j821nvs72mph5h0000gn/T/opencode/sticker-style-contact-sheet.png`.

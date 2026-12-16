# Sticker prompt templates — A: Realistic 3D film

Distilled from the locked style pilot (see [`guide.md`](./guide.md) and
[`reference-sheet.png`](./reference-sheet.png)). Every prompt is one complete
sentence block: subject → kid-friendly/centered → style block. Keep the style
block verbatim so all batches stay on-style.

## Base style block

```text
Style: realistic 3D animated-film still — studio 3D render with realistic materials and
textures, soft cinematic studio lighting, shallow depth of field, high detail,
photorealistic surfaces. Thick white die-cut sticker border around the sticker, subtle
soft drop shadow. Flat warm cream background (#FFF7EC), no text, no logos, no watermark,
single sticker only.
```

## Leaf / prop template

```text
Sticker of <subject>, kid-friendly, centered. Style: realistic 3D animated-film still — studio 3D render with realistic materials and textures, soft cinematic studio lighting, shallow depth of field, high detail, photorealistic surfaces. Thick white die-cut sticker border around the sticker, subtle soft drop shadow. Flat warm cream background (#FFF7EC), no text, no logos, no watermark, single sticker only.
```

Used for `fruit.*`, `kind.*` (`apple`, `ball`, `cat`, `dog`, `fish` shared),
`opposite.sky.*`, `opposite.way.*` and single-game leaf keys.

## Bunny face template

```text
A realistic cute white bunny face, just the head, soft natural white fur, pink inner ears,
rosy cheeks, realistic detailed expressive eyes and mouth, kid-friendly. Expression:
<expression>. Style: realistic 3D animated-film still — studio 3D render with realistic
materials and textures, soft cinematic studio lighting, shallow depth of field, high
detail, photorealistic surfaces. Thick white die-cut sticker border around the sticker,
subtle soft drop shadow. Centered, flat warm cream background (#FFF7EC), no text, no logos,
no watermark, single sticker only.
```

The feelings pilot builds full expressions by editing one blank bunny head
(`faces/feelings/masters/head.png`) with eye/mouth edits so all parts share one
519×667 pixel grid; a new expression should be an edit on that head, not a new
character.

## Shape template (`shape.<color>.<shape>`)

```text
Sticker of a single glossy <color description> <shape description>, a clean plain
solid-color 3D geometric toy shape, smooth uniform glossy plastic surface with soft
highlights and subtle shading, no leaves, no veins, no pattern, no decoration, no face,
kid-friendly, centered. <base style block>
```

Color descriptions (match `ShapeArt.svelte` FILL):

| id     | hex       | prompt phrase                 |
| ------ | --------- | ----------------------------- |
| red    | `#e4574f` | true red (#e4574f)            |
| blue   | `#5aa9e6` | sky blue (#5aa9e6)            |
| yellow | `#f2c230` | bright warm yellow (#f2c230)  |
| green  | `#5da85f` | fresh green (#5da85f)         |
| orange | `#ef8c3b` | warm orange (#ef8c3b)         |
| purple | `#9b7ed9` | soft purple (#9b7ed9)         |

Shape descriptions: `circle`; `square with softly rounded corners`; `triangle
with softly rounded corners`; `five-pointed star with softly rounded edges`;
`heart with softly rounded edges`. Keep the same wording and only swap color so
the silhouette stays consistent across the six colors. No faces.

## Scene / weather tile template (`weather.*`, jigsaw scenes)

```text
A square children's picture tile of <scene>, kid-friendly, centered composition, no
people, no text. Style: realistic 3D animated-film still — studio 3D render with
realistic materials and textures, soft cinematic studio lighting, shallow depth of
field, high detail, photorealistic surfaces. Square full-bleed scene tile with softly
rounded corners, opaque background, no sticker border, no text, no logos, no watermark.
```

Whole-scene keys stay opaque/full-bleed (no alpha cut-out around a subject); jigsaw
scene masters are square, composed for 5×6 readability, and exported as crops per
grid cell, never generated per crop.

## Do / don't checklist (before approving a contact sheet)

- [ ] One centered subject, thick white die-cut border, subtle soft shadow (leaf).
- [ ] No text, numbers, logos or watermarks; no extra/duplicate subjects.
- [ ] Shape color matches the table above and silhouette matches the other colors.
- [ ] Readable at 64 px (check the contact sheet thumbnails).
- [ ] Corners transparent for leaf stickers; opaque rounded tile for scenes.
- [ ] File sizes within budget (web leaf ≈ 15–30 KB, ≲ 200 KB hard cap; scene ≲ 250 KB).
- [ ] Raw master + metadata JSON (`image_id`, seed, model, service, prompt) present.

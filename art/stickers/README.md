# Sticker art source (`art/stickers/`)

Tracked source tree for generated stickers in the locked **A — Realistic 3D film**
style (see [`style/guide.md`](style/guide.md) and
[`../../issues/redesign/03-sticker-style-pilot.md`](../../issues/redesign/03-sticker-style-pilot.md)).
The 819 art keys and the iOS/web key contract stay unchanged; keys without a
sticker entry keep rendering their legacy SVG/PDF art.

```text
art/stickers/
  style/       locked style guide, prompt templates, reference-sheet.png
  sources.json top-level index: art key -> master/web/derived metadata
  shapes/      30 shared shape.* masters + review contact sheet + sources.json
  kind/        5 shared kind.* masters (apple, ball, cat, dog, fish)
  weather/     4 shared weather.* scene tiles (sunny, cloudy, rainy, snowy)
  seasons/     4 shared season.* scene tiles (spring, summer, autumn, winter)
  body/        1 body.figure realistic kid figure sticker
  home/        7 home.* homes + 4 homeanimal.* animals for Animal homes
  senses/      8 senses.* cue stickers for Five senses
  wash/        6 wash.step.* step stickers for Wash your hands
  sharekeep/   6 batch.share-keep.* scene stickers for Share or keep
  jigsaw/      5 square 1024px scene masters + 379 jigsaw.* crop WebPs + scene previews
  fruits/      existing approved fruit.* pilot (sources.json unchanged)
  opposites/   existing approved opposite.sky.*/way.* pilot (sources.json unchanged)
  feelings/    existing approved builder parts + composites/face-*.png & faces.json
  derived/     18 opposite.size.* + 21 shadow.* deterministic derivations
  review/      shared review sheets
```

- **Per-batch manifests stay authoritative:** `fruits/sources.json`,
  `opposites/sources.json` and `feelings/sources.json` are intact; new batches
  (`shapes`, `kind`, `weather`, `derived`, `feelings/faces.json`) follow the same
  shape. `art/stickers/sources.json` aggregates them for tools.
- **Masters:** raw service PNG + metadata JSON beside it (`image_id`, seed,
  model, service, prompt) as provenance. Web derivatives live in
  `static/stickers/<batch>/`; existing public paths `/stickers/feelings/...`,
  `/stickers/fruits/...`, `/stickers/opposites/...` are unchanged.
- **Generated web map:** `src/lib/art/stickers.generated.js` (key -> WebP URL,
  width, height, source, status), built by `scripts/stickers/build-map.mjs`.
- **Web resolver:** `src/lib/art/stickers.js` (`stickerForKey`, `stickerSrc`,
  `artKeyForComponent`, `requireSticker`) + `src/lib/components/StickerImage.svelte`.
  Wrapped components: `FruitArt`, `ShapeArt`, `KindArt` (5 shared keys; other
  `kind.*` fall back to SVG), `WeatherArt`, `SeasonArt`, `BodyArt`, `HomeArt`
  (`home.*`), `HomeAnimalArt` (`homeanimal.*`; shared `kind.cat|dog|fish` for
  cat/dog/fish), `FiveSensesArt` (`senses.*`), `StepArt` (`wash.step.*`), `BatchSceneArt` (`batch.*`,
  e.g. `batch.share-keep.*`), `BunnyFace` (composed `face.*`), `OppositeArt`
  (`opposite.sky.*`/`way.*`) and `JigsawSceneArt` (whole-scene sticker preview
  for the ghost board and `JigsawPiece`, legacy SVG per scene fallback). The
  generated map also resolves all 379 `jigsaw.*` crop keys to their WebPs.
  `/ios-art?legacy=1` disables sticker rendering so the exporter still gets
  legacy SVG for PDF keys.
- **iOS exporter:** `scripts/ios/art-export.mjs` reads the index and writes PNG
  imagesets + a schemaVersion 2 (`mixed`/`png`) manifest for sticker keys while
  keeping the SVG→PDF path per legacy key, the 819 keys, `assetNameForKey`,
  `ArtCatalog.assetName(for:)` and `ArtCatalog.image(for:)`. PNG helpers live in
  `scripts/ios/png.mjs` / `scripts/ios/sticker-art.mjs`. The committed iOS
  catalog was not regenerated here; update Swift `ArtCatalogTests.swift`
  (`schemaVersion == 1`, `assetType == "pdf"`) in the iOS batch port follow-up.
- **Checks/tests:** `src/lib/art/stickers.test.js` (vitest),
  `scripts/ios/art-registry.test.mjs` (819-key parity),
  `scripts/ios/png.test.mjs`, `scripts/ios/sticker-art.test.mjs`.

## Rebuild index + web map

```sh
node scripts/stickers/build-index.mjs
node scripts/stickers/build-map.mjs
# combined checkerboard review sheet of every indexed sticker
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/review_shared.py
```

## Remaining work (not generated here)

- 301 legacy art keys: 13 single-game `kind.*` keys plus the remaining 288
  single-game leaf/scene keys (each game ticket generates/approves its own).
  518 of 819 keys are covered by generated/derived stickers.
- Wiring for composite/non-key web art (`SinkFloatTank`, `RecycleArt`,
  `FirstSoundArt` first/last namespace, `happy` expression variants,
  `HandsWash`, `KidBath`, `ClockArt`, `ScaleArt`, `LumiSun`, plus per-cell
  jigsaw crop usage inside `JigsawPiece` if a later ticket wants it) and
  shadow-match silhouette wiring.
- Shared-batch approval of `shapes`, `kind`, `weather`, `jigsaw`, `shadow.*`
  contact sheets with the user (per-game iteration rounds).

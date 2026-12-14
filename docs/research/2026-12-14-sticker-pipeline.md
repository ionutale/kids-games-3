# Research: Sticker generation pipeline

**Date:** 2026-12-14
**Ticket:** [Sticker generation pipeline](../issues/redesign/02-sticker-pipeline.md)
**Branch:** `research/sticker-pipeline` (throwaway, based on `feat/game-redesign` @ `bbd1734`)
**Scope:** research only. No sticker style chosen, no final assets generated, no production code changed.

> Note on evidence: `ios/Generated/Content/` is gitignored (`ios/.gitignore:3`), so a fresh
> worktree has no content packs or `art-manifest.json`. Counts below were read from the
> gitignored files in the main working tree; code facts come from the tracked tree at
> `bbd1734`.

---

## 0. Executive summary

- **The 819-key contract is already enforced on the iOS side and is cleanly separable
  from the visual source.** Every key resolves through `assetNameForKey(key)` to one
  asset catalog imageset `art_<slug>` (`src/lib/ios-art/registry.js:383-385`,
  `ios/Lumi/Art/ArtCatalog.swift:13-28`), and content only stores key strings.
- **The web does not use keys at all today.** The 158 route files that draw art import
  Svelte art components with semantic props (`<FruitArt fruit="apple">`,
  `<BatchSceneArt game="clean-dirty" scene={...}>`, `<BunnyFace emotion={...}>`), while
  the iOS builders generate keys independently. The cleanest swap is therefore:
  keep `registry.js`/key strings/asset names untouched, make sticker images the source
  behind the existing components on web (via one key→image resolver), and let the iOS
  exporter emit PNG imagesets from the same sticker masters. Legacy SVG/PDF stays as a
  per-key fallback so games can migrate one ticket at a time.
- **Only ~406 master images are needed for all 819 keys** if the pipeline derives the
  deterministic families instead of generating them: 379 jigsaw crops come from 5
  square jigsaw scene illustrations; 21 `shadow.*` silhouettes and 18
  `opposite.size.*` scaled variants derive from their base leaf images. Of the remaining
  401 leaf/scene keys, 54 are shared across 31 games and 347 are single-game keys.
- **The available image tool (`generate_image`) is an async, one-image-per-call
  prompt/edit tool with up to 8 reference images**, and exposes no batching, seed,
  size/aspect-ratio, transparency, or style-ID controls. That fits a per-family,
  HITL-reviewed batch workflow using the chosen style sheet as reference and local
  post-processing/contact sheets, but it cannot be an unattended 819-key renderer.
- **Biggest unknowns/risks:** the sticker style is not chosen yet (it determines alpha
  cut-out rules, borders/shadows, and whether silhouettes work); generated images have
  no guaranteed alpha/resolution/format; rasterizing 819 assets changes repo, iOS
  bundle and web service-worker precache size; and web-only expressions/animations
  (`happy`, `idle-*`, `HandsWash`, `KidBath`, `ClockArt`, `ScaleArt`, `LumiSun`) have
  no art keys.

---

## 1. Current pipeline map

### 1.1 Key contract and counts (evidence)

- `scripts/ios/art-registry.mjs` walks all four generated content packs and collects
  every `SceneItem.art.key` and `SceneSpec.assetKey` (`art-registry.mjs:47-85`).
  `buildArtRegistry()` resolves each key through `describeArtKey()` and fails on an
  unknown key, conflicting descriptors, or missing component file
  (`art-registry.mjs:94-137`).
- The manifest records `schemaVersion: 1`, `assetType: "pdf"`, and counts
  (`ios/Generated/Content/art-manifest.json`): **total 819 = 379 jigsaw + 440
  leaf/scene**, of which 433 are component-rendered and 7 native SVG
  (`scene.map-places`; `sinkfloat.{boat,coin,cork,key,leaf,rock}`).
- These invariants are pinned in tests:
  - `scripts/ios/art-registry.test.mjs:11-20` — 819 total / 379 jigsaw / 440 leaf /
    7 native, four-locale key parity, stable unique asset names, committed PDF check
    for `opposite.way.{up,down,left,side}` (`:72-85`).
  - `ios/LumiTests/ArtCatalogTests.swift:143-189` — every content key resolves to an
    imageset, no unreferenced imagesets, manifest agrees with content, manifest
    `assetType == "pdf"`, every `asset.file` ends in `.pdf`.
  - `ios/LumiTests/SceneCoverageTests.swift:105-116` — every scene/payload art ref
    resolves through `ArtCatalog`.
- Asset naming: `art_` + every non-alphanumeric character replaced by `_`
  (`src/lib/ios-art/registry.js:383-385`); Swift mirrors it exactly
  (`ios/Lumi/Art/ArtCatalog.swift:13-21`). `ArtRef` is `{ key: String }`
  (`ios/Lumi/Content/ArtRef.swift:3-6`).

**Key families and what they really are** (computed from
`art-manifest.json` + `content.en.json`):

| Family | Keys | Notes |
|---|---:|---|
| `jigsaw.<scene>.<rows>x<cols>.<row>-<col>` | 379 | Crops of only **5 square scenes**: `sun`, `tree`, `house`, `boat`, `flower`. Grids in use: 2x2, 2x3, 2x4, 3x3, 3x4, 4x4, 4x5, 4x6, 5x5, 5x6. Scene→grids: sun {2x2,2x4,4x4,4x6,5x6}, tree {2x3,3x3,4x4,4x6}, house {2x4,3x4,4x5,5x5}, boat {2x3,3x4,4x5,5x5,5x6}, flower {2x2,3x3,4x4,5x5,5x6}. |
| `batch.<game>.<scene>` | 106 | Whole-scene images for 18 classify/batch games (5–6 per game), e.g. `batch.clean-dirty.soap`. |
| `scene.first-sound.*`, `scene.last-sound.*`, `scene.map-places` | 16 | Whole-scene keys; `LAST_SOUND_ALIASES = { cup: 'cat' }` maps misspelled `cup` to the cat card (`registry.js:173-176`). 7 last-sound keys currently render the same word art as first-sound keys. |
| `shadow.*` | 21 | Silhouette variants (`silhouette: true`) of 4 faces, 7 fruits, 10 shapes; no extra source art needed. |
| `opposite.size.*` | 18 | 6 fruits × `big`/`mid`/`small`, rendered as `FruitArt` with `scale` 1 / 0.78 / 0.52 (`registry.js:290-296`); derivable from the 6 fruit masters. |
| `fruit.*` | 10 | **Shared** across 15–21 games each. |
| `shape.*` | 30 (29 shared) | Color × shape; 29 appear in >1 game. |
| `face.*` | 6 | **Shared** across 5–6 games (feelings, odd-one, opposites, read-word, same-pair, shadow-match). |
| `kind.*` | 18 (5 shared) | `kind.apple|ball|cat|dog|fish` shared; 13 single-game. |
| `weather.*` | 4 | **Shared** (weather + dress-weather). |
| Remaining leaf/scene (`wash.*`, `brush.*`, `bath.*`, `food.*`, `clothes.*`, `dayjobs.*`, `homeanimal.*`, `home.*`, `opposite.way/sky`, `place.*`, `path.*`, `weight.*`, `recycle.*`, `senses.*`, etc.) | 230 | Single-game leaf/scene keys. |

Key usage shape in the generated iOS content:

- **242 distinct keys** are used as an `image` layout `assetKey` (whole-scene slots);
  **593** are used as item/option/sort/memory/payload art; 16 overlap; union = 819.
- 47 games use the `image` scene layout; 3 of them (`feelings`, `healthy-choice`,
  `recycle-sort`) have an empty scene because the art lives on options/buckets
  (`SceneCoverageTests.swift:126-178`).
- **54 shared keys** (fruit 10, shape 29, face 6, kind 5, weather 4) are referenced by
  **31 games**. The other **765 keys are single-game** (379 jigsaw + 386 leaf/scene).

### 1.2 Web art sources and rendering

- 101 play games live in `src/routes/play/<game>/+page.svelte` (level picker) and
  `src/routes/play/<game>/[level]/+page.svelte` (play). The home page
  `src/routes/+page.svelte` hard-codes per-game cards with art components.
- About 158 `.svelte` route files import art components directly; the most used are
  `FruitArt` (40 route files), `BatchSceneArt` (38), `ShapeArt` (17), `BunnyFace` (12),
  `KindArt` (6), `FirstSoundArt` (6), `WeatherArt` (5), then one/few uses of the rest.
- Svelte art components live in `src/lib/components/*.svelte`: 48 total; 40 are
  registered in `COMPONENT_FILES` (`src/lib/ios-art/registry.js:45-86`, including
  `JigsawSceneArt`). The 8 unregistered ones are web-only/chrome/motion pieces:
  `ClockArt`, `Confetti`, `HandsWash`, `JigsawPiece`, `KidBath`, `LumiSun`,
  `ScaleArt`, `SinkFloatTank`. `HandsWash` and `KidBath` are animated level-picker
  illustrations for `wash-hands`/`bath`; `ClockArt`/`ScaleArt` draw `what-time` and
  `heavy-light`; `LumiSun` is brand chrome.
- Components draw inline SVG with a small set of viewBox aspects:
  - square: most leaf components (40/64/80/96/120/160), `BunnyFace` `4 4 56 56`,
    `BatchSceneArt` 120×120, `JigsawSceneArt` `width×height` (480×480 in the exporter);
  - portrait 2:3: `BodyArt` 120×180;
  - landscape 4:3: native `map-places` 160×120 (and `SinkFloatTank` 120×120 wrapper
    around 40×40 objects).
- Web pages pass semantic ids/props, e.g.
  `src/routes/play/clean-dirty/[level]/+page.svelte:113` `<BatchSceneArt game="clean-dirty" scene={current.scene} />`,
  `src/routes/play/feelings/[level]/+page.svelte:219` `<BunnyFace emotion={option} i={i} />`,
  `src/routes/play/count-fruit/+page.svelte:48` `<FruitArt fruit={entry.fruit} happy={...} i={i} />`.
  **No web page reads `asset.key` or `assetNameForKey`; the web and iOS only share the
  pure game-logic modules** (`src/lib/<game>.ts` imported by both pages and
  `scripts/ios/builders/*.mjs`). The generated content JSON is iOS-only.
- Web components carry behavior beyond static shape:
  - CSS idle motion classes (`idle-bob`, `idle-sway`, `idle-wiggle`, `idle-pulse`,
    `idle-float`, `idle-drift`, `idle-shine`, `--mn-d` stagger) defined in
    `src/app.css:3910-3955`;
  - `happy` expression variants on `FruitArt`, `ShapeArt`, `KindArt`
    (`FruitArt.svelte:4-14`, `ShapeArt.svelte:4-14`, `KindArt.svelte:4-13`), used for
    matched cards, cleared levels and win art (e.g. `src/routes/play/memory/[level]/+page.svelte:201`);
  - composition/animation wrappers: `FirstSoundArt` picks a sub-component by word
    (`FirstSoundArt.svelte:1-21`), `SinkFloatTank` composes a tank plus 40×40 object SVG
    (`SinkFloatTank.svelte`), `RecycleArt` animates an item into bins, `JigsawPiece`
    clips the full scene with a per-piece `<clipPath>` (`JigsawPiece.svelte:64-85`).
    Note `FirstSoundArt` only takes `word`, so it does not know whether the page is
    first-sound (`scene.first-sound.<word>`) or last-sound (`scene.last-sound.<word>`).

### 1.3 Registry and `/ios-art` harness

- `describeArtKey(key)` (`src/lib/ios-art/registry.js:238-375`) parses:
  jigsaw regex → `{kind:'jigsaw', component:'JigsawSceneArt', props:{scene,width:480,height:480}, crop:{rows,cols,row,col}}`;
  `shadow.*` → component + `{silhouette:true}`; `opposite.size.*` → `FruitArt` +
  `scale`; `batch.<game>.<scene>` → `BatchSceneArt`; `scene.first-sound.*`/
  `scene.last-sound.*` → `FirstSoundArt` (with `cup→cat` alias); `scene.map-places`
  and `sinkfloat.*` → native inline SVG; then prefix maps (`SIMPLE_PREFIXES` /
  `SIMPLE_PROP`, `registry.js:109-171`) for the rest.
- `src/routes/ios-art/+page.svelte` is a dev-only harness:
  - statically imports all 40 components and exposes `window.__renderArtKey(key)` and
    `window.__artHarnessReady` (`+page.svelte:45-116`);
  - remounts the subtree per key with `{#key variant?.key}` because some components
    snapshot props (`+page.svelte:129-146`).
- `COMPONENT_FILES` and `componentExists()` keep the registry browser/Node-safe
  (`registry.js:394-400`).

### 1.4 Exporter and iOS assets

`scripts/ios/art-export.mjs` (`pnpm ios:art`) pipeline:

1. `buildArtRegistry()` validates all four content packs and resolves 819 descriptors
   (`art-export.mjs:258-261`).
2. Checks `rsvg-convert` is installed (build-only; `art-export.mjs:263-267`).
3. Starts Vite dev server, launches Playwright Chromium (fallback system Chrome), opens
   `/ios-art` and drives `window.__renderArtKey(key)` (`art-export.mjs:50-60,110-127,285-308`).
4. For each descriptor extracts the root `<svg>` and transforms it in the browser:
   - jigsaw crop = changes the root `viewBox` to the cell rectangle (`:161-168`);
   - silhouette = forces every non-`none` fill/stroke to `#000` (`:170-177`);
   - `scale` = wraps contents in `<g transform="translate(center) scale(s) translate(-center)">`
     (`:179-189`).
5. Converts each SVG to PDF with `rsvg-convert -f pdf` (concurrency 8) into
   `ios/Lumi/Resources/Assets.xcassets/Art/<assetName>.imageset/<assetName>.pdf`
   plus `Contents.json` with `preserves-vector-representation: true`
   (`art-export.mjs:321-340,66-72`).
6. Atomically swaps the staging Art group into place (`replaceDirectory`, `:245-256,368-374`)
   and writes gitignored `ios/Generated/Content/art-manifest.json` with
   `schemaVersion:1, assetType:'pdf', generatedBy, counts, assets[key]={assetName,file}`
   (`:342-370`). The committed catalog has 819 imagesets / 1639 tracked files
   (`Art/Contents.json` + 819 × `{Contents.json,pdf}`), ~1.07 MB of PDF bytes
   (~6.4 MB on disk due to small-file blocks).
7. Regression guard: `assertDistinctRenderedFamilies` fails if
   `opposite.way.{up,down,left,side}` render identical SVG (`art-export.mjs:214-238`).

iOS consumption:

- `ArtCatalog.image(for:)` = `UIImage(named: ArtCatalog.assetName(for: key))`
  (`ios/Lumi/Art/ArtCatalog.swift:26-29`), used in all scene views (e.g.
  `ImageScene.swift:14`, `OptionArtView.swift:18`, `JigsawScene.swift:166`,
  `GameCard.swift`, `MemoryScene.swift:104`, etc. — 21 call sites).
- Layouts use `.resizable().scaledToFit()` with fixed frames for leaf art, and
  `GameCard` falls back to `LumiSun` when no art resolves (`GameCard.swift:180-193`).
- Jigsaw (`ios/Lumi/Art/JigsawScene.swift:55-100,157-177`) documents that every scene is
  rendered square 480×480 and cropped proportionally per cell
  (`cellWidth = 480 / columns`, `cellHeight = 480 / rows`), so non-square grids get
  non-square cells (e.g. 5×6 → 80×96 units). `scaledToFill` in the exact cell frame
  means the fragment must keep that cell aspect.
- `ios/Generated/Content` is bundled as a folder reference by XcodeGen
  (`ios/project.yml`), and the content packs/manifest are generated only by
  `pnpm ios:content` (`package.json:9-14`).

### 1.5 Content builders and reference

- `scripts/ios/builders/{numbers,letters,logic,world,daily}.mjs` generate iOS content
  packs; keys are produced algorithmically there. Examples:
  - feelings: `face.<emotion>` options, scene assetKey null (`daily.mjs:220-230`);
  - wash/brush/bath steps: `${prefix}.step.${step}` (`daily.mjs:185-195`);
  - batch classify games: `batch.<game>.<scene>` assetKey (`daily.mjs:116-122`);
  - jigsaw pieces: `jigsaw.${round.scene}.${round.rows}x${round.cols}.${piece.id}`
    (`logic.mjs:488-526`);
  - world image scenes: `season.<season>`, `weather.<weather>`, `body.figure`,
    `sinkfloat.<object>`, etc. (`world.mjs:220-410`).
- `scripts/ios/game-specs.mjs` records each game's `sceneLayout` and `artComponent`
  (the web component name) as a build-time guard (`game-specs.mjs:56-205`,
  `daily.mjs:94-108`). This is metadata; content still stores only art keys.
- The native design spec calls the web's Svelte components the visual source and
  exports used variants to vector PDFs (`docs/superpowers/specs/2026-12-11-lumi-ios-native-design.md:187-189`),
  and flags visual QA across 101 games as the largest QA surface (`:301`).

---

## 2. Answers to the ticket questions

### 2.1 Cleanest way to swap the visual source to generated sticker images while keeping keys

**Recommendation: keep keys and asset names as the immutable contract; make sticker
masters a new tracked source behind the existing registry, and add a key→image seam
on web without rewriting the 101 games.**

Concretely:

1. **iOS stays keyed end-to-end.** Do not change key strings, `assetNameForKey`,
   `ArtCatalog.assetName(for:)`, `ArtCatalog.image(for:)`, `ArtRef`, content builders,
   or scene views. The exporter changes only how an imageset file is produced
   (PNG from sticker master instead of PDF from SVG). The manifest schema can bump to
   v2 while keeping `assets[key] = { assetName, file }` and `counts`.
2. **Add a tracked sticker source tree**, e.g. `art/stickers/`:
   - `style/` — chosen style guide, reference sheet, prompt template (see §2.4);
   - `sources.json` — per-key source metadata: master file, derivation recipe
     (`silhouette`, `size`, `jigsawCrop`), prompt/reference hashes, style version,
     approval status. Keys without a sticker entry are explicitly `legacy` (SVG/PDF).
   - `masters/` — generated transparent leaf PNGs and whole-scene PNGs, stored by
     family/game (shared masters under `masters/shared/`, per-game under
     `masters/games/<game-id>/`, jigsaw scenes under `masters/jigsaw-scenes/`).
   - `review/` — generated contact sheets per game/batch (optional to commit or attach
     to tickets).
3. **One exporter drives both outputs.** Extend/replace `scripts/ios/art-export.mjs`
   so `pnpm ios:art` (or a new `pnpm art:export`) reads `sources.json`:
   - sticker/derived key → normalize master, apply derivation/crop, write:
     - iOS: `ios/Lumi/Resources/Assets.xcassets/Art/<assetName>.imageset/<assetName>.png`
       + `Contents.json` (universal, no `preserves-vector-representation`);
     - web: `static/stickers/<assetName>.<hash>.webp` (or PNG fallback) plus a
       committed generated map `src/lib/art/stickers.generated.js` from key → URL,
       width, height, style version;
     - manifest: same key set, `assetType: 'png'`, `file` ending `.png`, plus
       optional `source: 'sticker' | 'derived' | 'legacy'` for diagnostics/tests.
   - legacy key → run the existing Playwright SVG → `rsvg-convert` PDF path
     unchanged (for any mix of formats, manifest records per-key filename; tests
     check suffix matches the manifest/actual file rather than hard-coded `.pdf`).
   - Keep the staging-dir + atomic swap behavior (`art-export.mjs:245-256,368-374`).
4. **Web: key-based resolver behind existing components.**
   - Add `src/lib/art/` with:
     - `keyForProps` mapping (one helper per existing component prop shape:
       `FruitArt {fruit}→fruit.${fruit}`, `BunnyFace {emotion}→face.${emotion}`,
       `ShapeArt {shape,color}→shape.${color}.${shape}`,
       `BatchSceneArt {game,scene}→batch.${game}.${scene}`,
       `SeasonArt {season}→season.${season}`, `StepArt {step}→wash.step.${step}`, etc.);
     - `StickerImage.svelte` primitive: `<img>` with explicit width/height,
       `object-fit: contain`, transparent background, alt/decorative handling, and
       animation-class passthrough; uses `stickerSrc(key)` from the generated map.
   - Rewrite the 40 art components as thin wrappers: if `stickers.generated.js`
     contains the key, render `<StickerImage>` (with `idle-*` classes moved to the
     wrapper), else render the existing SVG body. This keeps **all 158 route files
     unchanged** during art migration, lets every game ticket swap its own family
     immediately, and makes `Playwright`/`rsvg-convert` optional for keys already
     converted.
   - Add a parity test: for every key, the web key→URL lookup and the native
     `assetNameForKey` map to the same `<assetName>` basename; and for every
     descriptor+props pair the web helper must produce the same key as the registry
     (guard against drift between `registry.js` and web helpers).
   - New/redesigned screens can use `<StickerImage key="...">` directly so new art
     keys stay explicit.
   - Handle the known structural exceptions explicitly rather than hiding them:
     - `FirstSoundArt` needs a `sound="first"|"last"` prop (or existing pages pass a
       key directly) so `scene.first-sound.*` vs `scene.last-sound.*` resolves; keep
       the `cup` alias decision visible in `sources.json` (see §2.3).
     - `SinkFloatTank`, `RecycleArt`, `JigsawSceneArt`/`JigsawPiece` are composite
       components: keep their wrapper/motion and swap only the inner art image
       (`sinkfloat.<object>` whole-scene sticker, `recycle.item.<item>` item sticker,
       or the jigsaw full-scene master/slices).
     - `happy` facial expressions and non-key web-only illustrations
       (`HandsWash`, `KidBath`, `ClockArt`, `ScaleArt`, `LumiSun`, `Confetti`) are not
       art keys; keep them as SVG or replace per game redesign with a CSS effect/new
       art key. Do not add keys just to bolt stickers onto non-key chrome.

**Why not change pages to keys everywhere now?** It touches ~158 files and duplicates
the builders' key logic in each page before any game redesign lands. Component wrappers
give the same key seam with far less churn; the per-game tickets already rewrite pages
and can migrate to `<StickerImage key>` progressively.

### 2.2 Format, transparency, resolution, sizing, caching; jigsaw regeneration

**Format**

- **Web:** WebP with alpha for leaf/scene derivatives (small, universally supported in
  current browsers, retains alpha); PNG as a fallback if the chosen style needs
  lossless detail or for older tooling. Hashed filenames under `static/stickers/`
  (e.g. `<assetName>.<contentHash8>.webp`) referenced by the generated map.
- **iOS:** PNG with alpha in the asset catalog, single universal image per imageset
  (`Contents.json` without `preserves-vector-representation`). iOS scene views already
  call `.resizable()` + `.scaledToFit()`/`.scaledToFill()`, so a single high-resolution
  raster is enough; `ArtCatalog.image(for:)` is unchanged. (PDF is not needed once the
  source is raster; drop `rsvg-convert` from the sticker path.)
- Masters: PNG RGBA (lossless generated/stored source; never commit both master and
  derivatives for all formats if avoidable — keep masters in `art/stickers/masters`,
  generate iOS PNG and web WebP from them).

**Transparency / backgrounds**

- Leaf/token keys (`fruit.*`, `shape.*`, `face.*`, `kind.*`, `food.*`, `clothes.*`,
  `homeanimal.*`, `coin.*`, `wash.step.*`, etc.): transparent background with clean
  alpha edges; this matches current leaf SVGs which have no background rect and must
  sit on cream/card/level-tile backgrounds on web and `Theme.card` on iOS.
- Whole-scene keys (`batch.*`, `season.*`, `weather.*`, `daynight.*`, `step` image
  layouts, `scene.*`, etc.) currently paint their own full square background (e.g.
  `BatchSceneArt` `<rect rx="18">`, `SeasonArt` background rect, `JigsawSceneArt`
  full-bleed rect). Keep those opaque/full-bleed with rounded-corner safe margins per
  chosen style so existing card layouts and `ImageScene` don't expose holes.
- Silhouette keys (`shadow.*`) must be derivable from the base master's **alpha mask**
  (opaque pixels → black; transparent stays transparent) rather than generated
  separately. Verify with the chosen style that a sticker's white border/shadow does
  not make shadows unexpectedly large; if so, allow a per-key silhouette padding/trim
  override in `sources.json`.

**Resolution and sizing**

- Preserve each key's existing aspect ratio and visual safe area; layouts assume it
  (`scaledToFit`, `JigsawBoardGeometry` exact cell aspect, web CSS boxes). Non-square
  exceptions: `body.figure` 2:3 (120×180), `scene.map-places` 4:3 (160×120); all
  other leaf/scene keys are 1:1.
- Suggested master sizes:
  - leaf/token: **512×512 px** RGBA (covers 3× display for OptionArtView 96 pt =
    288 px, GameCard 92 pt = 276 px, and gives margin for web tiles). Non-square leaf:
    keep ratio on the long edge 512 (e.g. body 512×768).
  - whole-scene: **1024×1024 px** (or 1024 on long edge for 4:3 map) — covers large
    iOS `ImageScene` at 3× and web scene boxes; WebP derivatives can be 512/768.
  - jigsaw scene masters: square **1200×1200 px** minimum (divisible by 60 = lcm of
    grid sizes 2,3,4,5,6, so every cell edge is an integer: e.g. 5×6 → 200×240 px
    cells; 1440×1440 = 240×288 px cells is an optional higher-res master). Keep the
    scene composed for `5×6` readability (focal subjects large enough to survive
    30-piece cuts).
- Export derivatives: iOS leaf 256–512 px optimized PNG (palette/quantized alpha or
  `sharp`/Pillow optimize; budget e.g. ≤ 50–80 KB/leaf avg, ≤ 150 KB/scene); web WebP
  leaf 256 px / scene 768 px (e.g. ≤ 8–12 KB/leaf, ≤ 40 KB/scene). Add a size-budget
  check to the exporter; the current 819 vector PDFs total ~1.07 MB of bytes, so a
  careless 819 × 150 KB raster catalog would be ~120 MB — budget and measure in CI.
- Web rendering wrapper should set explicit `width`/`height` attrs from the generated
  map plus CSS `max-width/height: 100%; object-fit: contain` so layout boxes do not
  shift before decode. Decorative vs meaningful art: current components mostly use
  `aria-hidden="true"`/`role="img"` and labels are supplied by page copy; keep empty
  `alt=""` for decorative and pass `label` through when a component accepted one.

**Caching**

- **Web:** `vite.config.ts:16` registers the custom service worker in production;
  `src/service-worker/index.ts:9-15` precaches `[...immutable, ...assets, ...prerendered]`
  with `cache.addAll(ASSETS)` per build version (`lumi-${version}`) and deletes old
  caches on activate (`:19-30`). Per `$app/manifest` types
  (`node_modules/@sveltejs/kit/types/index.d.ts:4064-4074`), `assets` is every file in
  `static/`. **Putting ~819 sticker images in `static/` means every client downloads
  and caches all of them at service-worker install** — offline-first is preserved for
  all games, but install/first-load cost equals total sticker bytes. Keep web
  derivatives small (target ~5–10 MB total) and add a build-time size check; if that
  exceeds the acceptable install budget, either change the service worker to precache
  only shared + home-thumbnail stickers and let its existing runtime cache-on-fetch
  (`:32-58`) warm others, or accept lazy first-use caching with a clear offline
  caveat. Content-hashed filenames make long-lived HTTP caching safe; the versioned
  SW cache already clears old files on deploy. Keep Vercel redirect config untouched.
- **iOS:** assets compile into `Assets.car` and are bundled; no runtime downloading
  (product constraint in spec `:45`). No caching code changes.

**Jigsaw crop regeneration**

- Do not generate 379 crop images. Generate 5 square scene masters
  (`sun`, `tree`, `house`, `boat`, `flower`) in `art/stickers/masters/jigsaw-scenes/`.
- In the exporter, for each `jigsaw` descriptor from the registry (`scene`, `rows`,
  `cols`, `row`, `col`), crop the master:
  `cellW = W / cols`, `cellH = H / rows`,
  `box = (col * cellW, row * cellH, cellW, cellH)` (integers when `W` is a multiple of
  60), resize/optimize for the target (iOS PNG crop at cell resolution; web WebP crop),
  and emit `art_jigsaw_<scene>_<rows>x<cols>_<row>_<col>`.
- Keep `crop` semantics identical to the current viewBox crop (`art-export.mjs:161-168`)
  and `JigsawScene.swift:55-100`: fragments keep the cell aspect (non-square for
  non-square grids) so `scaledToFill` in the board cell reconstructs the square scene
  exactly. Add a test that assembles all 379 crops for a scene back into a square
  contact sheet (smallest grids 2×2, 5×5, 5×6) and compares against the master within
  tolerance, plus verifies every key's dimensions = `(W/cols, H/rows)` (allowing
  rounding policy at odd sizes; choose multiple-of-60 masters to avoid it).
- **Web jigsaw note (existing mismatch):** web `JigsawSceneArt` receives
  `width = cols * 80, height = rows * 80` (e.g. 6 cols × 5 rows → 480×400) while the
  exporter renders the scene at 480×480 and crops cells (`JigsawPiece.svelte:77-83`,
  `jigsaw/[level]/+page.svelte:357-363`, `registry.js:253-259`). So web currently
  stretches the scene to the board aspect and uses square cells, whereas iOS crops
  from a square. For sticker scenes, keep the full master for web as
  `static/stickers/scenes/jigsaw-<scene>.<hash>.webp` rendered inside
  `JigsawSceneArt`'s SVG via `<image preserveAspectRatio="none">` to match current
  behavior, **or** (better, in the jigsaw game ticket) make web use the same square
  master + row/col cell geometry as iOS (e.g. per-key crop images clipped by
  `JigsawPiece`), so one scene master is authoritative on both platforms. Outside the
  jigsaw ticket no other game is affected.

### 2.3 Shared keys generated once, per-game keys in game tickets

Treat the key graph as three tiers:

1. **Shared base masters (generate once, approve once):** the 54 shared keys:
   - `fruit.*` (10) — used by 21→15 games; needed first by `count-fruit` (and
     `adding`, `more-less`, `match-count`, `letters`, `memory`, …).
   - `face.*` (6) — needed first by `feelings` (pilot, ticket 01).
   - `shape.*` (29 of 30 used across games; all 30 in the family) — `color-shapes`,
     `pattern`, `memory`, `sort-color`, `odd-one`, `same-pair`, `shadow-match`, …
   - `kind.apple|ball|cat|dog|fish` (5) — `sort-kind`, `word-or-picture`; reuse for
     sound-scene subjects where appropriate.
   - `weather.*` (4) — `weather` and `dress-weather`.
   Generate these once into `art/stickers/masters/shared/`, record an approval on the
   shared batch, and every game referencing the same key reuses it automatically (the
   key string is already shared in content). **Do not regenerate a shared key in a
   later game ticket.** If the style changes, bump `styleVersion`, mark all approvals
   stale, and regenerate/re-review the shared batch (consumer list is derivable from
   `collectArtKeys` over the content packs).
   - Recommended sequencing: even though the map says "generated once on first use",
     a single small **shared-batch step** after the style is locked (54 images,
     grouped by namespace, approved once before or alongside the pilot game) is less
     churn than revisiting 31 games; at minimum `feelings` generates `face.*` and
     `count-fruit` generates `fruit.*` on first use and records them in the shared
     manifest. The ticket's "shared keys first" rule is satisfied either way.
2. **Deterministic derived families (never generate individually):**
   - jigsaw: 5 scene masters → 379 crops (generated in the `jigsaw` game ticket, #09);
   - `shadow.*` 21 ← base face/fruit/shape masters (done when those base keys are
     approved; verify silhouette readability in that ticket);
   - `opposite.size.*` 18 ← 6 fruit masters (`apple, banana, grapes, orange, pear,
     strawberry`) with scale 1/0.78/0.52; export into same canvas with transparent
     padding to match current scale-transform behavior.
   - last-sound sound scenes: `scene.last-sound.{ball,cat,dog,fish,moon,sun}` currently
     duplicate first-sound art, and `scene.last-sound.cup` is aliased to `cat`
     (`registry.js:173-176`). Decide per art style whether to reuse first-sound
     masters (cheapest) or generate distinct last-sound compositions; the contract
     only requires the key resolve. Flag `cup` as an existing web/content artifact:
     generating a real cup sticker under `scene.last-sound.cup` while leaving other
     shared sound subjects reused fixes the alias without changing keys, but that is
     a content decision for the letters tickets/style pilot.
3. **Per-game single-game keys (generate/approve in that game's ticket):** 347
   leaf/scene keys, e.g.:
   - `feelings`: 0 extra (all `face.*` shared) unless the redesign adds new keys;
   - `jigsaw`: 5 scene masters → 379 crops;
   - `seasons`: `season.{spring,summer,autumn,winter}` (4);
   - `wash-hands`/`brush-teeth`/`bath`: 6 step keys each;
   - batch games: 5–6 `batch.<game>.<scene>` each (106 total);
   - other image games: e.g. `daynight.*` 6, `landwaterair.*` 9, `senses.*` 8,
     `food.*` 16, `weight.*` 10, `sentence-order.*` 9, etc.
   Each game ticket generates only its own keys plus any shared keys not yet approved,
   shows a per-game contact sheet + in-context web screen, and records
   `sticker keys generated/kept` in the ticket (as the map's per-game loop already
   requires; `issues/redesign/games/*.md`).

Shared character consistency: if a character recurs across keys (e.g. bunny faces,
kind faces, characters inside batch scenes), generate a small character reference
sheet in the style phase and pass it as an extra reference image to `generate_image`
along with the style reference sheet; record `refs` per key in `sources.json`.

### 2.4 Review/approval workflow and where prompts/style refs live

**Repository layout recommendation** (tracked, next to the code so tickets and
prototypes can reference immutable paths):

```
art/stickers/
  style/
    guide.md                 # style chosen in Sticker style pilot: palette tokens, outline/border,
                             # shading, shadow, background rules, do/don't, character notes
    reference-sheet.png      # canonical style reference(s), used as reference image on every call
    characters/<name>.png    # recurring character sheets, optional
    prompt-template.md       # base template + per-family variants (leaf vs scene vs jigsaw)
  sources.json               # key -> { master, derivedFrom?, op?, prompt?, refs?, styleVersion,
                             #          status: 'pending'|'approved'|'rejected'|'legacy', approvedIn? }
  masters/
    shared/<key-file>.png
    games/<game-id>/<key-file>.png
    jigsaw-scenes/{sun,tree,house,boat,flower}.png
  review/
    shared/contact-sheet.png
    <game-id>/contact-sheet.png
    <game-id>/context-<screen>.png   # optional screenshots of real page
```

- **Prompts** live in `art/stickers/sources.json` (short per-key prompt string +
  reference list) and/or per-family markdown under `art/stickers/prompts/` referenced
  from `style/prompt-template.md`. Store the *rendered final prompt* per master
  (or its hash) because `generate_image` has no seed/reproducibility guarantee.
- **Style references** live only in `art/stickers/style/`; the style pilot ticket
  records the chosen guide and links it; copy the guide and reference sheet into the
  repo so it is versioned with the art (the prototype branch is throwaway per the
  map). No style is chosen by this ticket.
- **Approval workflow per game/batch:**
  1. Build key list for the game from content packs/registry (`collectArtKeys`),
     split into shared (already approved → reuse), per-game generate, derived.
  2. Generate into a staging folder (`art/stickers/staging/<batch>/`) with
     `generate_image` per key using prompt template + style reference (+ character
     refs). Normalize each output (alpha cut-out if needed, trim transparent bounds,
     pad to canonical canvas/aspect, resize master) with the local pipeline; reject
     or regenerate failures immediately.
  3. Run the exporter in `--dry-run`/check mode to derive crops/silhouettes/sizes and
     produce a **contact sheet** (`review/<batch>/contact-sheet.png`): checkerboard
     background to expose alpha, key string labels, thumbnails at small (32–48 px) and
     large size, grouped by namespace; separate sheet for jigsaw assembled scenes/grid
     crops. Also capture in-context screenshots of the real web game page (prototype
     or dev server with Playwright) for 1–2 representative levels; the WebP/PNG art
     must be checked at real display sizes (e.g. OptionArtView 96 pt, memory card
     tiles, level-select thumbnails, scene card ~86% of scene box).
  4. Automated checks before human review (fail closed):
     - coverage: every key in the game's slice has approved master/derivation or an
       explicit `legacy` entry (when the game ticket closes, no implicit missing key);
     - geometry: exact expected dimensions/aspect; non-empty alpha for transparent
       leaf; corners transparent; subject bounding box inside safe margins and above a
       minimum fill ratio; opaque background for scene keys as specified;
     - distinctness: `opposite.way.*` hashes distinct (existing guard); derived
       silhouettes non-blank and distinct from base; size variants differ only by
       scale; no accidental duplicate masters between unrelated keys (allow explicit
       shared/alias entries);
     - style heuristics: palette distance to chosen palette tokens (cheap deterministic
       check; not a substitute for human review), file-size budget, total web/iOS
       budget;
     - alpha/format validation for every exported imageset.
  5. **HITL review:** show contact sheet + context screenshots to the user; user
     approves, rejects, or asks for iteration (per-game loop). Record approval in
     `sources.json` (`status: 'approved'`, `approvedIn: <ticket>`, `styleVersion`) and
     summarize in the game ticket (`Sticker keys generated/kept`, rejected keys,
     prototype branch pointers).
  6. Cross-game/shared approval: shared batch gets one contact sheet covering all 54
     keys + consumer list; if a shared key is later changed, re-run sheets for every
     consumer game affected (derive from content) and require re-approval.
  7. For iOS batch port later: run the exporter from approved sources, then per-area
     contact sheets/assembled jigsaw/game-card smoke screenshots; the existing iOS
     `ArtCatalogTests`/`SceneCoverageTests` enforce key resolution.

### 2.5 How available image-generation tooling fits

Available in this environment: `tools.generate_image` (Code Mode MCP tool) and local
image utilities (`magick`/`convert` ImageMagick, `rsvg-convert`, `cwebp`, `ffmpeg`,
`sips`, Python 3 with Pillow 11.0.0; `pngquant`, `oxipng`, `avifenc` are not
installed). No other image generation MCP/tool was found in the catalog.

**`generate_image` characteristics (from its tool schema/description):**

- Creates **one image per call**, or edits/uses references; call is **asynchronous**
  (returns immediately; notification when saved to path) — each call makes one image,
  "for several images, call it once per image".
- Parameters: `prompt` (required), `images` (optional 1–8 local paths or URLs used as
  source-to-edit or style/subject references), `model` (must not be set unless the
  user explicitly asks for a particular model/variant), `path` (output path; extension
  replaced with the real format).
- No batch endpoint, no documented seed, output size/aspect-ratio, transparency/
  background-removal, or style-ID parameters; output format/resolution and whether the
  image has alpha are model-dependent and not exposed in the schema.

**Fit:**

- Good for: one-off leaf stickers and whole scenes from a prompt template with the
  style reference sheet (`images: [style/reference-sheet.png, ...character refs]`);
  iteration on a rejected key via edit/reference (`images: [current master, style
  sheet, ...]`); generating related variants/size/order stories with references.
- Batching limits: ~406 master generations (54 shared + 5 jigsaw scene + 347
  single-game) at one async call each; there is no server-side batch or guaranteed
  determinism. Run in per-game/per-namespace batches (e.g. 5–16 images for a game, 10
  fruit, 6 faces, 30 shapes, 5 jigsaw scenes), not 819 at once; store staging outputs
  and review before promoting to `masters/`.
- Consistency limits: rely on reference images (up to 8) + prompt template + palette
  guide; no seed/style ID means regenerate-by-rerun can drift — keep the approved
  master as the source of truth and record prompt + ref hashes + style version; use
  programmatic derivation for shadows/sizes/crops so those never depend on the model.
- QA limits: text/numerals (`coin.1/5/10`), exact counts/positions (sentence-order
  steps, body-part figure), directional orientation (`opposite.way.*`, `leftright.*`),
  and silhouettes are higher-risk for image models; review those first, or composite
  numerals/marks in post-processing if allowed by the style, or keep a legacy SVG
  fallback for a rejected key.
- Transparency: no documented transparent-background mode. If the chosen style has
  flat/solid backdrops or die-cut sticker borders, post-process with ImageMagick/
  Pillow/sharp to cut out and trim alpha; plan manual touch-up/regeneration when
  cut-out edges are dirty; keep this per-key in `sources.json`.
- Fallbacks:
  1. **Per-key legacy fallback** in mixed-mode exporter/web wrappers: any key not
     generated/approved stays SVG/PDF and still resolves for iOS/web; nothing blocks
     per-game progress.
  2. **Edit/iterate** a master via `generate_image` with current master + style sheet
     + character sheet references; or generate several candidates and contact-sheet
     choose one.
  3. **Programmatic composition** for derived keys (silhouette from alpha, scaled
     fruit inside fixed canvas, jigsaw crops, possibly coin digits/overlay) using
     local Pillow/ImageMagick (already available) or a Node library like `sharp`
     added as a devDependency for cross-machine exporter reproducibility (existing
     exporter already treats Playwright/librsvg as build-only tools, so adding a Node
     image dep is consistent).
  4. **Keep old vector pipeline** as a complete fallback/rollback path; export script
     can run in `legacy` mode for unaffected keys or all keys.
  5. **Cost/time/rate limits** of `generate_image` are unknown from the schema; treat
     each batch as a manual HITL session, stop and report if calls fail, and never
     retry in an unbounded loop.

### 2.6 Concrete code/pipeline changes vs what stays untouched

**Must change / add (when implementing the pipeline, outside this research branch):**

1. New source/data tree `art/stickers/` (`style/guide.md`, `style/reference-sheet.png`,
   `style/prompt-template.md`, `sources.json`, `masters/...`, `review/...`) and
   scripts:
   - `scripts/art/export-stickers.mjs` (or refactor/extend `scripts/ios/art-export.mjs`)
     emitting iOS PNG imagesets + web derivatives + manifest + generated web map;
   - `scripts/art/contact-sheet.mjs` (contact sheets + optional context screenshot);
   - `scripts/art/check.mjs` or extend `art-registry.mjs` checks (coverage, geometry,
     alpha, palettes, size budget, derivation parity);
   - normalizing/cropping/deriving logic for jigsaw (crop by grid), silhouette (alpha
     mask), opposite.size (scale in fixed canvas); use Pillow/ImageMagick or `sharp`.
2. `scripts/ios/art-export.mjs`:
   - select sticker/derived/legacy source per key from `sources.json`;
   - sticker path: no Playwright/`rsvg-convert` needed; write `.png` imageset with
     `Contents.json` `{images:[{filename,idiom:'universal'}], info:{...}, properties:{}}`
     (no vector flag);
   - legacy path stays as-is (PDF);
   - manifest: bump `schemaVersion`/`assetType` (or support mixed `source`/`format`
     per asset), preserve `assets[key]` shape/counts; keep staging/atomic swap;
   - remove/relax the PDF-specific `assertDistinctRenderedFamilies` for raster path
     and replace with hash-distinct check on exported assets.
3. Web:
   - `src/lib/art/` resolver (`keyForProps`, `stickerSrc`) reading committed
     `src/lib/art/stickers.generated.js` (key → hashed web URL, width/height,
     styleVersion/source);
   - `StickerImage.svelte`/`ArtImage.svelte` primitive;
   - wrap the 40 art components used by pages (or at least all components in
     `COMPONENT_FILES`) with sticker-if-available / legacy-SVG-else, moving `idle-*`
     classes to an image wrapper and handling `happy` (CSS bounce/scale effect or
     explicit key decision per game);
   - add `sound`/namespace prop for `FirstSoundArt` (or update first-sound/last-sound
     pages), handle `SinkFloatTank`/`RecycleArt`/jigsaw composite wrappers;
   - add unit tests for key→URL parity with `assetNameForKey` and component-prop→key
     parity with `registry.js`; note existing `art-registry.test.mjs` requires content
     packs, so web parity tests should read tracked `sources.json`/`stickers.generated`
     instead of gitignored content packs;
   - decide service-worker strategy for sticker precache size (precache all if within
     budget; otherwise curated list + runtime cache already present in
     `src/service-worker/index.ts:32-58`).
4. iOS:
   - update doc comments mentioning PDF (`ArtCatalog.swift:3-4`, `ImageScene.swift:4`,
     `SceneCoverageTests.swift:11`, `ArtCatalogTests.swift:26-27`) to raster/PNG;
   - update `ios/LumiTests/ArtCatalogTests.swift:166-170,185-188` from `.pdf`/
     `assetType == "pdf"` to the new format/suffix (or accept manifest-declared
     format), and `scripts/ios/art-registry.test.mjs:72-85` from reading committed
     PDFs to the new committed asset extension + maybe add dimension/alpha/size checks;
   - `ArtCatalog.swift:26-29` (`image(for:)`) and all SwiftUI views stay untouched.
5. Docs/tickets: copy chosen style guide from Sticker style pilot into
   `art/stickers/style/`; add ticket fields/notes for sticker batch approvals
   (`issues/redesign/games/*.md` already asks to record `Sticker keys generated/kept`);
   if pipeline decisions become durable architecture, add an ADR under `ios/docs/adr`
   (referenced by the native spec `:311`).

**Can stay untouched:**

- All **819 key strings**, `assetNameForKey` slug rule, `ArtCatalog.assetName(for:)`
  and `ArtCatalog.image(for:)` API, `ArtRef {key}`;
- four-locale content packs/builders and `scripts/ios/game-specs.mjs` for existing
  art (new mechanics/keys are handled by game tickets + iOS batch port); `manifest.json`
  art keys/counts remain 819/379/440; only manifest schema/format fields change;
- `describeArtKey` mapping semantics in `src/lib/ios-art/registry.js` (except adding
  helper/export for web parity if desired; `/ios-art` harness stays as legacy renderer);
- all `ios/Lumi/Art/*` scene views, `ios/Lumi/Games/*`, `GameCard.swift` layout code
  (they consume `ArtCatalog.image(for:)`);
- web route files (`src/routes/play/**`, `src/routes/+page.svelte`) during art
  migration if component wrappers are used; page logic, locales/voice, progress,
  audio, layout CSS (`scaledToFit`, card sizing), and pure game logic modules;
- `src/lib/jigsaw.ts` level configs/scenes and piece geometry (unless the jigsaw
  ticket changes the web board to square-cell crop geometry as noted);
- `rsvg-convert`/Playwright legacy exporter path for un-migrated keys and rollback;
  `ios/project.yml`, Vercel adapter/route compaction (`scripts/adapter-static-vercel-safe.js`),
  product constraints.

---

## 3. Recommended rollout sequence

1. **Style lock** (ticket 03): choose style; copy `guide.md`, reference sheet,
   prompt template into `art/stickers/style/`.
2. **Pipeline scaffold**: add `sources.json` + exporter/web bridge in mixed mode
   (all 819 keys still resolve from legacy SVG/PDF; tests green). No art changes yet.
3. **Shared batch** (once, HITL): generate/approve the 54 shared keys grouped as
   faces/fruit/shapes/kind/weather, plus 5 jigsaw scene masters
   (or generate each on first use: `feelings` → `face.*`, `count-fruit` → `fruit.*`,
   `color-shapes`/`memory` → `shape.*`, `sort-kind`/`word-or-picture` → `kind.*`,
   `weather`/`dress-weather` → `weather.*`). Derived `shadow.*`/`opposite.size.*` come
   for free once bases exist. Contact sheet(s) + web context check; approve once.
4. **Per-game tickets** (map chain): each game generates only its single-game keys
   (and jigsaw scenes/crops when ticket 09 arrives), shows contact sheet + real page,
   gets approval, records keys/verdict/iOS note. Web wrapper swaps that game's art as
   keys become approved; iOS asset catalog is regenerated with `pnpm ios:art` (PNG
   for stickers, PDF legacy for untouched keys) and remains key-complete.
5. **iOS batch port** (ticket 04): regenerate the complete asset catalog from approved
   sources, update iOS art tests to raster format, run per-area contact sheets and the
   existing 101-game smoke/art resolution tests; verify bundle size and remove
   remaining legacy fallback entries only if desired.

---

## 4. Biggest risks and open unknowns

- **Style is unchosen:** alpha cut-out difficulty, sticker border/shadow, silhouette
  derivation from alpha (border becomes part of the shadow blob?), scene background
  style, and whether generated images need text/numerals composited all depend on the
  style pilot. The pipeline keeps these as per-style rules/pilot checks, not hardcoded.
- **Generation tool controls are thin:** `generate_image` gives one async image per
  call, no seed, size, aspect-ratio, transparency, or style-ID parameters. Output
  resolution/alpha/format and rate/cost limits are unknown until tried; consistency
  depends on references/prompts, so masters + prompts + style version must be
  versioned. Plan per-key regeneration and HITL review; do not promise unattended
  full-set generation.
- **Web has no key layer today:** ~158 route files call components with ids; prop→key
  mapping must be kept in sync with `registry.js` via tests. Edge cases:
  `FirstSoundArt` lacks first/last namespace; `SinkFloatTank`/`RecycleArt`/jigsaw
  composites; `happy` expression state is lost with a single static sticker;
  web-only illustrations (`HandsWash`, `KidBath`, `ClockArt`, `ScaleArt`, `LumiSun`,
  `Confetti`) are outside the 819 keys.
- **Raster size budget:** current 819 PDFs ≈ 1.07 MB of bytes; 819 PNG/WebP masters
  + derivatives + iOS Assets.car can easily reach tens of MB. Both git/repo footprint
  and the web service worker (which precaches all `static` assets on install,
  `src/service-worker/index.ts:9-15`) are affected. Define per-key and total budgets
  early and measure; decide whether masters are tracked in git or only derivatives
  (masters are needed for reprocessing/regeneration, so likely tracked with size
  guard).
- **iOS test/manifest contract is PDF-specific:** `ArtCatalogTests.swift:169,186`
  assert `.pdf`/`assetType == "pdf"`; `art-registry.test.mjs:72-85` hashes committed
  PDFs. These must be updated with the format switch; `art-manifest.json` is
  gitignored, so a fresh worktree/CI needs `pnpm ios:content` before art checks/tests.
- **Jigsaw geometry mismatch:** 379 crop keys derive from 5 scenes on iOS using a
  square 480×480 scene and per-cell aspect; web currently renders the scene at
  `cols×rows` board aspect with square cells (`JigsawPiece.svelte:77-83`,
  `registry.js:253-259`). Align web jigsaw with the square master/crop geometry in
  the jigsaw ticket. Also design scenes readable at 5×6 crops (30 pieces) and exact
  cell aspect; use a multiple-of-60 master size.
- **Aspect/safe-area exceptions:** `body.figure` (2:3), `scene.map-places` (4:3),
  `scene.last-sound.cup` alias, silhouette/size derivations, and any positional web
  overlays must be verified visually; sticker images must preserve safe margins and
  subject scale so existing layouts don't clip or shrink subjects.
- **QA surface across 101 games / ~406 masters** is large (native spec `:301`);
  shared keys (54 keys across 31 games) + derived families substantially reduce it,
  but contact sheets, per-game HITL approval and real-page context checks are
  mandatory to catch style drift and readability at small sizes.

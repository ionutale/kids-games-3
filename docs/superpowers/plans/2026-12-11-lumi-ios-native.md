# Lumi Native iOS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the native SwiftUI Lumi app on the App Store: 101 games, 4 languages, 15 free games, €4.99 unlock, iPhone + iPad, offline, no ads/analytics/accounts.

**Architecture:** Native SwiftUI app in `ios/`, driven by a deterministic content pack generated from the web's pure TypeScript rules and SVG art. Six interaction engines (choice, sequence, sort, memory, jigsaw, spell) cover all 101 games; leaf art is exported as vector PDFs and composed natively. Voice is bundled; progress is one local profile; StoreKit 2 owns the one-time unlock.

**Tech Stack:** SwiftUI, Swift 6, Xcode 27.2, XcodeGen 2.46, StoreKit 2, AVAudioEngine, Swift Testing, XCUITest, Node + tsx, Playwright, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-11-lumi-ios-native-design.md`

## Global Constraints

- Swift 6 language mode, strict concurrency, `@MainActor` UI, no force unwraps outside tests.
- iOS 17.0 minimum; universal iPhone + iPad; portrait; `TARGETED_DEVICE_FAMILY = "1,2"`.
- Bundle `com.aiu-media.lumi`; team `V3YLAFRD23`; app name `Lumi`; scheme `Lumi`.
- No WebView, Capacitor, SceneKit, React Native, Flutter, Godot or browser fallback.
- No third-party dependencies or SDKs.
- No ads, subscriptions, analytics, accounts, iCloud, sync, chat or user content.
- No runtime-fetched art, audio, fonts or content; everything ships in the bundle.
- No runtime speech synthesis; voice clips are bundled.
- All 101 games, 10 levels, per-level rounds matching the web (3 by default; `abc-order` 3–5; `memory` and the three hygiene games 1), exact web parity.
- Four locales: `it`, `ro`, `en`, `de`; English (US) is the App Store primary language.
- Free set: 15 games listed in the spec; all ten levels of each are free.
- Unlock: `com.aiu-media.lumi.full`, €4.99 / $4.99 non-consumable, Family Sharing, Restore.
- Kids Category: Made for Kids 5 and under, rating 4+, Education primary, Games > Family secondary.
- No price, purchase button or external link before the parental gate.
- Progress: one local profile; no iCloud.
- App Store URLs: `https://lumi.aiu-media.com/privacy` and `https://lumi.aiu-media.com/support`.
- Web commands use `pnpm`; iOS commands use `xcodebuild`.
- The web game rules are canonical; never hand-edit generated content.

## Review Focus

1. **Gate/paywall boundary.** A child tapping a locked game must see a lock, then the arithmetic gate, and only after a correct answer the price/purchase UI. Wrong answers must never unlock or leak the price. Tested in Task 18.
2. **Content pack correctness.** Every round's correct answer must exist among its options/order/slots; 101 games × 10 levels × per-game web round counts × 4 locales (2,959 rounds); missing art or voice refs fail validation. Tested in Tasks 5–10.
3. **Locale fallback.** Missing voice clip or content locale must fall back to text/silence, never crash or play another language. Tested in Tasks 10 and 14.
4. **Progress edge cases.** Corrupt/missing progress loads defaults; level 1 is always open; clearing out of order never decreases progress. Tested in Task 16.
5. **StoreKit resilience.** Cancelled, offline, restored and already-owned purchases keep the free set playable and the entitlement consistent; no purchase loop. Tested in Task 17.

---

## File Structure

```
ios/
  project.yml
  ExportOptions.plist
  Lumi/
    App/                 LumiApp, AppModel, AppRoute, RootView, DebugHooks
    Content/             Codable models, catalog, validation
    Engine/              GameSession, HintRules, GateModel, SettingsModel
    Games/               GameScreen, GameShell, Choice, Sequence, Sort, Memory, Jigsaw, Spell
    Art/                 ArtCatalog, SceneView, scene families, ImageScene
    Audio/               AudioEngine, MusicPlayer, SfxPlayer, VoicePlayer, AudioSession
    Services/            ProgressStore, Progress, StoreKitManager, Haptics, IdleTimer
    UI/                  Home, GameCard, AreaRow, AllGames, LevelPicker, Settings, Gate, Paywall
    Design/              Tokens, Theme, LumiSun, CreamBackground, PrimaryButton
    Resources/
      Content/           generated JSON (gitignored)
      Audio/Voice/{it,ro,en,de}/
      Assets.xcassets    leaf art PDFs, app icon
      Localizable.xcstrings
      Info.plist
      PrivacyInfo.xcprivacy
      Lumi.storekit
  LumiTests/             Swift Testing unit tests
  LumiUITests/           XCUITest, StoreKit, screenshots, 101-game smoke
  AppStore/              metadata, screenshots, privacy, support, review notes
  scripts/               content, art, voice, icon, screenshots, archive, validation
  docs/adr/              iOS ADRs
scripts/ios/             web-side content/art/voice generators
docs/superpowers/        spec and plan
```

---

### Task 1: Scaffold the native app

**Files:**
- Create: `ios/project.yml`
- Create: `ios/ExportOptions.plist`
- Create: `ios/.gitignore`
- Create: `ios/Lumi/App/LumiApp.swift`
- Create: `ios/Lumi/App/RootView.swift`
- Create: `ios/Lumi/Resources/Info.plist`
- Create: `ios/LumiTests/SmokeTests.swift`
- Create: `ios/LumiUITests/LaunchTests.swift`

**Interfaces:**
- Consumes: nothing.
- Produces: scheme `Lumi`, bundle `com.aiu-media.lumi`, deployment target 17.0, universal portrait.

- [ ] **Step 1: Write the failing launch test**

`LumiUITests/LaunchTests.swift`:

```swift
import XCTest

final class LaunchTests: XCTestCase {
    func testAppLaunchesAndShowsLumi() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Lumi"].waitForExistence(timeout: 5))
    }
}
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && xcodegen generate && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL because the app target does not exist.

- [ ] **Step 3: Create the XcodeGen project and minimal app**

`project.yml` must set: name `Lumi`, options `bundleIdPrefix: com.aiu-media`, deployment target `17.0`, Swift 6, `Lumi` app target with `Info.plist`, `LumiTests` and `LumiUITests`, scheme `Lumi`, team `V3YLAFRD23`, `TARGETED_DEVICE_FAMILY: "1,2"`, `UISupportedInterfaceOrientations` portrait and upside down, `ITSAppUsesNonExemptEncryption: NO`.

`LumiApp.swift`:

```swift
import SwiftUI

@main
struct LumiApp: App {
    var body: some Scene {
        WindowGroup { RootView() }
    }
}
```

`RootView.swift` shows `Text("Lumi").font(.system(size: 48, weight: .bold, design: .rounded))` for now.

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd ios && xcodegen generate && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): scaffold native Lumi app"
```

---

### Task 2: Design system and Lumi sun

**Files:**
- Create: `ios/Lumi/Design/Tokens.swift`
- Create: `ios/Lumi/Design/Theme.swift`
- Create: `ios/Lumi/Design/LumiSun.swift`
- Create: `ios/Lumi/Design/CreamBackground.swift`
- Create: `ios/Lumi/Design/PrimaryButton.swift`
- Create: `ios/LumiTests/ThemeTests.swift`
- Modify: `ios/Lumi/App/RootView.swift`

**Interfaces:**
- Consumes: app target from Task 1.
- Produces: `Theme.cream/card/ink/inkSoft/coral/honey/sky/leaf/lilac/blush/line`, `LumiSun(size:)`, `CreamBackground`, `PrimaryButton(title:action:)`.

- [ ] **Step 1: Write the failing theme test**

```swift
import Testing
@testable import Lumi

@Test func brandColorsRoundTrip() {
    #expect(Theme.cream == Color(hex: 0xFFF7EC))
    #expect(Theme.honey == Color(hex: 0xF5A623))
    #expect(Theme.ink == Color(hex: 0x4A342E))
}
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL because `Theme` does not exist.

- [ ] **Step 3: Implement the design system**

Use the web palette: cream `#FFF7EC`, card `#FFFDF7`, ink `#4A342E`, inkSoft `#7A5F56`, coral `#E4574F`, honey `#F5A623`, sky `#5AA9E6`, leaf `#5DA85F`, lilac `#9B7ED9`, blush `#F4A3A3`, line `#F0DFC8`. Use `.system(design: .rounded)` everywhere. `LumiSun` is a SwiftUI Shape with eight rays, an amber circle, two eyes and a smile, with a slow ray rotation disabled by Reduce Motion. `CreamBackground` uses the web's three radial gradients on cream.

- [ ] **Step 4: Run the test to verify it passes**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add Lumi design tokens and sun"
```

---

### Task 3: Content schema and loader

**Files:**
- Create: `ios/Lumi/Content/ArtRef.swift`
- Create: `ios/Lumi/Content/SceneSpec.swift`
- Create: `ios/Lumi/Content/RoundPayload.swift`
- Create: `ios/Lumi/Content/RoundContent.swift`
- Create: `ios/Lumi/Content/LevelContent.swift`
- Create: `ios/Lumi/Content/GameContent.swift`
- Create: `ios/Lumi/Content/ContentPack.swift`
- Create: `ios/Lumi/Content/ContentCatalog.swift`
- Create: `ios/Lumi/Content/ContentValidation.swift`
- Create: `ios/LumiTests/Fixtures/mini-content.json`
- Create: `ios/LumiTests/ContentModelsTests.swift`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `enum Area: String, Codable, CaseIterable { case numbers, letters, logic, world, daily }`
  - `enum GameKind: String, Codable { case choice, sequence, sort, memory, jigsaw, spell, mixed }`
  - `struct ContentPack: Codable { let schemaVersion: Int; let locale: String; let games: [GameContent]; let ui: UIStrings }`
  - `struct GameContent: Codable, Identifiable { let id: String; let area: Area; let isFree: Bool; let title: String; let kind: GameKind; let levels: [LevelContent] }`
  - `struct LevelContent: Codable { let level: Int; let rounds: [RoundContent] }`
  - `struct RoundContent: Codable, Identifiable { let id: String; let prompt: String; let voiceKey: String; let hint: HintContent?; let scene: SceneSpec; let payload: RoundPayload }`
  - `enum RoundPayload: Codable { case choice(ChoicePayload), sequence(SequencePayload), sort(SortPayload), memory(MemoryPayload), jigsaw(JigsawPayload), spell(SpellPayload) }`
  - `struct SceneSpec: Codable { let layout: SceneLayout; let assetKey: String?; let items: [SceneItem]; let background: String? }`
  - `struct ArtRef: Codable, Hashable { let key: String }`
  - `struct ContentCatalog { func pack(for locale: String) throws -> ContentPack; func game(id: String, locale: String) throws -> GameContent }`

- [ ] **Step 1: Write the failing decode tests**

`ContentModelsTests.swift` must assert: the fixture decodes; `schemaVersion == 1`; 1 game, 1 level, 1 round; a choice payload's correct option id is present; `ContentValidation.validate(pack)` rejects an empty game list, a round with an answer missing from the options, and a missing locale field.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL because the content types do not exist.

- [ ] **Step 3: Implement the Codable models and validation**

Use explicit `CodingKeys` for the tagged payloads and scene layouts. `RoundPayload` encodes `kind` plus the payload object. `ContentValidation` checks: 101 games, 10 levels per game, web round counts per level (3 by default; `abc-order` 3–5; `memory` and the three hygiene games 1; `ContentExpectations.rounds` opt-in), unique game ids, valid area/kind (mixed games may carry choice or sequence rounds; fill sequences may carry decoy tray items), answer membership, non-empty art refs, non-empty prompt/voice key, 4 locales at the catalog level.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add content schema and validation"
```

---

### Task 4: Web game-spec manifest

**Files:**
- Create: `scripts/ios/game-specs.mjs`
- Create: `scripts/ios/names.mjs`
- Create: `scripts/ios/content.mjs`
- Modify: `package.json` (add `ios:content`)
- Create: `ios/Generated/Content/manifest.json`
- Create: `scripts/ios/game-specs.test.mjs`

**Interfaces:**
- Consumes: `src/routes/play/*`, `messages/*.json`.
- Produces: a manifest with 101 entries `{ id, area, isFree, kind, sceneLayout, artComponent, nameKey, descKey }`; `pnpm ios:content` writes it.

- [ ] **Step 1: Write the failing manifest test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAME_SPECS } from './game-specs.mjs';

test('manifest covers all 101 games and 15 free', () => {
  assert.equal(Object.keys(GAME_SPECS).length, 101);
  assert.equal(Object.values(GAME_SPECS).filter((g) => g.isFree).length, 15);
  for (const [id, spec] of Object.entries(GAME_SPECS)) {
    assert.ok(spec.nameKey.endsWith('_name'), id);
    assert.ok(spec.descKey.endsWith('_desc'), id);
    assert.ok(['choice','sequence','sort','memory','jigsaw','spell'].includes(spec.kind), id);
  }
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd /Users/ionutale/developer-playground/kids-games-3 && node --test scripts/ios/game-specs.test.mjs`
Expected: FAIL because `game-specs.mjs` does not exist.

- [ ] **Step 3: Implement the 101-row spec table**

Use the spec's area table and free set. Map each game to its kind from the spec (`89 choice`, `4 sequence`, `3 sort`, `1 memory`, `1 jigsaw`, `1 spell`, `2 mixed`) and its scene layout/art component from the web page imports. `names.mjs` scans `src/routes/play/<id>/{+page.svelte,[level]/+page.svelte}` for `m.<key>_name()` and derives `descKey` by replacing `_name` with `_desc`; assert every key exists in all four message files.

- [ ] **Step 4: Run the test and generate the manifest**

Run: `node --test scripts/ios/game-specs.test.mjs && pnpm ios:content`
Expected: PASS; `ios/Generated/Content/manifest.json` has 101 games and 15 free.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios package.json ios/Generated/Content/manifest.json
git commit -m "feat(ios): add 101-game content manifest"
```

---

### Task 5: Round builders — Numbers (21 games)

**Files:**
- Create: `scripts/ios/round-utils.mjs`
- Create: `scripts/ios/builders/numbers.mjs`
- Create: `scripts/ios/builders/numbers.test.mjs`
- Modify: `scripts/ios/content.mjs`

**Interfaces:**
- Consumes: web modules under `src/lib/`, seeded `Math.random`.
- Produces: `buildNumbers(locale)` returning `GameContent` payloads for: count-fruit, adding, subtract, more-less, small-big, missing, match-count, next-number, one-less, one-more, skip-count, half-share, compare-numbers, place-value, double-number, even-odd, how-many-more, make-ten, same-number, num-before-after, money-coins.

- [ ] **Step 1: Write the failing numbers test**

For each game id, assert 10 levels and the web's per-level round counts (3 for Numbers); every choice round has 2–5 unique options and a correct option id present; every sequence round's order contains every item; every round's prompt is non-empty. Add a spot check: count-fruit level 1 has counts in 1…3 and three number options.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/ios/builders/numbers.test.mjs`
Expected: FAIL because the builder does not exist.

- [ ] **Step 3: Implement the builders from the web page logic**

Use `getLevel`/`getXLevel`, the module's pick/option functions, and a seeded PRNG. Replicate each page's `startLevel`/`startRound` option construction. Emit `ChoicePayload`, `SequencePayload` and the matching `SceneSpec` (`fruitGroup`, `numberRow`, `numberCard`, `placeValue`, `coin`). Use the Italian/English/German/Romanian message strings for prompts and options where the page uses `m.*`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test scripts/ios/builders/numbers.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios
git commit -m "feat(ios): generate number round content"
```

---

### Task 6: Round builders — Letters (16 games)

**Files:**
- Create: `scripts/ios/builders/letters.mjs`
- Create: `scripts/ios/builders/letters.test.mjs`
- Modify: `scripts/ios/content.mjs`

**Interfaces:**
- Consumes: web modules and locale-specific banks.
- Produces: builders for letters, read-word, abc-order, before-after, rhyme, syllable, blend-sounds, letter-case, spell-word, first-sound, word-length, real-word, word-or-picture, last-sound, opposites, sentence-order.

- [ ] **Step 1: Write the failing letters test**

Assert 10 levels and the web's per-level round counts (3, or 3–5 for `abc-order`); letter/word options are non-empty; spell rounds have `word`, `letters` and `tray` with every letter available; sentence-order is a choice: three picture cards with a first/next/last ask; locale-specific words are not empty in all four locales.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/ios/builders/letters.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement the builders**

Use `SPELL_BANK`, `BLEND_BANK`, `WORD_SOUND` and the other locale banks. Emit `choice`, `spell` and `sequence` payloads with `word`, `letterCard`, `letterRow`, `pictureCard`, `wordPair`, `wordOrPicture`, `opposite`, `sentenceOrder` scenes. The spell tray must contain the word letters plus distractors as the web page does.

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test scripts/ios/builders/letters.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios
git commit -m "feat(ios): generate letter round content"
```

---

### Task 7: Round builders — Logic (21 games)

**Files:**
- Create: `scripts/ios/builders/logic.mjs`
- Create: `scripts/ios/builders/logic.test.mjs`
- Modify: `scripts/ios/content.mjs`

**Interfaces:**
- Consumes: web modules and `BunnyFace`/`ShapeArt` variants.
- Produces: builders for color-shapes, memory, odd-one, pattern, sides, shape-pattern, same-pair, shadow-match, jigsaw, position, complete-set, above-below, left-right, sort-color, sort-kind, follow-path, in-on-under, front-behind, near-far, inside-outside, up-down.

- [ ] **Step 1: Write the failing logic test**

Assert every game has 10 × 3; memory cards form complete pairs; sort mappings cover every item; jigsaw pieces map to unique slots; sequence/choice answers are present; art keys are non-empty.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/ios/builders/logic.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement the builders**

Emit `choice`, `memory`, `jigsaw`, `sort` and `sequence` payloads. Scene layouts: `shapeGroup`, `pattern`, `memoryGrid`, `jigsaw`, `itemRow`, `itemColumn`, `image` (SetFaceArt, SamePairArt, ShadowArt, LeftRightArt, KindArt, PathArt, etc.).

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test scripts/ios/builders/logic.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios
git commit -m "feat(ios): generate logic round content"
```

---

### Task 8: Round builders — World (28 games)

**Files:**
- Create: `scripts/ios/builders/world.mjs`
- Create: `scripts/ios/builders/world.test.mjs`
- Modify: `scripts/ios/content.mjs`

**Interfaces:**
- Consumes: web modules and scene art components.
- Produces: builders for seasons, weather, what-time, days-week, months, body-parts, animal-homes, day-night, land-water-air, plant-animal, sink-float, five-senses, day-night-animal, living-nonliving, magnet-or-not, solid-liquid, heavy-light, object-size, hard-soft, rough-smooth, wet-dry, hot-cold, full-empty, loud-quiet, new-old, push-pull, open-closed, map-places.

- [ ] **Step 1: Write the failing world test**

Assert 10 × 3; days/months fill rounds have unique slots; clock rounds have valid hour/minute; scale rounds name the heavier/lighter item; every scene art key is non-empty; every answer is present.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/ios/builders/world.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement the builders**

Emit `choice` and `sequence` payloads with `clock`, `scale`, `image` and text scenes. Use the web's `BatchSceneArt` props for the image scenes and the specific art components for seasons, weather, jobs, homes, etc.

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test scripts/ios/builders/world.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios
git commit -m "feat(ios): generate world round content"
```

---

### Task 9: Round builders — Daily life (15 games)

**Files:**
- Create: `scripts/ios/builders/daily.mjs`
- Create: `scripts/ios/builders/daily.test.mjs`
- Modify: `scripts/ios/content.mjs`

**Interfaces:**
- Consumes: web modules and scene art components.
- Produces: builders for wash-hands, brush-teeth, bath, feelings, healthy-choice, dress-weather, day-jobs, recycle-sort, hungry-thirsty, safe-choice, stop-go, share-keep, ask-grab, morning-evening, clean-dirty.

- [ ] **Step 1: Write the failing daily test**

Assert 10 levels with the web's per-level rounds (3; the three hygiene games 1); hygiene sequences contain every step once; sort mappings cover every item; feelings rounds have a valid emotion; every answer is present; art keys are non-empty.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/ios/builders/daily.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement the builders**

Emit `choice`, `sequence` and `sort` payloads with `image` scenes (`StepArt`, `BathArt`, `BrushArt`, `BunnyFace`, `FoodArt`, `ClothesArt` + `WeatherArt`, `DayJobsArt`, `RecycleArt`, `HungryThirstyArt`, `SafeChoiceArt`, `BatchSceneArt`) and the hygiene/sequence layouts.

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test scripts/ios/builders/daily.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios
git commit -m "feat(ios): generate daily-life round content"
```

---

### Task 10: Full content pack and Swift validation

**Files:**
- Modify: `scripts/ios/content.mjs`
- Create: `ios/LumiTests/ContentCatalogTests.swift`
- Create: `ios/LumiTests/ContentParityTests.swift`
- Create: `ios/Generated/Content/content.{it,ro,en,de}.json`
- Create: `ios/Generated/Content/voice.json`

**Interfaces:**
- Consumes: Tasks 4–9.
- Produces: four complete content packs and a voice key manifest; `ContentCatalog.pack(for:)` loads them.

- [ ] **Step 1: Write the failing catalog tests**

Assert: each locale pack has 101 games; every game has 10 levels with the web's per-game round counts (2,959 total; `abc-order` 3–5; `memory` and the three hygiene games 1); 15 free games; every round's answer is valid; every prompt/voice key is non-empty; all four packs have identical game ids and areas; the free set matches the spec list.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL because the packs are missing.

- [ ] **Step 3: Generate the packs and wire the catalog**

Run `pnpm ios:content`; write `content.<locale>.json` with the manifest, UI strings, games and rounds; write `voice.json` with `{ key, locale, text }` for titles, descriptions and feedback. `ContentCatalog` loads from `Resources/Content` and fails with a descriptive error on validation failure.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios ios/LumiTests ios/Generated/Content
git commit -m "feat(ios): generate and validate the full content pack"
```

---

### Task 11: Art exporter and leaf asset catalog

**Files:**
- Create: `scripts/ios/art-registry.mjs`
- Create: `scripts/ios/art-export.mjs`
- Create: `ios/scripts/export-art.mjs`
- Create: `ios/Lumi/Resources/Assets.xcassets/...` (generated imagesets)
- Create: `ios/LumiTests/ArtCatalogTests.swift`
- Create: `ios/Generated/Content/art-manifest.json`

**Interfaces:**
- Consumes: content packs from Task 10.
- Produces: `ArtCatalog.image(for key: String) -> Image?`; a PDF imageset for every referenced art key; a manifest with `key → file`.

- [ ] **Step 1: Write the failing art test**

Assert every `ArtRef` and `SceneSpec.assetKey` in all four packs resolves to an imageset; no unreferenced imagesets; no duplicate keys; the icon exists at 1024.

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL because `ArtCatalog` does not exist.

- [ ] **Step 3: Implement the exporter**

Run the web app, render each referenced Svelte component variant in Playwright, extract the SVG, convert to PDF, and write an `.imageset` with `preserves-vector-representation: true`. The registry lists component props for leaf and scene art. The exporter fails on any missing key.

- [ ] **Step 4: Run the test to verify it passes**

Run `node scripts/ios/art-export.mjs && cd ios && xcodebuild test ...`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios ios/scripts ios/Lumi/Resources/Assets.xcassets ios/LumiTests ios/Generated/Content/art-manifest.json
git commit -m "feat(ios): export web art as vector assets"
```

---

### Task 12: Native scenes — Numbers and Letters

**Files:**
- Create: `ios/Lumi/Art/SceneView.swift`
- Create: `ios/Lumi/Art/ArtCatalog.swift`
- Create: `ios/Lumi/Art/FruitScene.swift`
- Create: `ios/Lumi/Art/ShapeScene.swift`
- Create: `ios/Lumi/Art/NumberScene.swift`
- Create: `ios/Lumi/Art/WordScene.swift`
- Create: `ios/Lumi/Art/ImageScene.swift`
- Create: `ios/Lumi/Art/ItemRowScene.swift`
- Create: `ios/LumiTests/SceneViewTests.swift`

**Interfaces:**
- Consumes: `SceneSpec`, `ArtRef`, `ArtCatalog`.
- Produces: `SceneView(spec:)` handling `fruitGroup`, `numberRow`, `numberCard`, `placeValue`, `coin`, `word`, `wordParts`, `letterCard`, `wordPair`, `wordOrPicture`, `letterRow`, `itemRow`, `image`; `OptionArtView`.

- [ ] **Step 1: Write the failing scene tests**

Assert a fruit scene builds N items; a number card renders its digits; a word scene renders the word; an empty `itemRow` scene renders (sentence-order card options); an empty `shapeGroup` scene renders (color-shapes options); an image scene resolves its asset; unknown layout fails validation (not a crash).

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the scene views**

Use SwiftUI layouts and `Image` assets. Fruit groups use a row/cluster/scatter layout from the round. Number cards use rounded type. Word scenes use `.rounded` bold type. Image scenes fit the asset with `scaledToFit`. Add Reduce Motion-aware gentle float.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add number and letter scene rendering"
```

---

### Task 13: Native scenes — Logic, World, Daily life

**Files:**
- Create: `ios/Lumi/Art/PatternScene.swift`
- Create: `ios/Lumi/Art/MemoryScene.swift`
- Create: `ios/Lumi/Art/JigsawScene.swift`
- Create: `ios/Lumi/Art/ItemColumnScene.swift`
- Create: `ios/Lumi/Art/PathScene.swift`
- Create: `ios/Lumi/Art/ClockScene.swift`
- Create: `ios/Lumi/Art/ScaleScene.swift`
- Modify: `ios/Lumi/Art/SceneView.swift`
- Create: `ios/LumiTests/SceneCoverageTests.swift`

**Interfaces:**
- Consumes: Tasks 11–12.
- Produces: every scene layout used by the 101 games; `SceneCoverageTests` asserts no unknown layout remains.

- [ ] **Step 1: Write the failing coverage test**

Iterate all four packs; build a set of `SceneLayout` values; assert it equals the supported set; assert every `image` asset key resolves.

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the remaining scenes**

Add shape groups, patterns, memory grids, jigsaw boards, fruit rows/columns, path grids, clock faces and the scale. Compose leaf assets; use native drawing only where interaction requires it (jigsaw tabs, clock hands, scale beam).

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add logic, world and daily scene rendering"
```

---

### Task 14: Voice manifest, generation and player

**Files:**
- Create: `scripts/ios/voice-manifest.mjs`
- Create: `scripts/ios/voice.mjs`
- Create: `ios/Lumi/Audio/VoiceManifest.swift`
- Create: `ios/Lumi/Audio/VoicePlayer.swift`
- Create: `ios/LumiTests/VoiceTests.swift`
- Create: `ios/Lumi/Resources/Audio/Voice/{it,ro,en,de}/...` (generated)

**Interfaces:**
- Consumes: content packs and the local studio at `127.0.0.1:7910`.
- Produces: `VoiceManifest.keys(for locale:)`, `VoicePlayer.play(key:locale:)`, `stop()`, mute support; four clips per key.

- [ ] **Step 1: Write the failing voice tests**

Assert every title/description/feedback key in `voice.json` has four locale files; `VoicePlayer` selects the requested locale; a missing clip is silence and does not throw; mute stops playback.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the manifest, generator and player**

`voice-manifest.mjs` writes `voice.json` with `{ key, locale, text, file }`. `voice.mjs` calls Qwen for IT/EN/DE and MOSS for RO, writes m4a files, and skips unchanged text. `VoicePlayer` uses `AVAudioPlayer`, one clip at a time, and coordinates with the mute state.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/ios ios/Lumi/Audio ios/Lumi/Resources/Audio ios/LumiTests
git commit -m "feat(ios): add bundled four-language voice"
```

---

### Task 15: Audio engine

**Files:**
- Create: `ios/Lumi/Audio/AudioSession.swift`
- Create: `ios/Lumi/Audio/AudioEngine.swift`
- Create: `ios/Lumi/Audio/MusicPlayer.swift`
- Create: `ios/Lumi/Audio/SfxPlayer.swift`
- Create: `ios/LumiTests/AudioTests.swift`

**Interfaces:**
- Consumes: nothing.
- Produces: `AudioEngine.start()`, `setMuted(_:)`, `switchTrack(.home/.game)`, `playSfx(.correct/.wrong/.win/.place/.tap)`.

- [ ] **Step 1: Write the failing audio tests**

Assert mute silences the engine; switching tracks does not double-start; SFX names map to valid nodes; background/foreground does not leave the engine running.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the engine**

Use `AVAudioEngine` with sine/triangle oscillators and envelopes, the C-major pentatonic from `src/lib/sound.ts`, soft gains (music 0.07, SFX 0.18), `.ambient` session with mix-with-others, and a mute master gain. Respect the silent switch. Stop on background; resume on foreground only if not muted.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add native audio engine"
```

---

### Task 16: Progress store and game session

**Files:**
- Create: `ios/Lumi/Services/Progress.swift`
- Create: `ios/Lumi/Services/ProgressStore.swift`
- Create: `ios/Lumi/Engine/HintRules.swift`
- Create: `ios/Lumi/Engine/GameSession.swift`
- Create: `ios/LumiTests/ProgressStoreTests.swift`
- Create: `ios/LumiTests/GameSessionTests.swift`

**Interfaces:**
- Consumes: `ContentPack`.
- Produces:
  - `struct Progress: Codable { var cleared: [String: Int]; var lastPlayed: [String: Date]; var muted: Bool; var languageOverride: String? }`
  - `ProgressStore.load()`, `save(_:)`, `clear(gameID:level:)`, `recordPlayed(_:)`.
  - `GameSession(game:level:progress:)` with `answer(_:)`, `next()`, `replay()`, `phase`, `pips`, `hintStage`, `onLevelComplete`.

- [ ] **Step 1: Write the failing progress/session tests**

Progress: round-trip; corrupt JSON loads defaults; clear uses max; level open formula; last played trims to three. Session: all rounds in the level clear it (3, or 3–5 for `abc-order`); wrong answers do not advance; two misses trigger hint 1; four misses or two helps trigger hint 2; replay resets pips; next level requests the correct level.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement progress and session**

Atomic JSON write in Application Support; `FileManager` create directory; fallback defaults on decode failure. Session is `@MainActor @Observable`; it owns the current round, phase (`.playing`, `.correct`, `.wrong`, `.levelComplete`), pips, misses, manual hints and idle hint. `HintRules.stage(misses:manualHints:idle:)` mirrors the web (`>=4 || >=2` → 2; `>=2 || >=1 || idle` → 1; else 0).

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add local progress and game session"
```

---

### Task 17: StoreKit and entitlement

**Files:**
- Create: `ios/Lumi/Services/Entitlement.swift`
- Create: `ios/Lumi/Services/StoreKitManager.swift`
- Create: `ios/Lumi/Resources/Lumi.storekit`
- Create: `ios/LumiTests/StoreKitTests.swift`
- Create: `ios/LumiUITests/StoreKitFlowTests.swift`

**Interfaces:**
- Consumes: StoreKit configuration.
- Produces: `StoreKitManager.product`, `displayPrice`, `state` (`.loading`, `.free`, `.full`, `.failed`), `purchase()`, `restore()`.

- [ ] **Step 1: Write the failing StoreKit tests**

Assert the product id is `com.aiu-media.lumi.full`; a free state plays free games; a full state unlocks all; a cancelled purchase stays free; `restore()` finds a current entitlement; offline load does not crash and the free set remains playable.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement StoreKitManager**

Use StoreKit 2: load `Product.products(for:)`, `product.purchase()`, `Transaction.currentEntitlements`, `AppStore.sync()`, and a transaction listener. The paywall reads `product.displayPrice`; no hardcoded price. Add the `.storekit` config with the non-consumable at €4.99.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add one-time unlock with StoreKit 2"
```

---

### Task 18: Parental gate and paywall

**Files:**
- Create: `ios/Lumi/Engine/GateModel.swift`
- Create: `ios/Lumi/UI/ParentalGateView.swift`
- Create: `ios/Lumi/UI/PaywallView.swift`
- Create: `ios/LumiTests/GateTests.swift`
- Create: `ios/LumiUITests/GatePaywallTests.swift`

**Interfaces:**
- Consumes: `StoreKitManager`.
- Produces: `GateModel.problem` (two operands 5…9 each, 3 unique choices, one correct), `submit(_:) -> Bool`; `ParentalGateView(onPass:)`; `PaywallView(gatePassed:)`.

- [ ] **Step 1: Write the failing gate/paywall tests**

Gate: problems are solvable and the correct answer is in the choices; wrong answer returns false and resets; correct returns true. UI: tapping a locked game shows the gate, no price or purchase button; wrong answer keeps the gate; correct answer shows the paywall with `displayPrice`; restore is available; privacy/support links are behind the gate.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the gate and paywall**

Full-screen gate with a title "Per i grandi", the arithmetic expression, three large number buttons and a cancel. Direct flow: locked card → gate → paywall. Paywall shows catalog art, features, price from StoreKit, Buy, Restore, privacy/support. No external link or price before the gate. Add a session flag so the gate doesn't repeat while the paywall is open, but resets when it closes.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add parental gate and paywall"
```

---

### Task 19: Home, level picker and navigation

**Files:**
- Create: `ios/Lumi/App/AppRoute.swift`
- Create: `ios/Lumi/App/AppModel.swift`
- Create: `ios/Lumi/App/RootView.swift`
- Create: `ios/Lumi/UI/HomeView.swift`
- Create: `ios/Lumi/UI/AreaRow.swift`
- Create: `ios/Lumi/UI/GameCard.swift`
- Create: `ios/Lumi/UI/AllGamesView.swift`
- Create: `ios/Lumi/UI/LevelPickerView.swift`
- Create: `ios/LumiTests/AppModelTests.swift`
- Create: `ios/LumiUITests/HomeTests.swift`

**Interfaces:**
- Consumes: `ContentCatalog`, `ProgressStore`, `StoreKitManager`.
- Produces: `AppModel` with `catalog`, `progress`, `entitlement`, `route`, `continueGames`; `RootView` with a typed `NavigationStack`; `HomeView` with Continue, five area rows, all games and grown-ups.

- [ ] **Step 1: Write the failing home tests**

Assert the five area rows exist; Continue shows up to three recently played; free games are unlocked; locked games show a lock; level 1 is open; a cleared level shows a check; iPad shows the same content in a wider grid.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement home and navigation**

`AppModel` is `@MainActor @Observable`; it loads the locale pack, progress, entitlement and StoreKit product. Home rows use `ScrollView(.horizontal)` on iPhone and a grid on iPad. Game cards show art, title, `cleared/10` and lock. Level picker uses a 2-column (iPhone) / 4-column (iPad) grid. Tapping a locked card starts the gate/paywall flow.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add home, areas and level picker"
```

---

### Task 20: Game shell and choice engine

**Files:**
- Create: `ios/Lumi/Games/GameScreen.swift`
- Create: `ios/Lumi/Games/GameShell.swift`
- Create: `ios/Lumi/Games/ChoiceGameView.swift`
- Create: `ios/Lumi/Games/FeedbackOverlay.swift`
- Create: `ios/Lumi/Games/ProgressPips.swift`
- Create: `ios/Lumi/Games/ConfettiView.swift`
- Create: `ios/LumiTests/ChoiceGameTests.swift`
- Create: `ios/LumiUITests/GameFlowTests.swift`

**Interfaces:**
- Consumes: `GameSession`, `SceneView`, `VoicePlayer`, `AudioEngine`.
- Produces: the shared shell and a `ChoiceGameView` for the 89 `choice` games plus the next rounds of the mixed games (`days-week`/`months`); the screen dispatches by round payload.

- [ ] **Step 1: Write the failing choice/game-flow tests**

Assert tapping the correct option advances after feedback; a wrong option shakes, plays the wrong sound and does not advance; the hint appears after two misses; the final round in the level shows the completion sheet; replay resets; next level requests `level+1`; the prompt speaker replays the voice.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the shell and choice view**

Top bar (back, title, pips, help, mute), prompt with speaker, `SceneView`, options (row/grid/column), feedback overlay, confetti, completion sheet. Use 64 pt targets. `ChoiceGameView` renders `ChoiceOption` as art or text and calls `session.answer(option.id)`. Play voice on round start and feedback after answers.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add game shell and choice engine"
```

---

### Task 21: Sequence engine

**Files:**
- Create: `ios/Lumi/Games/SequenceGameView.swift`
- Create: `ios/Lumi/Engine/SequenceSession.swift`
- Create: `ios/LumiTests/SequenceTests.swift`
- Create: `ios/LumiUITests/SequenceFlowTests.swift`

**Interfaces:**
- Consumes: `GameSession`, `SceneView`.
- Produces: order mode (tap items in order) and fill mode (drag/tap into slots) for wash-hands, brush-teeth, bath, small-big, and the fill levels of days-week/months.

- [ ] **Step 1: Write the failing sequence tests**

Assert order mode accepts only the next correct item; wrong taps shake; fill mode places items into the correct slot; days/months fill rounds complete; small-big orders piles from least to most; completion after all rounds in the level.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the sequence engine**

Render items with `SceneView`/`OptionArtView`; support tap-to-place and drag with a 8 pt threshold; show placed ranks/slots; play `place` SFX; hint highlights the next item. No time pressure.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add sequence engine"
```

---

### Task 22: Sort, memory, jigsaw and spell engines

**Files:**
- Create: `ios/Lumi/Games/SortGameView.swift`
- Create: `ios/Lumi/Games/MemoryGameView.swift`
- Create: `ios/Lumi/Games/JigsawGameView.swift`
- Create: `ios/Lumi/Games/SpellGameView.swift`
- Create: `ios/Lumi/Engine/SortSession.swift`
- Create: `ios/Lumi/Engine/MemorySession.swift`
- Create: `ios/Lumi/Engine/JigsawSession.swift`
- Create: `ios/Lumi/Engine/SpellSession.swift`
- Create: `ios/LumiTests/SpecialGamesTests.swift`
- Create: `ios/LumiUITests/SpecialGamesFlowTests.swift`

**Interfaces:**
- Consumes: `GameSession`, `SceneView`.
- Produces: the remaining four engines and their tests.

- [ ] **Step 1: Write the failing special-game tests**

Sort: items go to the correct bucket; wrong bucket shakes; all items placed completes the round. Memory: two cards flip, match stays up, mismatch flips back after 900 ms; all pairs complete. Jigsaw: piece snaps only into its slot; all pieces complete. Spell: letters fill left to right; wrong letter shakes; word complete advances.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement the four engines**

Use drag/tap interactions with 64 pt targets; memory flip timers; jigsaw piece snapping; spell tappable tray. All share the shell's hints, sounds, pips and completion.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add sort, memory, jigsaw and spell engines"
```

---

### Task 23: Grown-ups settings and language switch

**Files:**
- Create: `ios/Lumi/Engine/SettingsModel.swift`
- Create: `ios/Lumi/UI/SettingsView.swift`
- Create: `ios/LumiTests/SettingsTests.swift`
- Create: `ios/LumiUITests/SettingsTests.swift`

**Interfaces:**
- Consumes: `AppModel`, `ProgressStore`, `StoreKitManager`.
- Produces: language override (system/IT/RO/EN/DE), sound toggle, progress reset, restore, privacy/support links, version.

- [ ] **Step 1: Write the failing settings tests**

Assert the settings screen opens only after the gate; language change reloads the content pack and voice locale; mute persists; reset clears all cleared levels after confirmation; restore calls StoreKit; privacy/support links open only after the gate.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'`
Expected: FAIL.

- [ ] **Step 3: Implement settings**

Use `Form`-style rows with large type. Persist language/mute in `Progress`. The language override updates `AppModel.locale`, `ContentCatalog` pack and `VoicePlayer` locale. Reset is destructive with confirmation. Links open Safari only after the gate.

- [ ] **Step 4: Run the tests to verify they pass**

Run the same `xcodebuild test` command. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add grown-ups settings and language switch"
```

---

### Task 24: 101-game smoke test and DEBUG hooks

**Files:**
- Create: `ios/Lumi/App/DebugHooks.swift`
- Create: `ios/LumiUITests/AllGamesSmokeTests.swift`
- Modify: `ios/Lumi/App/AppModel.swift`

**Interfaces:**
- Consumes: all games and engines.
- Produces: DEBUG-only launch args `-openGame <id>`, `-openLevel <n>`, `-unlockAll`, `-freshProgress`, `-lang <code>`; Release ignores them.

- [ ] **Step 1: Write the failing smoke test**

For each of the 101 game ids, launch the app with `-openGame <id> -openLevel 1 -unlockAll`, assert the game title/prompt and first option exist within 5 seconds, and assert no crash. Add a test that Release parsing ignores the flags (unit-level parser test).

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5' -only-testing:LumiUITests/AllGamesSmokeTests`
Expected: FAIL until the hooks exist.

- [ ] **Step 3: Implement the hooks and make all games open**

The hook selects the game/level and seeds an unlocked entitlement in memory only. Fix any missing content/art/payload issues surfaced by the 101-game run.

- [ ] **Step 4: Run the full suite to verify it passes**

Run the two `xcodebuild test` commands (iPhone 17 Pro 26.5 and iPhone 16 Pro 18.5). Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "test(ios): smoke-test all 101 games"
```

---

### Task 25: Accessibility, iPad layout and reduced motion

**Files:**
- Modify: all interactive views (`accessibilityLabel`, `accessibilityHint`, `accessibilityAddTraits`).
- Create: `ios/Lumi/Design/Motion.swift`
- Create: `ios/LumiTests/AccessibilityTests.swift`
- Create: `ios/LumiUITests/AccessibilityUITests.swift`
- Create: `ios/LumiUITests/iPadLayoutTests.swift`

**Interfaces:**
- Consumes: design system and games.
- Produces: VoiceOver labels, Dynamic Type, Reduce Motion, 64 pt targets, iPad grids.

- [ ] **Step 1: Write the failing accessibility tests**

Assert every game card has a label with title and progress; every option has a label; Reduce Motion disables confetti and idle motion; Dynamic Type at `.accessibility3` does not clip the prompt or options; iPad home/game layouts show the expected columns.

- [ ] **Step 2: Run them to verify they fail**

Run: `cd ios && xcodebuild test -project Lumi.xcodeproj -scheme Lumi -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.5'` and the iPad destination.
Expected: FAIL.

- [ ] **Step 3: Implement accessibility and iPad adaptations**

Add labels/hints from content; respect `@Environment(\.accessibilityReduceMotion)`; use `ViewThatFits` or scrollable prompts for large type; use adaptive grids for iPad; keep 64 pt targets. Add `Motion` helpers for the sun/confetti.

- [ ] **Step 4: Run the tests to verify they pass**

Run the iPhone and iPad test commands. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add accessibility and iPad layouts"
```

---

### Task 26: App icon, launch screen and brand assets

**Files:**
- Create: `ios/AppStore/icon/lumi-icon.svg`
- Create: `ios/scripts/make-icon.sh`
- Create: `ios/Lumi/Resources/Assets.xcassets/AppIcon.appiconset/...`
- Create: `ios/Lumi/Resources/Assets.xcassets/LaunchLogo.imageset/...`
- Modify: `ios/Lumi/Resources/Info.plist`

**Interfaces:**
- Consumes: the Lumi sun from Task 2.
- Produces: a 1024×1024 opaque icon and a launch logo.

- [ ] **Step 1: Write the failing icon check**

A script/test asserts the icon is 1024×1024, has no alpha channel, is under 1 MB, and is referenced by `ASSETCATALOG_COMPILER_APPICON_NAME`.

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && ./scripts/make-icon.sh --check`
Expected: FAIL.

- [ ] **Step 3: Create the refined sun icon**

Cream background, amber sun with a calm face, a small green leaf or red apple accent, no text. Render the SVG to PNG with `rsvg-convert` or `sips`; strip alpha. Add the launch logo.

- [ ] **Step 4: Run the check to verify it passes**

Run: `cd ios && ./scripts/make-icon.sh --check`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios
git commit -m "feat(ios): add Lumi app icon and launch logo"
```

---

### Task 27: Web privacy and support pages

**Files:**
- Create: `src/routes/privacy/+page.svelte`
- Create: `src/routes/support/+page.svelte`
- Create: `src/routes/privacy/+page.ts`
- Create: `src/routes/support/+page.ts`
- Create: `tests/privacy-support.test.ts`
- Modify: `src/routes/+layout.svelte` (preserve the path in the bare-URL redirect)
- Modify: `messages/{it,ro,en,de}.json` (page copy)

**Interfaces:**
- Consumes: the Lumi web app.
- Produces: live pages at `https://lumi.aiu-media.com/privacy` and `/support`.

- [ ] **Step 1: Write the failing web test**

Assert both routes build; the privacy copy says no data collection, no accounts, no analytics/ads, local progress, StoreKit purchases handled by Apple; the support copy has a contact email and restore/parental-gate help; no analytics or third-party scripts.

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test:unit -- tests/privacy-support.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the pages**

Add standalone SvelteKit routes with the Lumi header/footer, four-language copy, no tracking. The privacy page is app-specific; the support page includes `support@aiu-media.com`, restore instructions and the gate explanation. Change the layout's bare-URL redirect from `localizeHref('/', ...)` to `localizeHref(page.url.pathname, ...)` so `/privacy` and `/support` resolve to the localized page instead of the home. Deploy with the existing process.

- [ ] **Step 4: Run the test and verify the URLs**

Run: `pnpm test:unit -- tests/privacy-support.test.ts && pnpm build`
Expected: PASS. After deploy, `curl -I https://lumi.aiu-media.com/privacy` returns 200.

- [ ] **Step 5: Commit**

```bash
git add src/routes/privacy src/routes/support tests/privacy-support.test.ts messages
git commit -m "feat(web): add Lumi privacy and support pages"
```

---

### Task 28: App Store metadata, privacy manifest and validation

**Files:**
- Create: `ios/AppStore/metadata/{it,en-US,de,ro}/{name,subtitle,description,keywords,promotional_text,release_notes,privacy_url,support_url}.txt`
- Create: `ios/AppStore/README.md`
- Create: `ios/AppStore/privacy-policy.md`
- Create: `ios/AppStore/support.md`
- Create: `ios/AppStore/review-notes.txt`
- Create: `ios/Lumi/Resources/PrivacyInfo.xcprivacy`
- Create: `ios/scripts/validate-metadata.py`
- Modify: `ios/Lumi/Resources/Info.plist`

**Interfaces:**
- Consumes: app and store decisions.
- Produces: a complete fastlane-deliver metadata packet and validation.

- [ ] **Step 1: Write the failing metadata validator**

Checks: name ≤ 30 chars, subtitle ≤ 30, keywords ≤ 100, description non-empty; four locales; URLs return 200; IAP id/price/category/age match the spec; no price in metadata; privacy manifest declares no tracking and no collected data; review notes mention the free set, gate and restore.

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && ./scripts/validate-metadata.py`
Expected: FAIL.

- [ ] **Step 3: Write the metadata and privacy files**

Use the spec decisions. The description leads with 101 games, five areas, four languages, offline, no ads, one-time unlock, Family Sharing. Keywords are specific, no trademark stuffing. Review notes explain the free set, the arithmetic gate, the direct paywall, restore and offline play.

- [ ] **Step 4: Run the validator to verify it passes**

Run: `cd ios && ./scripts/validate-metadata.py`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios/AppStore ios/Lumi/Resources/PrivacyInfo.xcprivacy ios/Lumi/Resources/Info.plist ios/scripts/validate-metadata.py
git commit -m "chore(ios): add App Store metadata packet"
```

---

### Task 29: Screenshots

**Files:**
- Create: `ios/LumiUITests/ScreenshotTests.swift`
- Create: `ios/scripts/capture-screenshots.sh`
- Create: `ios/AppStore/screenshots/{6.9-inch,6.5-inch,13-inch}/{it,en,de,ro}/*.png`
- Create: `ios/AppStore/screenshots/README.md`

**Interfaces:**
- Consumes: DEBUG demo hooks from Task 24.
- Produces: six to eight validated PNGs per device/locale.

- [ ] **Step 1: Write the failing screenshot test**

The gated test launches deterministic demo states (home, count-fruit, color-shapes, feelings, memory, seasons, jigsaw, paywall) and attaches screenshots. The script exports and validates exact sizes for 6.9-inch and 6.5-inch iPhone and 13-inch iPad.

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && CAPTURE_SCREENSHOTS=1 ./scripts/capture-screenshots.sh`
Expected: FAIL until the tests and simulators exist.

- [ ] **Step 3: Implement the screenshot test and script**

Use the stock 6.9-inch, 6.5-inch and 13-inch simulators; create them if missing; run the gated UI tests; export attachments; validate pixel sizes; write the four locale folders. Show the real StoreKit `displayPrice` in the paywall shot, never a hardcoded price.

- [ ] **Step 4: Run the script to verify it passes**

Run: `cd ios && ./scripts/capture-screenshots.sh`
Expected: PASS; 6–8 PNGs per folder; size check passes.

- [ ] **Step 5: Commit**

```bash
git add ios/LumiUITests/ScreenshotTests.swift ios/scripts/capture-screenshots.sh ios/AppStore/screenshots
git commit -m "chore(ios): add App Store screenshots"
```

---

### Task 30: Archive, TestFlight and release checklist

**Files:**
- Create: `ios/scripts/archive.sh`
- Create: `ios/scripts/upload.md`
- Create: `ios/docs/NATIVE-DEVICE-GATE.md`
- Modify: `ios/AppStore/README.md`

**Interfaces:**
- Consumes: all previous tasks.
- Produces: signed archive/export commands, TestFlight instructions and a physical-device checklist.

- [ ] **Step 1: Write the failing dry-run check**

`./scripts/archive.sh --dry-run` must print the resolved `xcodebuild archive` and `xcodebuild -exportArchive` commands, the bundle id, team, version and build number, and fail if the team id is missing or the metadata validator fails.

- [ ] **Step 2: Run it to verify it fails**

Run: `cd ios && ./scripts/archive.sh --dry-run`
Expected: FAIL because the script does not exist.

- [ ] **Step 3: Implement the archive/upload/checklist**

The script reads version/build, validates metadata, generates the project, archives, exports with `ExportOptions.plist`; `upload.md` explains Transporter/App Store Connect upload with the owner's account. `NATIVE-DEVICE-GATE.md` covers silent switch, call, headphones, background/foreground, VoiceOver, 10-minute play, TestFlight and iPad.

- [ ] **Step 4: Run the dry-run and metadata validator**

Run: `cd ios && ./scripts/archive.sh --dry-run && ./scripts/validate-metadata.py`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ios/scripts ios/docs ios/AppStore/README.md
git commit -m "chore(ios): add archive, TestFlight and device gate"
```

---

### Task 31: Final verification, ADRs and README

**Files:**
- Create: `ios/docs/adr/0001-native-swiftui-port.md`
- Create: `ios/docs/adr/0002-generated-content-pack.md`
- Create: `ios/docs/adr/0003-local-only-progress.md`
- Create: `ios/docs/adr/0004-direct-paywall-behind-gate.md`
- Create: `ios/docs/adr/0005-leaf-art-export.md`
- Create: `ios/README.md`
- Modify: `README.md` (link the iOS app)
- Modify: `GLOSSARY.md` (final terms)

**Interfaces:**
- Consumes: everything.
- Produces: the final docs and a green verification run.

- [ ] **Step 1: Write the final verification checklist**

Include: `pnpm check`, `pnpm test:unit`, `pnpm ios:content`, `xcodegen generate`, the two `xcodebuild test` destinations, the iPad test destination, `./scripts/validate-metadata.py`, `./scripts/archive.sh --dry-run`, and the 101-game smoke suite.

- [ ] **Step 2: Run the full verification**

Run each command in order. Expected: all PASS. Record the outputs in the final report.

- [ ] **Step 3: Write the ADRs and README**

Each ADR is one short paragraph with context, decision and why. README covers prerequisites, generate/run, test, content/art/voice regeneration, screenshots, archive and the App Store checklist.

- [ ] **Step 4: Re-run the web checks and the iOS checks**

Run: `pnpm check && pnpm test:unit` and the iOS commands. Expected: PASS.

- [ ] **Step 5: Commit and tag**

```bash
git add ios docs README.md GLOSSARY.md
git commit -m "docs(ios): add Lumi iOS README and ADRs"
git tag lumi-ios-1.0.0-rc1
```

---

## Self-Review

- **Spec coverage:** approach, scope, devices, languages, monetization, free set, Kids Category, naming, voice, home, gate, privacy, art, audio, persistence, StoreKit, accessibility, metadata, screenshots, TestFlight — each maps to a task.
- **Step scan:** every task has a failing test, a run-to-fail step, an implementation step, a run-to-pass step and a commit. No "TBD" or bare "handle edge cases".
- **Type consistency:** `ContentPack`, `GameContent`, `LevelContent`, `RoundContent`, `RoundPayload`, `SceneSpec`, `ArtRef`, `GameSession`, `Progress`, `Entitlement` are defined once and reused by name in later tasks.
- **Review Focus:** each of the five failure modes has a test in the owning task (18, 5–10, 10/14, 16, 17).
- **Proportion:** the plan carries decisions, file paths, interfaces and test assertions; it does not transcribe the 101 rule bodies or the art.

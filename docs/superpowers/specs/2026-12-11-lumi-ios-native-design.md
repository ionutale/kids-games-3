# Lumi — Native iOS Design

**Status:** accepted  
**Date:** 2026-12-11  
**Repo:** `kids-games-3`  
**Web:** https://lumi.aiu-media.com  
**Target:** App Store, iPhone + iPad, iOS 17.0+

## Goal

Ship a native SwiftUI edition of Lumi: 101 calm learning games, ten levels each, with the web's per-level round counts (three by default; `abc-order` 3–5; `memory` and the three hygiene games 1), four languages, bundled voice-over, fully offline, with no ads, analytics, accounts or tracking. The app is free with 15 complete games and a one-time €4.99 non-consumable unlock for the other 86.

The web app remains the canonical source of truth. The iOS app is a native player for a content pack generated from the web, so the two editions cannot drift.

## Decisions

| Area | Decision |
|---|---|
| Approach | Native SwiftUI. No WebView, Capacitor, SceneKit or browser fallback. |
| Scope | All 101 games, 10 levels, per-level rounds matching the web (3 by default; `abc-order` 3–5; `memory` and the three hygiene games 1), exact web parity. |
| Languages | Italian, Romanian, English, German. English (US) is the App Store primary language. |
| Devices | iPhone + iPad, portrait, iOS 17.0 minimum. |
| Monetization | Free download + €4.99 / $4.99 non-consumable unlock. Family Sharing and Restore required. No ads, subscriptions or consumables. |
| Free set | 15 complete games, listed below. |
| Kids | Made for Kids, age band 5 and under, age rating 4+. |
| Categories | Education (primary), Games > Family (secondary). |
| Territories | All App Store territories. |
| Name | IT: Lumi — Giochi per imparare. EN: Lumi — Games for Learning. DE: Lumi — Spiele zum Lernen. RO: Lumi — Jocuri pentru învățat. |
| Subtitle | IT: Giochi educativi per bambini. EN: Learning games for little kids. DE: Lernspiele für Kleinkinder. RO: Jocuri educative pentru copii. |
| Progress | One child profile, local to the device. No iCloud, account or sync. |
| Home | Continue row + five area rows + all-games grid. |
| Gate | Arithmetic multiple-choice parental gate. Direct paywall from a locked game, with no price before the gate. |
| Voice | Bundled clips in all four languages, calm adult female voice. No runtime speech synthesis. |
| Icon | Refined Lumi sun, 1024 px, no text. |
| Privacy/support | `https://lumi.aiu-media.com/privacy` and `/support`, app-specific, no analytics. |
| Submission | Full packet prepared by us; the owner signs and uploads with team `V3YLAFRD23`. |
| Build sequence | All 101 games before TestFlight, then 1.0. |

## Non-goals

- No Android, web redesign or new game rules.
- No WebView, Capacitor, SceneKit, React Native, Flutter or Godot.
- No accounts, profiles per child, iCloud, cloud sync, multiplayer or backend.
- No ads, subscriptions, consumables, loot boxes, analytics, third-party SDKs or tracking.
- No runtime-fetched art, audio, fonts or content.
- No speech synthesis at runtime.
- No custom parental gate beyond the arithmetic gate.
- No external links outside the gated grown-ups area.

## Audience and positioning

Primary audience: children aged 3–6, with a parent nearby on first launch. Apple age band 5 and under; the catalog also contains games that suit older siblings, which is allowed because the band describes the primary audience.

The promise is calm, short, forgiving play. Nobody loses, nothing is timed, every game is tappable without reading, and the voice reads the prompt. A five-year-old must be able to start a free game unaided.

App Store positioning: a large, honest educational catalog with no ads and no subscription. The listing leads with the 101 games, the five learning areas, four languages, offline play and the one-time unlock.

## Product surface

### Home

- Header: Lumi sun, "Lumi", small grown-ups button.
- Continue row: up to three recently played games, if any.
- Five horizontal area rows: Numbers, Letters, Logic, World, Daily life.
- "All games" grid, grouped by area, with a visual area filter.
- Each card: scene art, title, progress (cleared/10), lock badge when unavailable.
- Tapping a free or unlocked card opens the level picker.
- Tapping a locked card opens the parental gate, then the paywall.

No text search: the audience is pre-literate. The area rows and art are the navigation.

### Level picker

- Ten large level tiles in a grid.
- Cleared levels show a check; the current level shows "New"; locked levels show a lock.
- Level `n` is open when `n <= cleared + 1`; level 1 is always open.
- A finished game shows "You finished all levels!".
- Back to home.

### Game shell

Shared for all kinds:

- Top bar: back, game title, progress pips, help, mute.
- Prompt: text plus a speaker button that replays the voice line.
- Scene/art area.
- Interaction area.
- Correct feedback: gentle sound, voice, confetti, pip fills, then the next round.
- Wrong feedback: soft shake and sound; no penalty, no loss.
- Hint stages after two misses, a manual help press or 20 seconds idle; stage two names the answer.
- Level complete sheet: voice cheer, confetti, next level, replay, all levels.
- All touch targets at least 64 pt; no timers, scores or fail states.

### Grown-ups and paywall

- The grown-ups button and every purchase opportunity open the parental gate first.
- Gate: a random addition problem with three large number answers. A wrong answer shakes and resets. A correct answer runs the requested action.
- Direct paywall flow from a locked game: locked card tap → gate → paywall. The child sees a lock; no price, external link or purchase button is visible before the gate.
- Paywall: game/catalog art, "Unlock all 101 games", features, StoreKit `displayPrice`, Buy, Restore, privacy and support links. No subscription copy.
- Grown-ups settings: language override, sound, restore, progress reset, privacy, support, version. All behind the gate.
- Kids Category rules: no third-party analytics or ads, no external links outside the gate, purchases only behind the gate.

### Language

- First launch follows the device language when it is one of the four; otherwise English.
- The in-app override lives in the gated grown-ups settings.
- Changing the language reloads the content pack and voice folder immediately.

## Content model

### Source of truth

The web `src/lib/*.ts` rules and `messages/*.json` strings are canonical. The iOS app does not re-implement the generative rules. A build-time generator runs the web rules with a seeded RNG and writes a deterministic content pack:

```
ios/Generated/Content/
  manifest.json
  content.it.json
  content.ro.json
  content.en.json
  content.de.json
  voice.json
```

The pack is generated, not hand-edited. `pnpm ios:content` regenerates it. The iOS build and tests run the generator first; a stale or missing pack fails validation.

### Size

- 101 games.
- 10 levels per game.
- The web's per-level counts: 3 by default; `abc-order` 3–5; `memory` and the three hygiene games 1.
- 2,959 rounds.
- 4 locales.

### Free set (15)

| Area | Games |
|---|---|
| Numbers | `count-fruit`, `more-less` |
| Letters | `letters`, `opposites` |
| Logic | `color-shapes`, `memory`, `pattern`, `jigsaw` |
| World | `seasons`, `five-senses`, `body-parts`, `animal-homes` |
| Daily life | `feelings`, `wash-hands`, `share-keep` |

All ten levels of each free game are playable without the unlock. The other 86 games are visible but locked.

### Areas

| Area | Games |
|---|---|
| Numbers | count-fruit, adding, subtract, more-less, small-big, missing, match-count, next-number, one-less, one-more, skip-count, half-share, compare-numbers, place-value, double-number, even-odd, how-many-more, make-ten, same-number, num-before-after, money-coins |
| Letters | letters, read-word, abc-order, before-after, rhyme, syllable, blend-sounds, letter-case, spell-word, first-sound, word-length, real-word, word-or-picture, last-sound, opposites, sentence-order |
| Logic | color-shapes, memory, odd-one, pattern, sides, shape-pattern, same-pair, shadow-match, jigsaw, position, complete-set, above-below, left-right, sort-color, sort-kind, follow-path, in-on-under, front-behind, near-far, inside-outside, up-down |
| World | seasons, weather, what-time, days-week, months, body-parts, animal-homes, day-night, land-water-air, plant-animal, sink-float, five-senses, day-night-animal, living-nonliving, magnet-or-not, solid-liquid, heavy-light, object-size, hard-soft, rough-smooth, wet-dry, hot-cold, full-empty, loud-quiet, new-old, push-pull, open-closed, map-places |
| Daily life | wash-hands, brush-teeth, bath, feelings, healthy-choice, dress-weather, day-jobs, recycle-sort, hungry-thirsty, safe-choice, stop-go, share-keep, ask-grab, morning-evening, clean-dirty |

### Interaction kinds

Six native engines cover 99 games; two mixed games switch per level between choice and sequence:

| Kind | Games | Engine |
|---|---|---|
| `choice` | 89 games | A scene plus 2–5 tappable options (art, number or word). One correct option id. |
| `sequence` | wash-hands, brush-teeth, bath, small-big | Order items. The mixed games’ fill levels also use this engine. |
| `mixed` | days-week, months | Per-level switch: early levels tap the next day/month (choice); later levels fill the board (sequence). |
| `sort` | sort-color, sort-kind, recycle-sort | Move items into labeled buckets. |
| `memory` | memory | Flip pairs on a grid. |
| `jigsaw` | jigsaw | Drag pieces into a board. |
| `spell` | spell-word | Fill letter slots from a tray. |

Count scenes, clocks, patterns, scales, coins, place value, shadows, paths, odd-one, same-pair and all word games are `choice` scenes. This is the key simplification: the content pack supplies the correct answer, so the native app never needs the generative rules.

### Round payload

Each round contains everything the native player needs:

- `id`, `prompt`, `voiceKey`.
- `scene`: a tagged `SceneSpec` with layout, background and art refs.
- `payload`: a tagged enum for `choice`, `sequence`, `sort`, `memory`, `jigsaw` or `spell`.
- `answer`: the correct option id, order, mapping or word.
- `hint`: optional hint text and voice key.

The generator validates that every answer is present in the round, every option id is unique, every art ref resolves and every localized string exists in all four locales.

### Art

The web's 48 Svelte art components are the visual source. Leaf art (fruit, shapes, bunny faces, steps, clocks, coins, clothes, animals, food, bins, jobs, senses, etc.) is exported from the web with Playwright to vector PDFs and placed in `Assets.xcassets`. Native `SceneView` composes the leaf assets with SwiftUI layouts (rows, grids, scatter, columns, boards) and native animation (gentle float, wiggle, confetti).

The art exporter enumerates only the variants used by the content pack, writes a manifest, and fails if a referenced asset is missing. This keeps the app bundle bounded and gives the native app the exact Lumi look without re-drawing 48 components.

### Voice

Every prompt, game title, area title and feedback phrase gets a voice line in all four languages. The script reads `voice.json`, calls the local studio (Qwen for IT/EN/DE, MOSS for RO), and writes `m4a` clips under `Resources/Audio/Voice/<locale>/`. The app plays clips by key. Missing clips are a validation failure; at runtime a missing clip is silence, never a crash or a different language.

### Audio

Native `AVAudioEngine` reproduces the web's soft pentatonic home/game loops and the `correct`, `wrong`, `win`, `place` and `tap` effects. Audio respects the mute toggle, the silent switch and background/foreground transitions. Voice and music share the mute.

## Architecture

```
ios/
  project.yml                     XcodeGen source of truth
  ExportOptions.plist
  Lumi/
    App/                          entry, AppModel, route, root view, DEBUG hooks
    Content/                      Codable pack, catalog, validation
    Engine/                       GameSession, hint rules, gate model
    Games/                        choice, sequence, sort, memory, jigsaw, spell
    Art/                          ArtCatalog, SceneView, scene families
    Audio/                        AVAudioEngine music/SFX, voice player, session
    Services/                     progress, StoreKit, haptics, idle timer
    UI/                           home, cards, level picker, settings, gate, paywall
    Design/                       tokens, theme, Lumi sun, buttons, background
    Resources/
      Content/                    generated JSON (gitignored)
      Audio/Voice/{it,ro,en,de}/  committed voice clips
      Assets.xcassets             leaf art PDFs, app icon
      Localizable.xcstrings       UI copy, four locales
      Info.plist
      PrivacyInfo.xcprivacy
      Lumi.storekit
  LumiTests/                      Swift Testing unit tests
  LumiUITests/                    XCUITest, StoreKit, screenshots, 101-game smoke
  AppStore/                       metadata, screenshots, privacy, support, review notes
  scripts/                        content, art, voice, icon, screenshots, archive, validation
  docs/adr/                       iOS architecture decisions
```

App rules:

- Swift 6 language mode, strict concurrency, `@MainActor` UI state.
- One type per file where practical; small focused files.
- No force unwraps outside tests.
- No third-party dependencies.
- `@Observable` app and session models.
- `NavigationStack` with a typed route; iPad uses the same adaptive stack.
- DEBUG-only launch arguments for tests and screenshots (`-openGame`, `-unlockAll`, `-lang`, `-freshProgress`); Release ignores them.

### Persistence

`Progress` is Codable: `cleared: [GameID: Int]`, `lastPlayed: [GameID: Date]`, `muted`, `languageOverride`, `version`. Atomic JSON write in Application Support. Corrupt or missing file loads defaults. Clearing a level stores `max(old, level)`. Level open rule: `level >= 1 && level <= cleared + 1`. No iCloud, no accounts.

### StoreKit

One non-consumable: `com.aiu-media.lumi.full`, €4.99 / $4.99, Family Sharing on. `StoreKitManager` loads `Product`, exposes `displayPrice`, purchases, restores with `AppStore.sync()`, and derives entitlement from `Transaction.currentEntitlements`. The free set is always playable. The paywall never hardcodes a price.

### Localization

UI copy lives in `Localizable.xcstrings` with EN, IT, DE, RO. Content strings come from the generated pack. No inline language branches. App Store metadata is localized in the same four languages. Tests enforce key parity and non-empty values.

### Accessibility

VoiceOver labels and hints for every interactive element; 64 pt targets; Dynamic Type up to accessibility sizes; Reduce Motion disables confetti and idle motion; sufficient contrast; no information conveyed by color alone. The content pack carries accessibility labels for scene items where needed.

### Privacy

No data collection, no tracking, no third-party SDKs, no accounts, no network calls at runtime. Progress is local. Purchases are handled by Apple. `PrivacyInfo.xcprivacy` declares no tracking and no collected data. The app privacy questionnaire answer is "Data Not Collected". The privacy/support pages are on the Lumi site.

## App Store packet

- App record: bundle `com.aiu-media.lumi`, SKU `lumi-ios`, team `V3YLAFRD23`, primary language English (US).
- Name/subtitle per locale as in Decisions.
- Category Education, secondary Games > Family; Made for Kids 5 and under; rating 4+.
- Price free; IAP non-consumable `com.aiu-media.lumi.full`, €4.99 / $4.99, Family Sharing, Restore.
- Availability all territories.
- Privacy URL `https://lumi.aiu-media.com/privacy`; support URL `https://lumi.aiu-media.com/support`.
- Screenshots: 6.9-inch iPhone, 6.5-inch iPhone and 13-inch iPad, four locales, six to eight shots each. Hero games: count-fruit, color-shapes, feelings, memory, seasons, jigsaw. One catalog shot and one grown-ups shot.
- Review notes: no account; free set; unlock behind arithmetic gate; restore; offline; four languages; voice; no ads/analytics.
- Export compliance: no non-exempt encryption.
- Copyright: 2026 AIU Media.
- Archive/export scripts with manual signing and upload; the owner performs the final upload.

## Testing

- Content validation: 101 games, 10 levels, web round counts (2,959 total), 4 locales, 15 free, answer membership, art refs, voice keys, area/kind coverage.
- Parity fixtures: generated web outputs compared with the committed pack; no hand-edited rounds.
- Unit: progress round-trip/corruption, level open, session state machine, hints, StoreKit entitlement, gate, localization parity, voice manifest, audio mute.
- UI: launch, home, continue, free game flow, locked game → gate → paywall, purchase/restore with StoreKit test session, language switch, settings, progress reset, iPad layout, reduced motion, VoiceOver labels.
- 101-game smoke: DEBUG launch argument opens every game at level 1; no crash, prompt and first option visible.
- Screenshots: gated UI tests capture 6.9-inch iPhone and 13-inch iPad in all four locales; size validation; no fake prices.
- Device gate: physical iPhone and iPad checklist (silent switch, call interruption, headphone unplug, background/foreground, VoiceOver, 10-minute play, TestFlight).

## Acceptance criteria

- A clean build passes unit, UI, content, StoreKit and screenshot tests on iPhone and iPad simulators.
- All 101 games open and complete a level; all 15 free games are playable without purchase; all 86 locked games open the gate and paywall.
- No price, purchase button or external link is visible before the gate.
- Switching among IT/RO/EN/DE changes UI, content and voice; no missing key or clip.
- The app works fully offline after install; no runtime network call.
- VoiceOver, Dynamic Type, Reduce Motion and 64 pt targets pass the accessibility audit.
- App Store metadata, screenshots, privacy/support pages, review notes and IAP are complete; the archive uploads to TestFlight.
- A five-year-old can start and finish a free game unaided.

## Risks

1. **App Store name availability.** "Lumi" and "Lumi Kids" are taken. Verify "Lumi — Giochi per imparare" and localized names in App Store Connect before the packet is final; fallback to "Lumi Giochi".
2. **iPad portrait-only.** iPadOS 26 windowing may ignore `UIRequiresFullScreen`; test on iPadOS 26 and keep the layout adaptive even in a window.
3. **Romanian voice quality.** MOSS is the local RO path; generate samples early and use Gemini or a human record if quality is not acceptable.
4. **Direct paywall review.** The flow must show no price before the gate and the review notes must explain the free set, the gate and the unlock. Apple may still ask to move the paywall into a grown-ups area; keep the gate code reusable for that fallback.
5. **Art fidelity and bundle size.** Exporting only used variants and vector PDFs keeps the bundle bounded, but visual QA across 101 games is the largest QA surface. Use per-area art reviews and screenshot tests.
6. **Content pack drift.** The generator must run in CI before the iOS build; a stale pack fails validation rather than shipping wrong answers.
7. **101-game QA.** The six engines plus content validation cover the mechanics; the 101-game smoke test and per-area visual reviews cover the rest.

## ADRs

- `ios/docs/adr/0001-native-swiftui-port.md` — native SwiftUI, no WebView.
- `ios/docs/adr/0002-generated-content-pack.md` — web rules generate the native content pack.
- `ios/docs/adr/0003-local-only-progress.md` — one local profile, no iCloud.
- `ios/docs/adr/0004-direct-paywall-behind-gate.md` — direct locked-game paywall behind the arithmetic gate.
- `ios/docs/adr/0005-leaf-art-export.md` — web leaf art exported as PDFs, native scene composition.

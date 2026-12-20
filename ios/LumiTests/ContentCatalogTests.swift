import Foundation
import Testing
@testable import Lumi

/// The generated content ships inside the app bundle. Unit tests run in the app
/// host, so `Bundle.main` is the same bundle `ContentCatalog` reads in production.
enum GeneratedPack {
    static let locales = ContentValidation.supportedLocales

    static let loaded: [String: Result<ContentPack, ContentError>] = {
        let catalog = ContentCatalog()
        var packs: [String: Result<ContentPack, ContentError>] = [:]
        for locale in locales {
            do {
                packs[locale] = .success(try catalog.pack(for: locale))
            } catch let error as ContentError {
                packs[locale] = .failure(error)
            } catch {
                packs[locale] = .failure(
                    .invalidPack(file: "content.\(locale).json", reason: error.localizedDescription)
                )
            }
        }
        return packs
    }()

    static func pack(_ locale: String) throws -> ContentPack {
        guard let result = loaded[locale] else {
            throw ContentError.packNotFound(locale: locale, subdirectory: "Content")
        }
        return try result.get()
    }

    static func voiceManifest() throws -> GeneratedVoiceManifest {
        guard
            let url = Bundle.main.url(
                forResource: "voice",
                withExtension: "json",
                subdirectory: "Content"
            )
        else {
            throw ContentError.packNotFound(locale: "voice", subdirectory: "Content")
        }

        let data: Data
        do {
            data = try Data(contentsOf: url)
        } catch {
            throw ContentError.unreadablePack(
                file: url.lastPathComponent,
                reason: error.localizedDescription
            )
        }

        do {
            return try JSONDecoder().decode(GeneratedVoiceManifest.self, from: data)
        } catch {
            throw ContentError.invalidPack(
                file: url.lastPathComponent,
                reason: String(describing: error)
            )
        }
    }
}

/// The small slice of `voice.json` Task 10 emits for the Task 14 voice generator.
struct GeneratedVoiceManifest: Decodable {
    struct Entry: Decodable {
        let key: String
        let locale: String
        let text: String
    }

    let schemaVersion: Int
    let entries: [Entry]
}

@Suite struct ContentCatalogTests {
    /// The web's per-game round counts. Everything else is the default three
    /// rounds per level; `abc-order` deals 3–5 and memory plus the three hygiene
    /// games deal one round per level.
    static let gameRoundCounts: [String: Int] = [
        "abc-order": 39,
        "memory": 10,
        "wash-hands": 10,
        "brush-teeth": 10,
        "bath": 10
    ]

    static let defaultRoundsPerGame = 30
    static let totalRounds = 2_929

    static let freeIDs: Set<String> = [
        "count-fruit",
        "more-less",
        "letters",
        "opposites",
        "color-shapes",
        "memory",
        "pattern",
        "jigsaw",
        "seasons",
        "five-senses",
        "body-parts",
        "animal-homes",
        "feelings",
        "wash-hands",
        "share-keep"
    ]

    static let abcOrderLevels = [3, 3, 3, 4, 4, 4, 4, 4, 5, 5]

    static let oneRoundGames: Set<String> = ["memory", "wash-hands", "brush-teeth", "bath"]

    @Test func everyLocaleLoadsAll100GamesWithTenLevels() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            #expect(pack.schemaVersion == 1, "\(locale) schema version")
            #expect(pack.locale == locale, "\(locale) declares its own locale")
            #expect(pack.games.count == 100, "\(locale) game count")

            for game in pack.games {
                #expect(game.levels.count == 10, "\(locale) \(game.id) level count")
                #expect(
                    game.levels.map(\.level) == Array(1...10),
                    "\(locale) \(game.id) level numbers"
                )
            }
        }
    }

    @Test func packsPassTheShared100GamesTenLevelsExpectations() throws {
        let expectations = ContentExpectations(games: 100, levels: 10)

        for locale in GeneratedPack.locales {
            try ContentValidation.validate(
                try GeneratedPack.pack(locale),
                expectations: expectations
            )
        }
    }

    @Test func packsCarryTheWebRoundCountsAnd2929Rounds() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            var total = 0

            for game in pack.games {
                let expected = Self.gameRoundCounts[game.id] ?? Self.defaultRoundsPerGame
                let actual = game.levels.reduce(0) { sum, level in
                    sum + level.rounds.count
                }
                #expect(actual == expected, "\(locale) \(game.id) rounds: \(actual), expected \(expected)")
                total += actual

                for (index, level) in game.levels.enumerated() {
                    let expectedLevel: Int
                    if game.id == "abc-order" {
                        expectedLevel = Self.abcOrderLevels[index]
                    } else if Self.oneRoundGames.contains(game.id) {
                        expectedLevel = 1
                    } else {
                        expectedLevel = 3
                    }
                    #expect(
                        level.rounds.count == expectedLevel,
                        "\(locale) \(game.id) level \(level.level) has \(level.rounds.count) rounds; expected \(expectedLevel)"
                    )
                }
            }

            #expect(total == Self.totalRounds, "\(locale) total rounds: \(total)")
        }
    }

    @Test func fifteenFreeGamesMatchTheSpecList() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let free = Set(pack.games.filter(\.isFree).map(\.id))
            #expect(free == Self.freeIDs, "\(locale) free set")
            #expect(free.count == 15, "\(locale) free count")
        }
    }

    @Test func everyAreaHasTheExpectedGameCount() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let counts = Dictionary(grouping: pack.games, by: \.area).mapValues(\.count)
            #expect(counts[.numbers] == 20, "\(locale) numbers")
            #expect(counts[.letters] == 16, "\(locale) letters")
            #expect(counts[.logic] == 21, "\(locale) logic")
            #expect(counts[.world] == 28, "\(locale) world")
            #expect(counts[.daily] == 15, "\(locale) daily")
        }
    }

    @Test func everyRoundCarriesAValidAnswer() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            for game in pack.games {
                for level in game.levels {
                    for round in level.rounds {
                        assertAnswerIsValid(round, game: game, locale: locale)
                    }
                }
            }
        }
    }

    @Test func everyPromptVoiceAndArtReferenceIsNonEmpty() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            for game in pack.games {
                #expect(
                    !game.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                    "\(locale) \(game.id) title"
                )

                for level in game.levels {
                    for round in level.rounds {
                        assertText(round.prompt, "\(locale) \(round.id) prompt")
                        assertText(round.voiceKey, "\(locale) \(round.id) voiceKey")

                        if let hint = round.hint {
                            assertText(hint.text, "\(locale) \(round.id) hint text")
                            if let voiceKey = hint.voiceKey {
                                assertText(voiceKey, "\(locale) \(round.id) hint voiceKey")
                            }
                        }

                        assertSceneReferences(round.scene, context: "\(locale) \(round.id)")
                    }
                }
            }
        }
    }

    @Test func mixedGamesSwitchFromChoiceToFillAndCarryDecoys() throws {
        let pack = try GeneratedPack.pack("en")

        for id in ["days-week", "months"] {
            let game = try #require(pack.games.first { $0.id == id })
            #expect(game.kind == .mixed, "\(id) kind")

            var sawDecoy = false
            for level in game.levels {
                for round in level.rounds {
                    switch round.payload {
                    case .choice:
                        #expect(level.level <= 5, "\(id) level \(level.level) should be choice")
                    case .sequence(let payload):
                        #expect(level.level >= 6, "\(id) level \(level.level) should fill")
                        #expect(payload.mode == .fill, "\(round.id) mode")
                        #expect(payload.slots != nil, "\(round.id) board slots")
                        if payload.items.count > payload.correctOrder.count {
                            sawDecoy = true
                        }
                    case .sort, .memory, .jigsaw, .spell:
                        Issue.record("\(round.id) mixed rounds must be choice or sequence")
                    }
                }
            }
            #expect(sawDecoy, "\(id) fill tray should carry a decoy")
        }
    }

    @Test func voiceManifestCoversEverySpeechKeyInEveryLocale() throws {
        let manifest = try GeneratedPack.voiceManifest()
        #expect(manifest.schemaVersion == 1)

        var keysByLocale: [String: Set<String>] = [:]
        for entry in manifest.entries {
            assertText(entry.key, "voice key")
            assertText(entry.text, "voice text '\(entry.key)'")
            keysByLocale[entry.locale, default: []].insert(entry.key)
        }
        #expect(Set(keysByLocale.keys) == Set(GeneratedPack.locales))
        #expect(keysByLocale.values.allSatisfy { !$0.isEmpty })

        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let keys = try #require(keysByLocale[locale])

            for game in pack.games {
                #expect(keys.contains("game.\(game.id).title"), "\(locale) \(game.id) title voice")
                #expect(
                    keys.contains("game.\(game.id).description"),
                    "\(locale) \(game.id) description voice"
                )
                for level in game.levels {
                    for round in level.rounds {
                        #expect(keys.contains(round.voiceKey), "\(locale) missing '\(round.voiceKey)'")
                        if let hint = round.hint, let voiceKey = hint.voiceKey {
                            #expect(keys.contains(voiceKey), "\(locale) missing '\(voiceKey)'")
                        }
                    }
                }
            }

            for feedback in ["correctTap", "tryAgain", "cheer", "levelComplete", "finishGame"] {
                #expect(keys.contains("ui.\(feedback)"), "\(locale) feedback '\(feedback)'")
            }
        }
    }

    // MARK: - Answer helpers

    private func assertAnswerIsValid(_ round: RoundContent, game: GameContent, locale: String) {
        let context = "\(locale) \(round.id)"

        if game.kind != .mixed {
            #expect(round.payload.kind == game.kind, "\(context) payload kind")
        }

        switch round.payload {
        case .choice(let payload):
            #expect((2...5).contains(payload.options.count), "\(context) option count")
            #expect(
                payload.options.contains { $0.id == payload.correctOptionID },
                "\(context) correctOptionID must be among the options"
            )
            #expect(
                Set(payload.options.map(\.id)).count == payload.options.count,
                "\(context) option ids must be unique"
            )
            for option in payload.options {
                #expect(option.label != nil || option.art != nil, "\(context) option \(option.id)")
            }

        case .sequence(let payload):
            let itemIDs = Set(payload.items.map(\.id))
            #expect(!payload.correctOrder.isEmpty, "\(context) empty correctOrder")
            #expect(
                Set(payload.correctOrder).count == payload.correctOrder.count,
                "\(context) duplicate ids in correctOrder"
            )
            #expect(
                payload.correctOrder.allSatisfy { itemIDs.contains($0) },
                "\(context) correctOrder references an unknown item"
            )

            switch payload.mode {
            case .order:
                #expect(Set(payload.correctOrder) == itemIDs, "\(context) order must cover every item")
            case .fill:
                guard let slots = payload.slots else {
                    Issue.record("\(context) fill sequence needs a board")
                    return
                }
                #expect(!slots.isEmpty, "\(context) empty fill board")
                let slotIDs = Set(slots.compactMap { $0 })
                #expect(
                    payload.correctOrder.allSatisfy { slotIDs.contains($0) },
                    "\(context) blank must be on the board"
                )
            }

        case .sort(let payload):
            let itemIDs = Set(payload.items.map(\.id))
            let bucketIDs = Set(payload.buckets.map(\.id))
            #expect(Set(payload.correctBucket.keys) == itemIDs, "\(context) sort mapping")
            #expect(
                payload.correctBucket.values.allSatisfy { bucketIDs.contains($0) },
                "\(context) sort bucket reference"
            )

        case .memory(let payload):
            #expect(payload.cards.count == payload.pairs * 2, "\(context) memory card count")
            var pairCounts: [String: Int] = [:]
            for card in payload.cards {
                pairCounts[card.pairID, default: 0] += 1
            }
            #expect(pairCounts.count == payload.pairs, "\(context) memory pair count")
            #expect(pairCounts.values.allSatisfy { $0 == 2 }, "\(context) memory pair size")

        case .jigsaw(let payload):
            let slotIDs = Set(payload.board.slotIDs)
            #expect(
                slotIDs.count == payload.board.columns * payload.board.rows,
                "\(context) jigsaw grid"
            )
            #expect(payload.pieces.count == slotIDs.count, "\(context) jigsaw piece count")
            #expect(
                Set(payload.pieces.map(\.slotID)) == slotIDs,
                "\(context) jigsaw slots"
            )

        case .spell(let payload):
            #expect(
                payload.letters.joined().lowercased() == payload.word.lowercased(),
                "\(context) spell letters"
            )
            let tray = letterCounts(payload.tray)
            for (letter, needed) in letterCounts(payload.letters) {
                #expect(
                    (tray[letter] ?? 0) >= needed,
                    "\(context) tray is missing '\(letter)'"
                )
            }
        }
    }

    // MARK: - Reference helpers

    private func assertSceneReferences(_ scene: SceneSpec, context: String) {
        if let assetKey = scene.assetKey {
            assertText(assetKey, "\(context) scene assetKey")
        }
        if let background = scene.background {
            assertText(background, "\(context) scene background")
        }
        for item in scene.items {
            assertText(item.id, "\(context) scene item id")
            if let art = item.art {
                assertText(art.key, "\(context) scene item \(item.id) art key")
            }
            if let label = item.label {
                assertText(label, "\(context) scene item \(item.id) label")
            }
        }
    }

    private func letterCounts(_ letters: [String]) -> [String: Int] {
        letters.reduce(into: [:]) { counts, letter in
            counts[letter.lowercased(), default: 0] += 1
        }
    }

    private func assertText(_ value: String, _ label: String) {
        #expect(
            !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
            "\(label) must not be empty"
        )
    }
}

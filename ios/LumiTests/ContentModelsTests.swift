import Foundation
import Testing
@testable import Lumi

private final class FixtureBundleToken: NSObject {}

@Suite struct ContentModelsTests {
    private func fixtureData() throws -> Data {
        let bundle = Bundle(for: FixtureBundleToken.self)
        let url = try #require(bundle.url(forResource: "mini-content", withExtension: "json"))
        return try Data(contentsOf: url)
    }

    private func decodeFixture() throws -> ContentPack {
        try JSONDecoder().decode(ContentPack.self, from: try fixtureData())
    }

    private func fixturePack() throws -> ContentPack {
        try decodeFixture()
    }

    private func pack(
        _ pack: ContentPack,
        replacing payload: RoundPayload,
        gameKind: GameKind? = nil,
        scene: SceneSpec? = nil
    ) throws -> ContentPack {
        let game = try #require(pack.games.first)
        let level = try #require(game.levels.first)
        let round = try #require(level.rounds.first)
        let replacement = RoundContent(
            id: round.id,
            prompt: round.prompt,
            voiceKey: round.voiceKey,
            hint: round.hint,
            scene: scene ?? round.scene,
            payload: payload
        )
        let rebuiltLevel = LevelContent(level: level.level, rounds: [replacement])
        let rebuiltGame = GameContent(
            id: game.id,
            area: game.area,
            isFree: game.isFree,
            title: game.title,
            kind: gameKind ?? game.kind,
            levels: [rebuiltLevel]
        )
        return ContentPack(
            schemaVersion: pack.schemaVersion,
            locale: pack.locale,
            games: [rebuiltGame],
            ui: pack.ui
        )
    }

    @Test func fixtureDecodesWithExpectedShape() throws {
        let pack = try fixturePack()

        #expect(pack.schemaVersion == 1)
        #expect(pack.locale == "en")
        #expect(pack.games.count == 1)

        let game = try #require(pack.games.first)
        #expect(game.id == "count-fruit")
        #expect(game.area == .numbers)
        #expect(game.isFree)
        #expect(game.kind == .choice)
        #expect(game.title == "Count the fruit")
        #expect(game.levels.count == 1)

        let level = try #require(game.levels.first)
        #expect(level.level == 1)
        #expect(level.rounds.count == 1)

        let round = try #require(level.rounds.first)
        #expect(round.id == "count-fruit-1-1")
        #expect(round.prompt == "How many apples?")
        #expect(round.voiceKey == "count-fruit-1-1-prompt")
        #expect(round.hint?.text == "Count each apple once.")
        #expect(round.scene.layout == .fruitGroup)
        #expect(round.scene.items.count == 3)
        #expect(round.scene.items.first?.art == ArtRef(key: "fruit.apple"))

        guard case .choice(let payload) = round.payload else {
            Issue.record("Expected the fixture round to carry a choice payload")
            return
        }
        #expect(payload.options.count == 3)
        let containsCorrectOption = payload.options.contains { $0.id == payload.correctOptionID }
        #expect(containsCorrectOption)
        #expect(payload.correctOptionID == "three")
        #expect(payload.optionLayout == .row)
    }

    @Test func fixturePassesStructuralValidation() throws {
        try ContentValidation.validate(try fixturePack())
    }

    @Test func fixturePassesExpectedCounts() throws {
        try ContentValidation.validate(
            try fixturePack(),
            expectations: ContentExpectations(games: 1, levels: 1, rounds: 1)
        )
    }

    @Test func uiStringsReadValuesAndFallBackToTheKey() throws {
        let pack = try fixturePack()

        #expect(pack.ui["level"] == "Level")
        #expect(pack.ui["locked"] == "Locked")
        #expect(pack.ui["missing.key"] == "missing.key")
    }

    @Test func validationRejectsEmptyGameList() throws {
        let original = try fixturePack()
        let empty = ContentPack(
            schemaVersion: original.schemaVersion,
            locale: original.locale,
            games: [],
            ui: original.ui
        )

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(empty)
        }
    }

    @Test func validationRejectsAnswerMissingFromOptions() throws {
        let original = try fixturePack()
        let round = try #require(original.games.first?.levels.first?.rounds.first)
        guard case .choice(let payload) = round.payload else {
            Issue.record("Expected a choice payload")
            return
        }
        let broken = try pack(
            original,
            replacing: .choice(
                ChoicePayload(
                    options: payload.options,
                    correctOptionID: "missing-option",
                    optionLayout: payload.optionLayout
                )
            )
        )

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationAcceptsFiveChoiceOptions() throws {
        let original = try fixturePack()
        let round = try #require(original.games.first?.levels.first?.rounds.first)
        guard case .choice(let payload) = round.payload else {
            Issue.record("Expected a choice payload")
            return
        }
        let extraOptions = [
            ChoiceOption(id: "five", label: "5", art: nil, accessibilityLabel: nil),
            ChoiceOption(id: "six", label: "6", art: nil, accessibilityLabel: nil)
        ]
        let fiveOptions = try pack(
            original,
            replacing: .choice(
                ChoicePayload(
                    options: payload.options + extraOptions,
                    correctOptionID: payload.correctOptionID,
                    optionLayout: payload.optionLayout
                )
            )
        )

        try ContentValidation.validate(fiveOptions)

        let sixOptions = try pack(
            original,
            replacing: .choice(
                ChoicePayload(
                    options: payload.options + extraOptions + [
                        ChoiceOption(id: "seven", label: "7", art: nil, accessibilityLabel: nil)
                    ],
                    correctOptionID: payload.correctOptionID,
                    optionLayout: payload.optionLayout
                )
            )
        )

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(sixOptions)
        }
    }

    @Test func decodingRejectsMissingLocaleField() throws {
        let data = try fixtureData()
        var json = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
        json.removeValue(forKey: "locale")
        let stripped = try JSONSerialization.data(withJSONObject: json)

        #expect(throws: DecodingError.self) {
            _ = try JSONDecoder().decode(ContentPack.self, from: stripped)
        }
    }

    @Test func validationRejectsBlankLocale() throws {
        let original = try fixturePack()
        let broken = ContentPack(
            schemaVersion: original.schemaVersion,
            locale: "  ",
            games: original.games,
            ui: original.ui
        )

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationEnforcesExpectedCounts() throws {
        let pack = try fixturePack()

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(pack, expectations: ContentExpectations(games: 100))
        }
        #expect(throws: ContentError.self) {
            try ContentValidation.validate(pack, expectations: ContentExpectations(levels: 10))
        }
        #expect(throws: ContentError.self) {
            try ContentValidation.validate(pack, expectations: ContentExpectations(rounds: 3))
        }
    }

    @Test func validationRejectsUnknownSchemaVersion() throws {
        let original = try fixturePack()
        let broken = ContentPack(
            schemaVersion: 2,
            locale: original.locale,
            games: original.games,
            ui: original.ui
        )

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationRejectsMismatchedPayloadKind() throws {
        let original = try fixturePack()
        let round = try #require(original.games.first?.levels.first?.rounds.first)
        let broken = try pack(original, replacing: round.payload, gameKind: .sequence)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationAcceptsAMixedGameChoiceRound() throws {
        let original = try fixturePack()
        let round = try #require(original.games.first?.levels.first?.rounds.first)
        guard case .choice = round.payload else {
            Issue.record("Expected a choice payload")
            return
        }
        let mixed = try pack(original, replacing: round.payload, gameKind: .mixed)

        try ContentValidation.validate(mixed)
        #expect(mixed.games.first?.kind == .mixed)
    }

    @Test func validationAcceptsAMixedGameFillSequenceWithADecoy() throws {
        let original = try fixturePack()
        let payload = SequencePayload(
            items: [
                SequenceItem(id: "mon", label: "Monday", art: nil),
                SequenceItem(id: "wed", label: "Wednesday", art: nil),
                SequenceItem(id: "sun", label: "Sunday", art: nil)
            ],
            correctOrder: ["mon", "wed"],
            mode: .fill,
            slots: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
        )
        let mixed = try pack(
            original,
            replacing: .sequence(payload),
            gameKind: .mixed,
            scene: SceneSpec(
                layout: .itemRow,
                assetKey: nil,
                items: [
                    SceneItem(id: "board-day-mon", art: nil, label: "?", x: nil, y: nil, scale: nil),
                    SceneItem(id: "board-day-tue", art: nil, label: "Tuesday", x: nil, y: nil, scale: nil),
                    SceneItem(id: "board-day-wed", art: nil, label: "?", x: nil, y: nil, scale: nil)
                ],
                background: nil
            )
        )

        try ContentValidation.validate(mixed)
        #expect(mixed.games.first?.kind == .mixed)
        guard case .sequence(let round) = mixed.games.first?.levels.first?.rounds.first?.payload else {
            Issue.record("Expected a sequence payload")
            return
        }
        #expect(round.mode == .fill)
        #expect(round.items.count == 3)
        #expect(round.correctOrder == ["mon", "wed"])
    }

    @Test func validationAcceptsAFillSequenceWhoseOrderIsASubsetWithADecoy() throws {
        let original = try fixturePack()
        let payload = SequencePayload(
            items: [
                SequenceItem(id: "first", label: "First", art: nil),
                SequenceItem(id: "decoy", label: "Decoy", art: nil)
            ],
            correctOrder: ["first"],
            mode: .fill,
            slots: ["first", "second", "third"]
        )
        let built = try pack(
            original,
            replacing: .sequence(payload),
            gameKind: .sequence,
            scene: SceneSpec(
                layout: .itemRow,
                assetKey: nil,
                items: [
                    SceneItem(id: "blank-first", art: nil, label: "?", x: nil, y: nil, scale: nil),
                    SceneItem(id: "blank-second", art: nil, label: "Second", x: nil, y: nil, scale: nil)
                ],
                background: nil
            )
        )

        try ContentValidation.validate(built)
    }

    @Test func validationRejectsAFillSequenceWhoseBlankIsNotInTheTray() throws {
        let original = try fixturePack()
        let payload = SequencePayload(
            items: [SequenceItem(id: "first", label: "First", art: nil)],
            correctOrder: ["missing"],
            mode: .fill,
            slots: ["first", "second"]
        )
        let broken = try pack(original, replacing: .sequence(payload), gameKind: .sequence)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationRejectsAMixedGameWithASortRound() throws {
        let original = try fixturePack()
        let payload = SortPayload(
            items: [SortItem(id: "apple", label: "Apple", art: nil)],
            buckets: [SortBucket(id: "fruit", label: "Fruit", art: nil)],
            correctBucket: ["apple": "fruit"]
        )
        let broken = try pack(original, replacing: .sort(payload), gameKind: .mixed)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationRejectsSequenceOrderMissingAnItem() throws {
        let original = try fixturePack()
        let payload = SequencePayload(
            items: [
                SequenceItem(id: "first", label: "First", art: nil),
                SequenceItem(id: "second", label: "Second", art: nil)
            ],
            correctOrder: ["first"],
            mode: .order,
            slots: nil
        )
        let broken = try pack(original, replacing: .sequence(payload), gameKind: .sequence)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationRejectsSortItemMappedToUnknownBucket() throws {
        let original = try fixturePack()
        let payload = SortPayload(
            items: [SortItem(id: "apple", label: "Apple", art: nil)],
            buckets: [SortBucket(id: "fruit", label: "Fruit", art: nil)],
            correctBucket: ["apple": "vegetable"]
        )
        let broken = try pack(original, replacing: .sort(payload), gameKind: .sort)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationRejectsMemoryPairWithoutTwoCards() throws {
        let original = try fixturePack()
        let payload = MemoryPayload(
            cards: [MemoryCard(id: "one", pairID: "pair", label: "One", art: nil)],
            columns: 2,
            pairs: 1
        )
        let broken = try pack(original, replacing: .memory(payload), gameKind: .memory)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationRejectsJigsawPieceInUnknownSlot() throws {
        let original = try fixturePack()
        let payload = JigsawPayload(
            pieces: [
                JigsawPiece(id: "1", slotID: "a", art: ArtRef(key: "jigsaw.1")),
                JigsawPiece(id: "2", slotID: "b", art: ArtRef(key: "jigsaw.2")),
                JigsawPiece(id: "3", slotID: "c", art: ArtRef(key: "jigsaw.3")),
                JigsawPiece(id: "4", slotID: "unknown", art: ArtRef(key: "jigsaw.4"))
            ],
            board: JigsawBoard(columns: 2, rows: 2, slotIDs: ["a", "b", "c", "d"])
        )
        let broken = try pack(original, replacing: .jigsaw(payload), gameKind: .jigsaw)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validationRejectsSpellLettersThatDoNotSpellTheWord() throws {
        let original = try fixturePack()
        let payload = SpellPayload(
            word: "sole",
            letters: ["s", "o", "l", "a"],
            tray: ["s", "o", "l", "a", "e"]
        )
        let broken = try pack(original, replacing: .spell(payload), gameKind: .spell)

        #expect(throws: ContentError.self) {
            try ContentValidation.validate(broken)
        }
    }

    @Test func validateLocalesRequiresAllFourSupportedLocales() throws {
        let original = try fixturePack()
        let packs = Dictionary(uniqueKeysWithValues: ContentValidation.supportedLocales.map { locale in
            (
                locale,
                ContentPack(
                    schemaVersion: original.schemaVersion,
                    locale: locale,
                    games: original.games,
                    ui: original.ui
                )
            )
        })

        try ContentValidation.validateLocales(packs)

        var missingRomanian = packs
        missingRomanian.removeValue(forKey: "ro")
        #expect(throws: ContentError.self) {
            try ContentValidation.validateLocales(missingRomanian)
        }
    }

    @Test func packRoundTripsThroughJSON() throws {
        let pack = try fixturePack()
        let data = try JSONEncoder().encode(pack)
        let decoded = try JSONDecoder().decode(ContentPack.self, from: data)

        #expect(decoded == pack)
    }

    @Test func payloadEncodesKindAndPayloadEnvelope() throws {
        let data = try JSONEncoder().encode(try fixturePack())
        let root = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let games = try #require(root["games"] as? [[String: Any]])
        let levels = try #require(games.first?["levels"] as? [[String: Any]])
        let rounds = try #require(levels.first?["rounds"] as? [[String: Any]])
        let envelope = try #require(rounds.first?["payload"] as? [String: Any])

        #expect(envelope["kind"] as? String == "choice")
        let payload = try #require(envelope["payload"] as? [String: Any])
        #expect(payload["correctOptionID"] as? String == "three")
        #expect(payload["optionLayout"] as? String == "row")
        let options = try #require(payload["options"] as? [[String: Any]])
        #expect(options.count == 3)
        let hasThree = options.contains { $0["id"] as? String == "three" }
        #expect(hasThree)
    }

    @Test func sceneSpecEncodesLayoutAndArtRefs() throws {
        let data = try JSONEncoder().encode(try fixturePack())
        let root = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let games = try #require(root["games"] as? [[String: Any]])
        let levels = try #require(games.first?["levels"] as? [[String: Any]])
        let rounds = try #require(levels.first?["rounds"] as? [[String: Any]])
        let scene = try #require(rounds.first?["scene"] as? [String: Any])

        #expect(scene["layout"] as? String == "fruitGroup")
        #expect(scene["assetKey"] as? String == "scene.count-fruit.apples")
        #expect(scene["background"] as? String == "cream")
        let items = try #require(scene["items"] as? [[String: Any]])
        #expect(items.count == 3)
        let art = try #require(items.first?["art"] as? [String: Any])
        #expect(art["key"] as? String == "fruit.apple")
    }

    @Test func uiStringsEncodeAsValuesDictionary() throws {
        let data = try JSONEncoder().encode(try fixturePack())
        let root = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let ui = try #require(root["ui"] as? [String: Any])
        let values = try #require(ui["values"] as? [String: String])

        #expect(values["level"] == "Level")
        #expect(values["locked"] == "Locked")
    }

    @Test func sceneLayoutCasesMatchTheGeneratorContract() {
        #expect(SceneLayout.allCases.map(\.rawValue) == [
            "fruitGroup",
            "numberRow",
            "numberCard",
            "shapeGroup",
            "pattern",
            "memoryGrid",
            "jigsaw",
            "itemRow",
            "itemColumn",
            "path",
            "clock",
            "scale",
            "placeValue",
            "coin",
            "word",
            "wordParts",
            "letterCard",
            "wordPair",
            "wordOrPicture",
            "letterRow",
            "image"
        ])
    }

    @Test func catalogThrowsWhenTheLocalePackIsMissing() throws {
        let catalog = ContentCatalog(bundle: Bundle(for: FixtureBundleToken.self), subdirectory: "")

        do {
            _ = try catalog.pack(for: "zz")
            Issue.record("Expected a missing pack error")
        } catch let error as ContentError {
            #expect(error.localizedDescription.contains("zz"))
        }
    }
}

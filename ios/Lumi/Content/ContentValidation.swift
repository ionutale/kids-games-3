import Foundation

/// Counts the full content pack must satisfy. `nil` means "do not check".
///
/// Task 3 validates structure with the defaults; Task 10 passes the shared
/// `games`/`levels` expectations and asserts the per-game round counts in
/// `ContentCatalogTests` (2,869 rounds: three per level by default, `abc-order`
/// 3–5, and one for `memory` plus the three hygiene games).
struct ContentExpectations: Equatable {
    var games: Int? = nil
    var levels: Int? = nil
    var rounds: Int? = nil
}

enum ContentError: Error, Equatable {
    /// No `content.<locale>.json` exists in the bundle/subdirectory.
    case packNotFound(locale: String, subdirectory: String)
    /// The pack loaded but does not contain the requested game id.
    case gameNotFound(id: String, locale: String)
    /// The pack file exists but could not be read from disk.
    case unreadablePack(file: String, reason: String)
    /// The pack file could not be decoded or failed validation.
    case invalidPack(file: String, reason: String)
    /// A structural invariant of a pack was violated.
    case validation(String)
}

extension ContentError: LocalizedError {
    var errorDescription: String? {
        switch self {
        case let .packNotFound(locale, subdirectory):
            let location = subdirectory.isEmpty ? "the bundle root" : "'\(subdirectory)'"
            return "No content pack 'content.\(locale).json' found in \(location)."
        case let .gameNotFound(id, locale):
            return "Game '\(id)' is not present in the '\(locale)' content pack."
        case let .unreadablePack(file, reason):
            return "Could not read content pack '\(file)': \(reason)"
        case let .invalidPack(file, reason):
            return "Content pack '\(file)' is invalid: \(reason)"
        case let .validation(message):
            return "Content validation failed: \(message)"
        }
    }
}

/// Structural validation for a decoded content pack.
///
/// The checks here are about relationships inside the pack (answers exist, ids are
/// unique, refs are non-empty, payload kind matches game kind — except a `mixed`
/// game, whose rounds are `choice` or `sequence`). Expected counts are opt-in
/// through `ContentExpectations`, so a small fixture can use the defaults while
/// the shipped packs pass per-game counts or nil.
enum ContentValidation {
    static let supportedSchemaVersion = 1
    static let supportedLocales = ["en", "de", "it", "ro"]

    static func validate(_ pack: ContentPack, expectations: ContentExpectations = .init()) throws {
        guard pack.schemaVersion == supportedSchemaVersion else {
            throw failure("unsupported schemaVersion \(pack.schemaVersion); expected \(supportedSchemaVersion)")
        }
        try nonEmpty(pack.locale, "pack locale")
        try require(!pack.games.isEmpty, "pack '\(pack.locale)' has no games")

        if let expected = expectations.games {
            try require(
                pack.games.count == expected,
                "pack '\(pack.locale)' has \(pack.games.count) games; expected \(expected)"
            )
        }

        var gameIDs = Set<String>()
        for game in pack.games {
            try validate(game, expectations: expectations)
            try require(
                gameIDs.insert(game.id).inserted,
                "duplicate game id '\(game.id)'"
            )
        }
    }

    /// Checks that a catalog has exactly the four supported locales, each declaring
    /// its own locale, and that every pack is structurally valid.
    static func validateLocales(_ packs: [String: ContentPack]) throws {
        let expected = Set(supportedLocales)
        let found = Set(packs.keys)
        try require(
            found == expected,
            "expected content packs for \(supportedLocales.sorted()); found \(found.sorted())"
        )

        for (locale, pack) in packs {
            try require(pack.locale == locale, "pack keyed '\(locale)' declares locale '\(pack.locale)'")
            try validate(pack)
        }
    }

    // MARK: - Games, levels and rounds

    private static func validate(_ game: GameContent, expectations: ContentExpectations) throws {
        let context = "game '\(game.id)'"
        try nonEmpty(game.id, "game id")
        try nonEmpty(game.title, "\(context) title")
        try require(!game.levels.isEmpty, "\(context) has no levels")

        if let expected = expectations.levels {
            try require(
                game.levels.count == expected,
                "\(context) has \(game.levels.count) levels; expected \(expected)"
            )
        }

        var levelNumbers = Set<Int>()
        for level in game.levels {
            try validate(level, in: game, expectations: expectations)
            try require(
                levelNumbers.insert(level.level).inserted,
                "\(context) has duplicate level \(level.level)"
            )
        }
    }

    private static func validate(
        _ level: LevelContent,
        in game: GameContent,
        expectations: ContentExpectations
    ) throws {
        let context = "game '\(game.id)' level \(level.level)"
        try require(level.level >= 1, "\(context) has an invalid level number")
        try require(!level.rounds.isEmpty, "\(context) has no rounds")

        if let expected = expectations.rounds {
            try require(
                level.rounds.count == expected,
                "\(context) has \(level.rounds.count) rounds; expected \(expected)"
            )
        }

        var roundIDs = Set<String>()
        for round in level.rounds {
            try validate(round, in: game, level: level)
            try require(
                roundIDs.insert(round.id).inserted,
                "\(context) has duplicate round id '\(round.id)'"
            )
        }
    }

    private static func validate(_ round: RoundContent, in game: GameContent, level: LevelContent) throws {
        let context = "round '\(round.id)'"
        try nonEmpty(round.id, "round id")
        try nonEmpty(round.prompt, "\(context) prompt")
        try nonEmpty(round.voiceKey, "\(context) voiceKey")

        if let hint = round.hint {
            try nonEmpty(hint.text, "\(context) hint text")
            if let voiceKey = hint.voiceKey {
                try nonEmpty(voiceKey, "\(context) hint voiceKey")
            }
        }

        try validate(round.scene, context: context)
        if game.kind == .mixed {
            try require(
                round.payload.kind == .choice || round.payload.kind == .sequence,
                "\(context) mixed game payload kind '\(round.payload.kind.rawValue)' must be choice or sequence"
            )
        } else {
            try require(
                round.payload.kind == game.kind,
                "\(context) payload kind '\(round.payload.kind.rawValue)' does not match game kind '\(game.kind.rawValue)'"
            )
        }

        switch round.payload {
        case .choice(let payload):
            try validate(payload, context: context)
        case .sequence(let payload):
            try validate(payload, scene: round.scene, context: context)
        case .sort(let payload):
            try validate(payload, context: context)
        case .memory(let payload):
            try validate(payload, context: context)
        case .jigsaw(let payload):
            try validate(payload, context: context)
        case .spell(let payload):
            try validate(payload, context: context)
        }
    }

    // MARK: - Scenes

    private static func validate(_ scene: SceneSpec, context: String) throws {
        if let assetKey = scene.assetKey {
            try nonEmpty(assetKey, "\(context) scene assetKey")
        }
        if let background = scene.background {
            try nonEmpty(background, "\(context) scene background")
        }

        var itemIDs = Set<String>()
        for item in scene.items {
            try nonEmpty(item.id, "\(context) scene item id")
            try require(
                itemIDs.insert(item.id).inserted,
                "\(context) has duplicate scene item id '\(item.id)'"
            )
            if let art = item.art {
                try nonEmpty(art.key, "\(context) scene item '\(item.id)' art key")
            }
            if let label = item.label {
                try nonEmpty(label, "\(context) scene item '\(item.id)' label")
            }
            for (name, value) in [("x", item.x), ("y", item.y), ("scale", item.scale)] {
                if let value {
                    try require(value.isFinite, "\(context) scene item '\(item.id)' \(name) must be finite")
                }
            }
        }
    }

    // MARK: - Payloads

    private static func validate(_ payload: ChoicePayload, context: String) throws {
        try require(
            (2...5).contains(payload.options.count),
            "\(context) has \(payload.options.count) options; expected 2 to 5"
        )

        var optionIDs = Set<String>()
        for option in payload.options {
            try nonEmpty(option.id, "\(context) option id")
            try require(
                optionIDs.insert(option.id).inserted,
                "\(context) has duplicate option id '\(option.id)'"
            )
            try require(
                option.label != nil || option.art != nil,
                "\(context) option '\(option.id)' needs a label or art"
            )
            if let label = option.label {
                try nonEmpty(label, "\(context) option '\(option.id)' label")
            }
            if let art = option.art {
                try nonEmpty(art.key, "\(context) option '\(option.id)' art key")
            }
            if let accessibilityLabel = option.accessibilityLabel {
                try nonEmpty(accessibilityLabel, "\(context) option '\(option.id)' accessibilityLabel")
            }
        }

        try require(
            optionIDs.contains(payload.correctOptionID),
            "\(context) correctOptionID '\(payload.correctOptionID)' is missing from its options"
        )
    }

    private static func validate(_ payload: SequencePayload, scene: SceneSpec, context: String) throws {
        try require(!payload.items.isEmpty, "\(context) has no sequence items")

        var itemIDs = Set<String>()
        for item in payload.items {
            try nonEmpty(item.id, "\(context) sequence item id")
            try require(
                itemIDs.insert(item.id).inserted,
                "\(context) has duplicate sequence item id '\(item.id)'"
            )
            try require(
                item.label != nil || item.art != nil,
                "\(context) sequence item '\(item.id)' needs a label or art"
            )
            if let label = item.label {
                try nonEmpty(label, "\(context) sequence item '\(item.id)' label")
            }
            if let art = item.art {
                try nonEmpty(art.key, "\(context) sequence item '\(item.id)' art key")
            }
        }

        try require(!payload.correctOrder.isEmpty, "\(context) has an empty correctOrder")
        try require(
            Set(payload.correctOrder).count == payload.correctOrder.count,
            "\(context) correctOrder contains duplicate ids"
        )

        switch payload.mode {
        case .order:
            for id in payload.correctOrder {
                try require(itemIDs.contains(id), "\(context) correctOrder references unknown item '\(id)'")
            }
            try require(
                Set(payload.correctOrder) == itemIDs,
                "\(context) correctOrder must contain every sequence item exactly once"
            )

            if let slots = payload.slots {
                for slot in slots {
                    if let slot {
                        try require(itemIDs.contains(slot), "\(context) slot references unknown item '\(slot)'")
                    }
                }
            }
        case .fill:
            // A fill tray starts with the blanks and may carry one decoy, so
            // `correctOrder` is only a subset of `items`; the board lives in
            // `slots` and may name fixed positions that are not tray items.
            for id in payload.correctOrder {
                try require(itemIDs.contains(id), "\(context) correctOrder references unknown item '\(id)'")
            }

            guard let slots = payload.slots else {
                throw failure("\(context) fill sequence needs board slots")
            }
            try require(!slots.isEmpty, "\(context) fill sequence has an empty board")

            var slotIDs = Set<String>()
            for slot in slots {
                guard let slot else {
                    throw failure("\(context) fill sequence board has an empty position")
                }
                try nonEmpty(slot, "\(context) fill sequence board slot id")
                try require(
                    slotIDs.insert(slot).inserted,
                    "\(context) fill sequence board has duplicate slot '\(slot)'"
                )
            }
            for id in payload.correctOrder {
                try require(slotIDs.contains(id), "\(context) blank '\(id)' is not on the board")
            }

            // The native fill engine pairs the scene's `?` items with
            // `correctOrder` in board order. Catch a mismatched generated board
            // at load time with a readable error instead of a session crash.
            let questionItems = scene.items.filter { $0.label == "?" }
            try require(
                questionItems.count == payload.correctOrder.count,
                """
                \(context) has \(questionItems.count) '?' scene items but \
                \(payload.correctOrder.count) expected fill items
                """
            )

            for (item, expected) in zip(questionItems, payload.correctOrder) {
                let prefix = item.id.split(separator: "-").dropLast().joined(separator: "-")
                let expectedSlotID = prefix.isEmpty ? expected : "\(prefix)-\(expected)"
                try require(
                    item.id == expectedSlotID,
                    """
                    \(context) '?' scene item '\(item.id)' must be \
                    '\(expectedSlotID)' for expected item '\(expected)'
                    """
                )
            }
        }
    }

    private static func validate(_ payload: SortPayload, context: String) throws {
        try require(!payload.items.isEmpty, "\(context) has no sort items")
        try require(!payload.buckets.isEmpty, "\(context) has no sort buckets")

        var itemIDs = Set<String>()
        for item in payload.items {
            try nonEmpty(item.id, "\(context) sort item id")
            try require(
                itemIDs.insert(item.id).inserted,
                "\(context) has duplicate sort item id '\(item.id)'"
            )
            try require(
                item.label != nil || item.art != nil,
                "\(context) sort item '\(item.id)' needs a label or art"
            )
            if let label = item.label {
                try nonEmpty(label, "\(context) sort item '\(item.id)' label")
            }
            if let accessibilityLabel = item.accessibilityLabel {
                try nonEmpty(
                    accessibilityLabel,
                    "\(context) sort item '\(item.id)' accessibilityLabel"
                )
            }
            if let art = item.art {
                try nonEmpty(art.key, "\(context) sort item '\(item.id)' art key")
            }
        }

        var bucketIDs = Set<String>()
        for bucket in payload.buckets {
            try nonEmpty(bucket.id, "\(context) sort bucket id")
            try require(
                bucketIDs.insert(bucket.id).inserted,
                "\(context) has duplicate sort bucket id '\(bucket.id)'"
            )
            try require(
                bucket.label != nil || bucket.art != nil,
                "\(context) sort bucket '\(bucket.id)' needs a label or art"
            )
            if let label = bucket.label {
                try nonEmpty(label, "\(context) sort bucket '\(bucket.id)' label")
            }
            if let art = bucket.art {
                try nonEmpty(art.key, "\(context) sort bucket '\(bucket.id)' art key")
            }
        }

        try require(
            Set(payload.correctBucket.keys) == itemIDs,
            "\(context) correctBucket must map every sort item to a bucket"
        )
        for (itemID, bucketID) in payload.correctBucket {
            try require(
                bucketIDs.contains(bucketID),
                "\(context) correctBucket maps '\(itemID)' to unknown bucket '\(bucketID)'"
            )
        }
    }

    private static func validate(_ payload: MemoryPayload, context: String) throws {
        try require(!payload.cards.isEmpty, "\(context) has no memory cards")
        try require(payload.columns >= 1, "\(context) memory columns must be positive")
        try require(payload.pairs >= 1, "\(context) memory pairs must be positive")
        try require(
            payload.cards.count == payload.pairs * 2,
            "\(context) has \(payload.cards.count) cards for \(payload.pairs) pairs"
        )

        var cardIDs = Set<String>()
        var pairCounts: [String: Int] = [:]
        for card in payload.cards {
            try nonEmpty(card.id, "\(context) memory card id")
            try require(
                cardIDs.insert(card.id).inserted,
                "\(context) has duplicate memory card id '\(card.id)'"
            )
            try nonEmpty(card.pairID, "\(context) memory card '\(card.id)' pairID")
            try require(
                card.label != nil || card.art != nil,
                "\(context) memory card '\(card.id)' needs a label or art"
            )
            if let art = card.art {
                try nonEmpty(art.key, "\(context) memory card '\(card.id)' art key")
            }
            pairCounts[card.pairID, default: 0] += 1
        }

        try require(
            pairCounts.count == payload.pairs,
            "\(context) declares \(payload.pairs) pairs but carries \(pairCounts.count) pair ids"
        )
        for (pairID, count) in pairCounts {
            try require(count == 2, "\(context) memory pair '\(pairID)' has \(count) cards; expected 2")
        }
    }

    private static func validate(_ payload: JigsawPayload, context: String) throws {
        try require(!payload.pieces.isEmpty, "\(context) has no jigsaw pieces")
        try require(payload.board.columns >= 1, "\(context) jigsaw columns must be positive")
        try require(payload.board.rows >= 1, "\(context) jigsaw rows must be positive")

        var slotIDs = Set<String>()
        for slotID in payload.board.slotIDs {
            try nonEmpty(slotID, "\(context) jigsaw slot id")
            try require(
                slotIDs.insert(slotID).inserted,
                "\(context) has duplicate jigsaw slot id '\(slotID)'"
            )
        }
        try require(
            slotIDs.count == payload.board.columns * payload.board.rows,
            "\(context) board has \(slotIDs.count) slots for a \(payload.board.columns)x\(payload.board.rows) grid"
        )

        var pieceIDs = Set<String>()
        var placedSlots = Set<String>()
        for piece in payload.pieces {
            try nonEmpty(piece.id, "\(context) jigsaw piece id")
            try require(
                pieceIDs.insert(piece.id).inserted,
                "\(context) has duplicate jigsaw piece id '\(piece.id)'"
            )
            try require(
                slotIDs.contains(piece.slotID),
                "\(context) jigsaw piece '\(piece.id)' targets unknown slot '\(piece.slotID)'"
            )
            try require(
                placedSlots.insert(piece.slotID).inserted,
                "\(context) has multiple jigsaw pieces for slot '\(piece.slotID)'"
            )
            if let art = piece.art {
                try nonEmpty(art.key, "\(context) jigsaw piece '\(piece.id)' art key")
            }
        }
        try require(
            payload.pieces.count == slotIDs.count,
            "\(context) has \(payload.pieces.count) pieces for \(slotIDs.count) slots"
        )
    }

    private static func validate(_ payload: SpellPayload, context: String) throws {
        try nonEmpty(payload.word, "\(context) spell word")
        try require(!payload.letters.isEmpty, "\(context) has no spell letters")
        try require(!payload.tray.isEmpty, "\(context) has no spell tray")

        for letter in payload.letters {
            try nonEmpty(letter, "\(context) spell letter")
        }
        for letter in payload.tray {
            try nonEmpty(letter, "\(context) spell tray letter")
        }

        try require(
            payload.letters.joined().lowercased() == payload.word.lowercased(),
            "\(context) spell letters '\(payload.letters.joined())' do not spell '\(payload.word)'"
        )

        let held = letterCounts(payload.tray)
        for (letter, needed) in letterCounts(payload.letters) {
            try require(
                (held[letter] ?? 0) >= needed,
                "\(context) spell tray is missing '\(letter)' for '\(payload.word)'"
            )
        }
    }

    // MARK: - Helpers

    private static func letterCounts(_ values: [String]) -> [String: Int] {
        values.reduce(into: [:]) { counts, value in
            counts[value.lowercased(), default: 0] += 1
        }
    }

    private static func require(_ condition: Bool, _ message: @autoclosure () -> String) throws {
        guard condition else {
            throw failure(message())
        }
    }

    private static func nonEmpty(_ value: String, _ label: String) throws {
        try require(
            !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
            "\(label) must not be empty"
        )
    }

    private static func failure(_ message: String) -> ContentError {
        .validation(message)
    }
}

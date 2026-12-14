import Foundation

enum OptionLayout: String, Codable {
    case row
    case grid
    case column
}

struct ChoiceOption: Codable, Identifiable, Equatable {
    let id: String
    let label: String?
    let art: ArtRef?
    let accessibilityLabel: String?
}

struct ChoicePayload: Codable, Equatable {
    let options: [ChoiceOption]
    let correctOptionID: String
    let optionLayout: OptionLayout
}

enum SequenceMode: String, Codable {
    case order
    case fill
}

struct SequenceItem: Codable, Identifiable, Equatable {
    let id: String
    let label: String?
    let art: ArtRef?
}

struct SequencePayload: Codable, Equatable {
    let items: [SequenceItem]
    let correctOrder: [String]
    let mode: SequenceMode
    let slots: [String?]?
}

struct SortItem: Codable, Identifiable, Equatable {
    let id: String
    let label: String?
    let art: ArtRef?
    /// The spoken name of a picture-only sort item (`blue`, `Apple`, ...). It is
    /// never printed; `label` is the visible text when the content intends one.
    let accessibilityLabel: String?

    init(
        id: String,
        label: String?,
        art: ArtRef?,
        accessibilityLabel: String? = nil
    ) {
        self.id = id
        self.label = label
        self.art = art
        self.accessibilityLabel = accessibilityLabel
    }
}

struct SortBucket: Codable, Identifiable, Equatable {
    let id: String
    let label: String?
    let art: ArtRef?
}

struct SortPayload: Codable, Equatable {
    let items: [SortItem]
    let buckets: [SortBucket]
    let correctBucket: [String: String]
}

struct MemoryCard: Codable, Identifiable, Equatable {
    let id: String
    let pairID: String
    let label: String?
    let art: ArtRef?
}

struct MemoryPayload: Codable, Equatable {
    let cards: [MemoryCard]
    let columns: Int
    let pairs: Int
}

struct JigsawPiece: Codable, Identifiable, Equatable {
    let id: String
    let slotID: String
    let art: ArtRef?
}

struct JigsawBoard: Codable, Equatable {
    let columns: Int
    let rows: Int
    let slotIDs: [String]
}

struct JigsawPayload: Codable, Equatable {
    let pieces: [JigsawPiece]
    let board: JigsawBoard
}

struct SpellPayload: Codable, Equatable {
    let word: String
    let letters: [String]
    let tray: [String]
}

/// The answer-bearing half of a round, tagged by kind.
///
/// Wire shape (the contract the web generator must emit):
///
/// ```json
/// { "kind": "choice", "payload": { "options": [], "correctOptionID": "three", "optionLayout": "row" } }
/// ```
///
/// `kind` is one of `choice`, `sequence`, `sort`, `memory`, `jigsaw`, `spell`.
/// `mixed` is a game kind only: a single round is never mixed.
enum RoundPayload: Codable, Equatable {
    case choice(ChoicePayload)
    case sequence(SequencePayload)
    case sort(SortPayload)
    case memory(MemoryPayload)
    case jigsaw(JigsawPayload)
    case spell(SpellPayload)

    var kind: GameKind {
        switch self {
        case .choice: .choice
        case .sequence: .sequence
        case .sort: .sort
        case .memory: .memory
        case .jigsaw: .jigsaw
        case .spell: .spell
        }
    }

    private enum CodingKeys: String, CodingKey {
        case kind
        case payload
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let kind = try container.decode(GameKind.self, forKey: .kind)

        switch kind {
        case .choice:
            self = .choice(try container.decode(ChoicePayload.self, forKey: .payload))
        case .sequence:
            self = .sequence(try container.decode(SequencePayload.self, forKey: .payload))
        case .sort:
            self = .sort(try container.decode(SortPayload.self, forKey: .payload))
        case .memory:
            self = .memory(try container.decode(MemoryPayload.self, forKey: .payload))
        case .jigsaw:
            self = .jigsaw(try container.decode(JigsawPayload.self, forKey: .payload))
        case .spell:
            self = .spell(try container.decode(SpellPayload.self, forKey: .payload))
        case .mixed:
            throw DecodingError.dataCorruptedError(
                forKey: .kind,
                in: container,
                debugDescription: "A round payload cannot be 'mixed'; use choice or sequence."
            )
        }
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(kind, forKey: .kind)

        switch self {
        case .choice(let payload):
            try container.encode(payload, forKey: .payload)
        case .sequence(let payload):
            try container.encode(payload, forKey: .payload)
        case .sort(let payload):
            try container.encode(payload, forKey: .payload)
        case .memory(let payload):
            try container.encode(payload, forKey: .payload)
        case .jigsaw(let payload):
            try container.encode(payload, forKey: .payload)
        case .spell(let payload):
            try container.encode(payload, forKey: .payload)
        }
    }
}

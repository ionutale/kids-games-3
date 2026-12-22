import Foundation

enum Area: String, Codable, CaseIterable {
    case numbers
    case letters
    case logic
    case world
    case daily
}

enum GameKind: String, Codable {
    case choice
    case sequence
    case sort
    case memory
    case jigsaw
    case spell
    /// A game whose levels switch between payload kinds. `days-week` and `months`
    /// ask a choice in levels 1–5 and fill a board in levels 6–10, so the round
    /// payload — not the game — decides which engine runs.
    case mixed
}

/// One of the 98 games: identity, area, free/unlocked state and all ten levels.
struct GameContent: Codable, Identifiable, Equatable {
    let id: String
    let area: Area
    let isFree: Bool
    let title: String
    let kind: GameKind
    let levels: [LevelContent]
    /// Redesigned persistent helper line shown under the prompt (the web
    /// page's helper pill). Nil for games without the redesigned helper copy.
    let helper: String?
    /// Redesigned spoken/written `? Help` box copy (stage one on the web).
    let help: String?

    init(
        id: String,
        area: Area,
        isFree: Bool,
        title: String,
        kind: GameKind,
        levels: [LevelContent],
        helper: String? = nil,
        help: String? = nil
    ) {
        self.id = id
        self.area = area
        self.isFree = isFree
        self.title = title
        self.kind = kind
        self.levels = levels
        self.helper = helper
        self.help = help
    }
}

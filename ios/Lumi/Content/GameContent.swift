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

/// One of the 101 games: identity, area, free/unlocked state and all ten levels.
struct GameContent: Codable, Identifiable, Equatable {
    let id: String
    let area: Area
    let isFree: Bool
    let title: String
    let kind: GameKind
    let levels: [LevelContent]
}

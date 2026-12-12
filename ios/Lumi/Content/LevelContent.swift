import Foundation

/// A numbered level inside a game. The full pack matches the web's per-game
/// counts: three rounds by default, `abc-order` 3–5, and one round for `memory`
/// and the three hygiene games (2,959 rounds across the 101 games).
struct LevelContent: Codable, Equatable {
    let level: Int
    let rounds: [RoundContent]
}

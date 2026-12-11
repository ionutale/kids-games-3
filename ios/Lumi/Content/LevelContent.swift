import Foundation

/// A numbered level inside a game; every level is three rounds in the full pack.
struct LevelContent: Codable, Equatable {
    let level: Int
    let rounds: [RoundContent]
}

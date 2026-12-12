import Foundation

/// One child's local progress. Mirrors the web `Progress` but keyed by `String`
/// because game ids are content-driven, not a closed enum on the native side.
///
/// Decoding is forgiving: a missing or mistyped key falls back to the default
/// instead of failing the whole file, so an older or truncated save still opens
/// the game with something playable.
struct Progress: Codable, Equatable {
    /// Bumped when the on-disk shape changes. `load` accepts any version and
    /// re-saves at the current one.
    static let currentVersion = 1

    /// How many recent games `lastPlayed` retains.
    static let recentGameLimit = 3

    /// The highest level number a game can clear.
    static let maximumLevel = 10

    var version: Int
    var cleared: [String: Int]
    var lastPlayed: [String: Date]
    var muted: Bool
    var languageOverride: String?

    init(
        version: Int = Progress.currentVersion,
        cleared: [String: Int] = [:],
        lastPlayed: [String: Date] = [:],
        muted: Bool = false,
        languageOverride: String? = nil
    ) {
        self.version = version
        self.cleared = cleared
        self.lastPlayed = lastPlayed
        self.muted = muted
        self.languageOverride = languageOverride
    }

    private enum CodingKeys: String, CodingKey {
        case version
        case cleared
        case lastPlayed
        case muted
        case languageOverride
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        version = try container.decodeIfPresent(Int.self, forKey: .version) ?? Self.currentVersion
        cleared = try container.decodeIfPresent([String: Int].self, forKey: .cleared) ?? [:]
        lastPlayed = try container.decodeIfPresent([String: Date].self, forKey: .lastPlayed) ?? [:]
        muted = try container.decodeIfPresent(Bool.self, forKey: .muted) ?? false
        languageOverride = try container.decodeIfPresent(String.self, forKey: .languageOverride)
    }

    // MARK: - Levels

    /// The number of cleared levels for a game; unknown games start at zero.
    func clearedLevels(for gameID: String) -> Int {
        cleared[gameID] ?? 0
    }

    /// The spec's open rule: level 1 is always open, and every cleared level
    /// opens exactly the next one.
    func isLevelOpen(_ level: Int, gameID: String) -> Bool {
        level >= 1 && level <= clearedLevels(for: gameID) + 1
    }

    /// Records a completed level, keeping the maximum and clamping to the ten
    /// shipped levels. Clearing an earlier level never lowers progress.
    @discardableResult
    mutating func markCleared(gameID: String, level: Int) -> Int {
        let next = max(clearedLevels(for: gameID), level)
        let clamped = min(Self.maximumLevel, max(0, next))
        cleared[gameID] = clamped
        return clamped
    }

    // MARK: - Recency

    /// Marks a game as played now and trims the list to the three most recent
    /// games, dropping the oldest entries.
    mutating func recordPlayed(_ gameID: String, at date: Date = Date()) {
        lastPlayed[gameID] = date
        trimRecentGames()
    }

    /// Caps `lastPlayed` at the three most recent games, dropping the oldest.
    /// The store also calls this before every write so an older save with more
    /// entries cannot survive a round-trip.
    mutating func trimRecentGames() {
        guard lastPlayed.count > Self.recentGameLimit else { return }

        let kept = lastPlayed
            .sorted { lhs, rhs in
                if lhs.value == rhs.value {
                    return lhs.key < rhs.key
                }
                return lhs.value > rhs.value
            }
            .prefix(Self.recentGameLimit)

        lastPlayed = Dictionary(uniqueKeysWithValues: kept.map { ($0.key, $0.value) })
    }
}

import Foundation

/// Localised UI copy shipped inside a content pack.
///
/// Wire shape: `"ui": { "values": { "level": "Livello", ... } }`.
/// Missing keys fall back to the key itself so a stale translation degrades to a
/// readable token instead of crashing.
struct UIStrings: Codable, Equatable {
    let values: [String: String]

    subscript(key: String) -> String {
        values[key] ?? key
    }
}

/// One locale's complete, self-contained content: schema version, locale, every
/// game and the UI strings the app needs while playing.
struct ContentPack: Codable, Equatable {
    let schemaVersion: Int
    let locale: String
    let games: [GameContent]
    let ui: UIStrings
}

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

    /// Fills the pack's `{n}` placeholder in one template.
    ///
    /// The generated packs keep `level` and `lockedDetail` as templates
    /// (`"Level {n}"`); the shell formats the number instead of hardcoding it.
    /// A missing key falls back to the key, exactly like the subscript.
    func formatted(_ key: String, n: Int) -> String {
        self[key].replacingOccurrences(of: "{n}", with: String(n))
    }

    /// The localized level title, for example `Level 4`.
    func level(_ number: Int) -> String {
        formatted("level", n: number)
    }

    /// The localized reason the next level is locked, for example
    /// `Finish level 4 first.`
    func lockedDetail(level number: Int) -> String {
        formatted("lockedDetail", n: number)
    }
}

/// One locale's complete, self-contained content: schema version, locale, every
/// game and the UI strings the app needs while playing.
struct ContentPack: Codable, Equatable {
    let schemaVersion: Int
    let locale: String
    let games: [GameContent]
    let ui: UIStrings

    /// Marks the named paid games free. Only the DEBUG `-homeFixture` uses this
    /// so a UI test can open a paid game's engine without a StoreKit purchase;
    /// the shipped app always reads the pack's own `isFree` values.
    #if DEBUG
    func unlockingGames(_ ids: Set<String>) -> ContentPack {
        guard games.contains(where: { ids.contains($0.id) }) else { return self }

        return ContentPack(
            schemaVersion: schemaVersion,
            locale: locale,
            games: games.map { game in
                guard ids.contains(game.id) else { return game }
                return GameContent(
                    id: game.id,
                    area: game.area,
                    isFree: true,
                    title: game.title,
                    kind: game.kind,
                    levels: game.levels
                )
            },
            ui: ui
        )
    }
    #endif
}

import Foundation

/// Loads generated content packs from a bundle.
///
/// Packs live at `<subdirectory>/content.<locale>.json` inside `bundle`; the app
/// uses the default `Content` directory and the main bundle, while tests can
/// inject the test bundle and a different subdirectory.
struct ContentCatalog {
    private let bundle: Bundle
    private let subdirectory: String
    #if DEBUG
    /// DEBUG fixture seam: paid games a UI test may open without StoreKit.
    private let unlockedGameIDs: Set<String>

    init(
        bundle: Bundle = .main,
        subdirectory: String = "Content",
        unlockedGameIDs: Set<String> = []
    ) {
        self.bundle = bundle
        self.subdirectory = subdirectory
        self.unlockedGameIDs = unlockedGameIDs
    }
    #else
    init(bundle: Bundle = .main, subdirectory: String = "Content") {
        self.bundle = bundle
        self.subdirectory = subdirectory
    }
    #endif

    /// Loads and structurally validates one locale's pack.
    ///
    /// A missing file, malformed JSON, locale mismatch or failed validation throws
    /// a descriptive `ContentError`; this never falls back to another locale.
    func pack(for locale: String) throws -> ContentPack {
        let locale = locale.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !locale.isEmpty else {
            throw ContentError.packNotFound(locale: locale, subdirectory: subdirectory)
        }

        let directory = subdirectory.isEmpty ? nil : subdirectory
        guard let url = bundle.url(
            forResource: "content.\(locale)",
            withExtension: "json",
            subdirectory: directory
        ) else {
            throw ContentError.packNotFound(locale: locale, subdirectory: subdirectory)
        }

        let data: Data
        do {
            data = try Data(contentsOf: url)
        } catch {
            throw ContentError.unreadablePack(file: url.lastPathComponent, reason: error.localizedDescription)
        }

        let pack: ContentPack
        do {
            pack = try JSONDecoder().decode(ContentPack.self, from: data)
        } catch {
            throw ContentError.invalidPack(file: url.lastPathComponent, reason: String(describing: error))
        }

        guard pack.locale == locale else {
            throw ContentError.invalidPack(
                file: url.lastPathComponent,
                reason: "pack declares locale '\(pack.locale)' but was loaded for '\(locale)'"
            )
        }

        do {
            try ContentValidation.validate(pack)
        } catch let error as ContentError {
            throw ContentError.invalidPack(file: url.lastPathComponent, reason: error.localizedDescription)
        }

        #if DEBUG
        guard !unlockedGameIDs.isEmpty else { return pack }
        return pack.unlockingGames(unlockedGameIDs)
        #else
        return pack
        #endif
    }

    /// Looks up one game by id inside a locale's pack.
    func game(id: String, locale: String) throws -> GameContent {
        let pack = try pack(for: locale)
        guard let game = pack.games.first(where: { $0.id == id }) else {
            throw ContentError.gameNotFound(id: id, locale: locale)
        }
        return game
    }
}

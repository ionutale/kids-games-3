import Foundation

/// The generated four-language voice manifest shipped in `Content/voice.json`.
///
/// Each entry maps a stable content key to one locale and one m4a in the app
/// bundle. Identical text inside a locale shares a clip, so two keys may point
/// at the same file; the manifest never falls back to another locale.
struct VoiceManifest: Decodable, Equatable, Sendable {
    struct Entry: Decodable, Equatable, Sendable {
        let key: String
        let locale: String
        let text: String
        /// Path relative to the app bundle's resource root, e.g. `Voice/it/<hash>.m4a`.
        let file: String
    }

    static let supportedSchemaVersion = 1
    static let supportedLocales = ["it", "ro", "en", "de"]
    static let defaultLocale: String = {
        let code = Locale.current.language.languageCode?.identifier ?? "en"
        return supportedLocales.contains(code) ? code : "en"
    }()

    let schemaVersion: Int
    let entries: [Entry]
    private let index: [String: Entry]

    private enum CodingKeys: String, CodingKey {
        case schemaVersion
        case entries
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let schemaVersion = try container.decode(Int.self, forKey: .schemaVersion)
        let entries = try container.decode([Entry].self, forKey: .entries)
        self.init(schemaVersion: schemaVersion, entries: entries)
    }

    init(schemaVersion: Int, entries: [Entry]) {
        self.schemaVersion = schemaVersion
        self.entries = entries
        var index: [String: Entry] = [:]
        index.reserveCapacity(entries.count)
        for entry in entries {
            index[Self.indexKey(key: entry.key, locale: entry.locale)] = entry
        }
        self.index = index
    }

    /// Decodes a manifest and rejects an unsupported schema or an empty file.
    init(data: Data) throws {
        let decoded = try JSONDecoder().decode(VoiceManifest.self, from: data)
        guard decoded.schemaVersion == Self.supportedSchemaVersion else {
            throw VoiceManifestError.unsupportedSchema(decoded.schemaVersion)
        }
        guard !decoded.entries.isEmpty else {
            throw VoiceManifestError.empty
        }
        self = decoded
    }

    /// Loads `voice.json` from `<subdirectory>` in `bundle`.
    static func load(bundle: Bundle = .main, subdirectory: String = "Content") throws -> VoiceManifest {
        let directory = subdirectory.isEmpty ? nil : subdirectory
        guard
            let url = bundle.url(
                forResource: "voice",
                withExtension: "json",
                subdirectory: directory
            )
        else {
            throw VoiceManifestError.notFound(subdirectory: subdirectory)
        }

        let data: Data
        do {
            data = try Data(contentsOf: url)
        } catch {
            throw VoiceManifestError.unreadable(
                file: url.lastPathComponent,
                reason: error.localizedDescription
            )
        }

        do {
            return try VoiceManifest(data: data)
        } catch let error as VoiceManifestError {
            throw error
        } catch {
            throw VoiceManifestError.invalid(
                file: url.lastPathComponent,
                reason: String(describing: error)
            )
        }
    }

    /// The keys with a clip in `locale`, in manifest order and without duplicates.
    func keys(for locale: String) -> [String] {
        var seen = Set<String>()
        var keys: [String] = []
        for entry in entries where entry.locale == locale && !seen.contains(entry.key) {
            seen.insert(entry.key)
            keys.append(entry.key)
        }
        return keys
    }

    /// The locales present in the manifest, in first-seen order.
    var locales: [String] {
        var seen = Set<String>()
        var locales: [String] = []
        for entry in entries where !seen.contains(entry.locale) {
            seen.insert(entry.locale)
            locales.append(entry.locale)
        }
        return locales
    }

    /// One entry for `key` in `locale`; nil when that language has no clip.
    func entry(key: String, locale: String) -> Entry? {
        index[Self.indexKey(key: key, locale: locale)]
    }

    /// The clip's URL inside the app bundle (or any injected resource root).
    func fileURL(for entry: Entry, bundle: Bundle = .main) -> URL? {
        guard let root = bundle.resourceURL else { return nil }
        return root.appendingPathComponent(entry.file)
    }

    private static func indexKey(key: String, locale: String) -> String {
        "\(locale)\u{0}\(key)"
    }
}

enum VoiceManifestError: Error, Equatable {
    case notFound(subdirectory: String)
    case unreadable(file: String, reason: String)
    case invalid(file: String, reason: String)
    case unsupportedSchema(Int)
    case empty
}

extension VoiceManifestError: LocalizedError {
    var errorDescription: String? {
        switch self {
        case let .notFound(subdirectory):
            return "No voice manifest 'voice.json' found in '\(subdirectory)'."
        case let .unreadable(file, reason):
            return "Could not read voice manifest '\(file)': \(reason)"
        case let .invalid(file, reason):
            return "Voice manifest '\(file)' is invalid: \(reason)"
        case let .unsupportedSchema(version):
            return "Unsupported voice manifest schemaVersion \(version)."
        case .empty:
            return "Voice manifest has no entries."
        }
    }
}

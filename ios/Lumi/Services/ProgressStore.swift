import Foundation

/// Reads and writes `Progress` as one JSON file in Application Support.
///
/// The directory or file URL can be injected so unit tests never touch the real
/// Application Support container. A missing or corrupt file loads defaults;
/// writes go through a temporary file and an atomic replace so a crash can
/// never leave a half-written save behind.
struct ProgressStore {
    static let directoryName = "Lumi"
    static let fileName = "progress.json"

    /// The absolute file the app reads and writes by default.
    let fileURL: URL

    private let fileManager: FileManager

    /// Creates a store that writes `progress.json` inside `directory`.
    ///
    /// Passing `nil` uses Application Support/Lumi, which is the production
    /// path. Tests pass a temporary directory.
    init(directory: URL? = nil, fileManager: FileManager = .default) {
        self.fileManager = fileManager
        let directory = directory ?? Self.defaultDirectory(fileManager: fileManager)
        self.fileURL = directory.appending(path: Self.fileName)
    }

    /// Creates a store for an exact file URL.
    init(fileURL: URL, fileManager: FileManager = .default) {
        self.fileManager = fileManager
        self.fileURL = fileURL
    }

    /// Application Support/Lumi. Created lazily on save, never on read.
    static func defaultDirectory(fileManager: FileManager = .default) -> URL {
        let base = fileManager.urls(
            for: .applicationSupportDirectory,
            in: .userDomainMask
        ).first ?? fileManager.temporaryDirectory
        return base.appending(path: directoryName, directoryHint: .isDirectory)
    }

    /// The production save file, exposed so tests can prove an injected store
    /// leaves it untouched.
    static func defaultFileURL(fileManager: FileManager = .default) -> URL {
        defaultDirectory(fileManager: fileManager).appending(path: fileName)
    }

    // MARK: - Reading and writing

    /// Loads progress, falling back to defaults for a missing or unreadable
    /// file. This never throws: a child must always be able to start playing.
    func load() -> Progress {
        guard
            let data = try? Data(contentsOf: fileURL),
            var progress = try? JSONDecoder().decode(Progress.self, from: data)
        else {
            return Progress()
        }
        progress.trimRecentGames()
        return progress
    }

    /// Encodes and atomically replaces the progress file.
    func save(_ progress: Progress) throws {
        var progress = progress
        progress.trimRecentGames()

        let directory = fileURL.deletingLastPathComponent()
        try fileManager.createDirectory(at: directory, withIntermediateDirectories: true)

        let data = try JSONEncoder().encode(progress)
        let temporaryURL = directory.appending(
            path: "\(Self.fileName).\(UUID().uuidString).tmp"
        )

        do {
            try data.write(to: temporaryURL, options: .atomic)
            if fileManager.fileExists(atPath: fileURL.path) {
                _ = try fileManager.replaceItemAt(fileURL, withItemAt: temporaryURL)
            } else {
                try fileManager.moveItem(at: temporaryURL, to: fileURL)
            }
        } catch {
            try? fileManager.removeItem(at: temporaryURL)
            throw error
        }
    }

    // MARK: - Mutations

    /// Records a completed level and returns the saved progress.
    @discardableResult
    func clear(gameID: String, level: Int) throws -> Progress {
        var progress = load()
        progress.markCleared(gameID: gameID, level: level)
        try save(progress)
        return progress
    }

    /// Records a game as just played, keeps only the three most recent games
    /// and returns the saved progress.
    @discardableResult
    func recordPlayed(_ gameID: String, at date: Date = Date()) throws -> Progress {
        var progress = load()
        progress.recordPlayed(gameID, at: date)
        try save(progress)
        return progress
    }
}

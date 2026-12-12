import Foundation
import Testing
@testable import Lumi

@Suite struct ProgressStoreTests {
    // MARK: - Fixtures

    /// A unique directory per test so concurrent tests never share files.
    private func makeTemporaryDirectory() throws -> URL {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "LumiProgressTests-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory
    }

    private func remove(_ directory: URL) {
        try? FileManager.default.removeItem(at: directory)
    }

    private func store(in directory: URL) -> ProgressStore {
        ProgressStore(directory: directory)
    }

    private let fixedDate = Date(timeIntervalSince1970: 1_700_000_000)

    // MARK: - Round trip

    @Test func saveThenLoadRoundTripsEveryField() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let progress = Lumi.Progress(
            version: 1,
            cleared: ["count-fruit": 4, "abc-order": 2],
            lastPlayed: ["count-fruit": fixedDate, "memory": fixedDate.addingTimeInterval(60)],
            muted: true,
            languageOverride: "it"
        )

        let store = store(in: directory)
        try store.save(progress)

        #expect(store.load() == progress)
    }

    @Test func loadMissingFileReturnsDefaults() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let progress = store(in: directory).load()

        #expect(progress.version == Lumi.Progress.currentVersion)
        #expect(progress.cleared.isEmpty)
        #expect(progress.lastPlayed.isEmpty)
        #expect(progress.muted == false)
        #expect(progress.languageOverride == nil)
    }

    @Test func corruptJSONReturnsDefaults() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let fileURL = directory.appending(path: "progress.json")
        try Data("{ this is not JSON".utf8).write(to: fileURL)

        let progress = store(in: directory).load()

        #expect(progress == Lumi.Progress())
    }

    @Test func validJSONWithUnexpectedShapeReturnsDefaults() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let fileURL = directory.appending(path: "progress.json")
        try Data(#"{"cleared": "nope"}"#.utf8).write(to: fileURL)

        #expect(store(in: directory).load() == Lumi.Progress())
    }

    @Test func saveCreatesTheDirectoryAndLeavesNoTemporaryFile() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let nested = directory.appending(path: "Lumi", directoryHint: .isDirectory)
        let store = ProgressStore(directory: nested)
        try store.save(Lumi.Progress(cleared: ["count-fruit": 1]))

        let contents = try FileManager.default.contentsOfDirectory(atPath: nested.path)
        #expect(contents == ["progress.json"])
        #expect(store.load().cleared["count-fruit"] == 1)
    }

    // MARK: - Clearing

    @Test func clearStoresTheMaximumOfOldAndNewLevel() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let store = store(in: directory)
        try store.save(Lumi.Progress(cleared: ["count-fruit": 3]))

        var progress = try store.clear(gameID: "count-fruit", level: 2)
        #expect(progress.cleared["count-fruit"] == 3, "clearing an earlier level never lowers progress")

        progress = try store.clear(gameID: "count-fruit", level: 5)
        #expect(progress.cleared["count-fruit"] == 5)

        progress = try store.clear(gameID: "count-fruit", level: 10)
        #expect(progress.cleared["count-fruit"] == 10, "the cap is ten levels")
    }

    @Test func clearPersistsToDisk() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        _ = try store(in: directory).clear(gameID: "memory", level: 1)

        #expect(store(in: directory).load().cleared["memory"] == 1)
    }

    // MARK: - Open levels

    @Test func levelOpenFormulaIsExactlyOneThroughClearedPlusOne() {
        var progress = Lumi.Progress()
        #expect(progress.isLevelOpen(1, gameID: "count-fruit"))
        #expect(!progress.isLevelOpen(2, gameID: "count-fruit"))
        #expect(!progress.isLevelOpen(0, gameID: "count-fruit"))
        #expect(!progress.isLevelOpen(-1, gameID: "count-fruit"))

        progress.markCleared(gameID: "count-fruit", level: 3)
        #expect(progress.isLevelOpen(4, gameID: "count-fruit"))
        #expect(!progress.isLevelOpen(5, gameID: "count-fruit"))
        #expect(progress.isLevelOpen(1, gameID: "count-fruit"))

        // Clearing another game does not unlock this one.
        progress.markCleared(gameID: "memory", level: 10)
        #expect(!progress.isLevelOpen(5, gameID: "count-fruit"))
        #expect(progress.isLevelOpen(10, gameID: "memory"))
    }

    // MARK: - Last played

    @Test func lastPlayedKeepsOnlyTheThreeMostRecentGames() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let store = store(in: directory)
        var progress = Lumi.Progress()
        progress.recordPlayed("one", at: fixedDate)
        progress.recordPlayed("two", at: fixedDate.addingTimeInterval(10))
        progress.recordPlayed("three", at: fixedDate.addingTimeInterval(20))
        progress.recordPlayed("four", at: fixedDate.addingTimeInterval(30))
        try store.save(progress)

        let loaded = store.load()
        #expect(loaded.lastPlayed.count == 3)
        #expect(Set(loaded.lastPlayed.keys) == ["two", "three", "four"])
        #expect(loaded.lastPlayed["one"] == nil)
    }

    @Test func saveTrimsLastPlayedToThreeEvenWithoutRecordPlayed() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let store = store(in: directory)
        let progress = Lumi.Progress(lastPlayed: [
            "one": fixedDate,
            "two": fixedDate.addingTimeInterval(10),
            "three": fixedDate.addingTimeInterval(20),
            "four": fixedDate.addingTimeInterval(30)
        ])
        try store.save(progress)

        let loaded = store.load()
        #expect(loaded.lastPlayed.count == 3)
        #expect(Set(loaded.lastPlayed.keys) == ["two", "three", "four"])
    }

    @Test func recordPlayedMovesAnExistingGameToTheFront() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let store = store(in: directory)
        var progress = Lumi.Progress()
        progress.recordPlayed("one", at: fixedDate)
        progress.recordPlayed("two", at: fixedDate.addingTimeInterval(10))
        progress.recordPlayed("three", at: fixedDate.addingTimeInterval(20))
        progress.recordPlayed("one", at: fixedDate.addingTimeInterval(30))
        try store.save(progress)

        let loaded = store.load()
        #expect(loaded.lastPlayed.count == 3)
        #expect(Set(loaded.lastPlayed.keys) == ["one", "two", "three"])
        #expect(loaded.lastPlayed["one"] == fixedDate.addingTimeInterval(30))
    }

    @Test func recordPlayedPersistsToDisk() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let loaded = try store(in: directory).recordPlayed("jigsaw", at: fixedDate)
        #expect(loaded.lastPlayed["jigsaw"] == fixedDate)
        #expect(store(in: directory).load().lastPlayed["jigsaw"] == fixedDate)
    }

    // MARK: - Injection isolation

    @Test func injectedDirectoryLeavesApplicationSupportUntouched() throws {
        let defaultURL = ProgressStore.defaultFileURL()
        let manager = FileManager.default
        let existedBefore = manager.fileExists(atPath: defaultURL.path)
        let bytesBefore = existedBefore ? try Data(contentsOf: defaultURL) : nil
        let modifiedBefore = existedBefore
            ? try manager.attributesOfItem(atPath: defaultURL.path)[.modificationDate] as? Date
            : nil

        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let store = store(in: directory)
        try store.save(
            Lumi.Progress(
                cleared: ["count-fruit": 9],
                lastPlayed: ["count-fruit": fixedDate],
                muted: true,
                languageOverride: "ro"
            )
        )
        _ = try store.clear(gameID: "memory", level: 1)

        let existedAfter = manager.fileExists(atPath: defaultURL.path)
        #expect(existedAfter == existedBefore)
        if existedBefore {
            #expect(try Data(contentsOf: defaultURL) == bytesBefore)
            let modifiedAfter = try manager.attributesOfItem(atPath: defaultURL.path)[.modificationDate] as? Date
            #expect(modifiedAfter == modifiedBefore)
        }
    }
}

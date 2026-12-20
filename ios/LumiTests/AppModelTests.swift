import Foundation
import Testing
@testable import Lumi

/// The Home screen's model: content loading, locale resolution, the free/paid
/// rule, the open-level rule, the typed routes and the game-shell hand-offs
/// (played, cleared and mute state).
@MainActor
@Suite struct AppModelTests {
    // MARK: - Fixtures

    private func makeTemporaryDirectory() throws -> URL {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "LumiAppModelTests-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory
    }

    private func remove(_ directory: URL) {
        try? FileManager.default.removeItem(at: directory)
    }

    private func makeModel(
        in directory: URL,
        preferredLanguages: [String] = ["en-US"],
        catalog: ContentCatalog = ContentCatalog()
    ) -> AppModel {
        AppModel(
            catalog: catalog,
            progressStore: ProgressStore(directory: directory),
            store: StoreKitManager(),
            preferredLanguages: preferredLanguages
        )
    }

    private func seed(_ progress: Lumi.Progress, in directory: URL) throws {
        try ProgressStore(directory: directory).save(progress)
    }

    private func game(_ id: String, in model: AppModel) throws -> GameContent {
        try #require(model.allGames.first { $0.id == id }, "\(id) is in the pack")
    }

    // MARK: - Content

    @Test func loadReadsAll100GamesAcrossFiveAreas() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()

        #expect(model.loadError == nil)
        let pack = try #require(model.pack)
        #expect(pack.games.count == 100)
        #expect(model.allGames.count == 100)
        #expect(Area.allCases.count == 5, "five areas")

        #expect(model.games(in: .numbers).count == 20)
        #expect(model.games(in: .letters).count == 16)
        #expect(model.games(in: .logic).count == 21)
        #expect(model.games(in: .world).count == 28)
        #expect(model.games(in: .daily).count == 15)
        #expect(model.games(in: .numbers) == model.allGames.filter { $0.area == .numbers })
    }

    @Test func loadIsIdempotent() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let firstPack = try #require(model.pack)

        // A later store write must not be picked up by a second `load()`: the
        // shell loads exactly once per process.
        var progress = Lumi.Progress()
        progress.recordPlayed("memory")
        try seed(progress, in: directory)

        model.load()
        #expect(model.pack == firstPack)
        #expect(model.progress.lastPlayed.isEmpty)
    }

    @Test func missingPackSetsADescriptiveLoadError() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(
            in: directory,
            catalog: ContentCatalog(subdirectory: "MissingContent")
        )
        model.load()

        #expect(model.pack == nil)
        #expect(model.allGames.isEmpty)
        #expect(model.continueGames.isEmpty)
        let error = try #require(model.loadError)
        #expect(!error.isEmpty)
        #expect(error.lowercased().contains("content"))
        #expect(model.strings == nil)
    }

    // MARK: - Continue

    @Test func continueGamesAreTheThreeNewestGamesThatExistInThePack() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let now = Date()
        try seed(
            Lumi.Progress(lastPlayed: [
                "count-fruit": now,
                "memory": now.addingTimeInterval(-60),
                "letters": now.addingTimeInterval(-120)
            ]),
            in: directory
        )

        let model = makeModel(in: directory)
        model.load()

        #expect(model.continueGames.map(\.id) == ["count-fruit", "memory", "letters"])
    }

    @Test func continueGamesSkipIdsThatAreAbsentFromThePack() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let now = Date()
        try seed(
            Lumi.Progress(lastPlayed: [
                "not-a-real-game": now,
                "memory": now.addingTimeInterval(-60),
                "letters": now.addingTimeInterval(-120)
            ]),
            in: directory
        )

        let model = makeModel(in: directory)
        model.load()

        #expect(model.continueGames.map(\.id) == ["memory", "letters"])
    }

    @Test func continueGamesAreEmptyWithoutProgress() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()

        #expect(model.continueGames.isEmpty)
    }

    // MARK: - Free and paid

    @Test func freeGamesAreUnlockedAndPaidGamesAreLocked() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()

        let countFruit = try game("count-fruit", in: model)
        let adding = try game("adding", in: model)

        #expect(countFruit.isFree)
        #expect(!adding.isFree)
        #expect(model.isUnlocked(countFruit))
        #expect(!model.isUnlocked(adding))
        #expect(model.entitlement == .free)
    }

    // MARK: - Levels

    @Test func clearedCountsAndTheOpenLevelRuleComeFromProgress() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(Lumi.Progress(cleared: ["count-fruit": 3]), in: directory)
        let model = makeModel(in: directory)
        model.load()

        let countFruit = try game("count-fruit", in: model)
        #expect(model.clearedCount(for: countFruit) == 3)
        #expect(model.isLevelOpen(1, in: countFruit))
        #expect(model.isLevelOpen(3, in: countFruit))
        #expect(model.isLevelOpen(4, in: countFruit))
        #expect(!model.isLevelOpen(5, in: countFruit))
        #expect(!model.isLevelOpen(0, in: countFruit))
    }

    @Test func clearedCountIsClampedToZeroThroughTen() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(
            Lumi.Progress(cleared: ["count-fruit": 42, "memory": -3]),
            in: directory
        )
        let model = makeModel(in: directory)
        model.load()

        #expect(model.clearedCount(for: try game("count-fruit", in: model)) == 10)
        #expect(model.clearedCount(for: try game("memory", in: model)) == 0)
    }

    @Test func aCorruptNegativeClearedCountStillOpensLevelOne() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(Lumi.Progress(cleared: ["count-fruit": -3]), in: directory)
        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)

        #expect(model.clearedCount(for: countFruit) == 0)
        #expect(model.isLevelOpen(1, in: countFruit), "level 1 uses the clamped count")
        #expect(!model.isLevelOpen(2, in: countFruit))
    }

    // MARK: - Gate and paywall hand-off

    @Test func selectingALockedGameShowsTheGateAndCloseResetsBothFlags() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let adding = try game("adding", in: model)

        model.selectGame(adding)

        #expect(model.lockedGame?.id == "adding")
        #expect(model.gatePassed == false)
        #expect(model.path.isEmpty, "a locked card does not push a route")

        model.passGate()
        #expect(model.gatePassed)

        model.closePaywall()
        #expect(model.gatePassed == false)
        #expect(model.lockedGame == nil)
        #expect(model.path.isEmpty)
    }

    @Test func selectingAnUnlockedGameRoutesStraightToItsLevels() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)

        model.selectGame(countFruit)

        #expect(model.path == [.levels(gameID: "count-fruit")])
        #expect(model.lockedGame == nil)
        #expect(model.gatePassed == false)

        // A double tap must not stack two identical level pickers.
        model.selectGame(countFruit)
        #expect(model.path == [.levels(gameID: "count-fruit")])
    }

    @Test func unlockingClosesTheCoverAndRoutesToThatGamesLevelPicker() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let adding = try game("adding", in: model)

        model.selectGame(adding)
        model.passGate()
        model.handleUnlocked(adding)

        #expect(model.lockedGame == nil)
        #expect(model.gatePassed == false)
        #expect(model.path == [.levels(gameID: "adding")])

        // Task 18's one-shot callback means this may arrive once per
        // acquisition; a duplicate must not push the route twice.
        model.handleUnlocked(adding)
        #expect(model.path == [.levels(gameID: "adding")])
    }

    // MARK: - Levels to the game route

    @Test func selectingAnOpenLevelRecordsItPersistsAndPushesTheGame() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(Lumi.Progress(cleared: ["count-fruit": 3]), in: directory)
        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)

        model.selectLevel(4, in: countFruit)

        #expect(model.path == [.game(gameID: "count-fruit", level: 4)])
        #expect(model.progress.lastPlayed["count-fruit"] != nil)
        #expect(model.continueGames.first?.id == "count-fruit")

        // The write is durable, not only in memory.
        let reloaded = ProgressStore(directory: directory).load()
        #expect(reloaded.lastPlayed["count-fruit"] != nil)
    }

    @Test func selectingALockedLevelDoesNothing() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)

        model.selectLevel(5, in: countFruit)

        #expect(model.path.isEmpty)
        #expect(model.progress.lastPlayed.isEmpty)
    }

    @Test func selectingTheSameLevelTwiceDoesNotStackTheGameRoute() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)

        model.selectGame(countFruit)
        model.selectLevel(1, in: countFruit)
        model.selectLevel(1, in: countFruit)

        #expect(model.path == [.levels(gameID: "count-fruit"), .game(gameID: "count-fruit", level: 1)])
    }

    @Test func advancingToTheNextLevelReplacesTheGameRouteInsteadOfStacking() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)

        model.selectGame(countFruit)
        model.selectLevel(1, in: countFruit)
        #expect(model.path.last == .game(gameID: "count-fruit", level: 1))

        model.advanceToNextLevel(gameID: "count-fruit", from: 1)

        #expect(model.path == [.levels(gameID: "count-fruit"), .game(gameID: "count-fruit", level: 2)])

        // A repeated tap replaces the same route again; it never stacks.
        model.advanceToNextLevel(gameID: "count-fruit", from: 1)
        #expect(model.path == [.levels(gameID: "count-fruit"), .game(gameID: "count-fruit", level: 2)])
    }

    @Test func advancingPastTheLastLevelOrForAnUnknownGameDoesNothing() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        // Nine clears open level ten.
        try seed(Lumi.Progress(cleared: ["count-fruit": 9]), in: directory)
        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)

        model.selectGame(countFruit)
        model.selectLevel(10, in: countFruit)
        #expect(model.path.last == .game(gameID: "count-fruit", level: 10))
        let before = model.path

        model.advanceToNextLevel(gameID: "count-fruit", from: 10)
        #expect(model.path == before, "level ten has no next level")

        model.advanceToNextLevel(gameID: "not-a-real-game", from: 1)
        #expect(model.path == before, "an unknown game never pushes a route")
    }

    // MARK: - Task 24 debug hooks

    @Test func openGameReplacesThePathWithTheRequestedGameAndLevel() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()

        model.openGame(id: "count-fruit", level: 2)

        #expect(model.path == [.game(gameID: "count-fruit", level: 2)])
    }

    @Test func openGameIgnoresAnUnknownGameOrLevel() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()

        model.openGame(id: "not-a-real-game", level: 1)
        #expect(model.path.isEmpty, "an unknown game never pushes a route")

        model.openGame(id: "count-fruit", level: 11)
        #expect(model.path.isEmpty, "a level the pack does not ship never opens")
    }

    #if DEBUG
    @Test func debugUnlockAllMakesPaidGamesPlayableInMemoryOnly() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        let adding = try game("adding", in: model)
        #expect(!model.isUnlocked(adding), "the real store tier is free")

        model.debugUnlockAll = true

        #expect(model.entitlement == .full)
        #expect(model.isUnlocked(adding))
        #expect(model.store.entitlement == .free, "no StoreKit write")

        model.selectGame(adding)
        #expect(model.path == [.levels(gameID: "adding")])
        #expect(model.lockedGame == nil, "the paid game skips the gate")
    }

    @Test func applyDebugOpenGameOpensTheConfiguredGameAfterLoad() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.debugOpenGameID = "letters"
        model.debugOpenLevel = 1
        model.load()

        model.applyDebugOpenGame()

        #expect(model.path == [.game(gameID: "letters", level: 1)])
    }

    @Test func applyDebugOpenGameDoesNothingWithoutAHook() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()

        model.applyDebugOpenGame()

        #expect(model.path.isEmpty, "the normal launch path is unchanged")
    }
    #endif

    // MARK: - Game completion

    @Test func completingALevelKeepsTheMaximumAndPersists() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(Lumi.Progress(cleared: ["count-fruit": 3]), in: directory)
        let model = makeModel(in: directory)
        model.load()
        let countFruit = try game("count-fruit", in: model)
        #expect(model.clearedCount(for: countFruit) == 3)

        // Replaying an earlier level never lowers progress.
        model.completeLevel(gameID: "count-fruit", level: 2)
        #expect(model.clearedCount(for: countFruit) == 3)

        model.completeLevel(gameID: "count-fruit", level: 5)
        #expect(model.clearedCount(for: countFruit) == 5)

        let reloaded = ProgressStore(directory: directory).load()
        #expect(reloaded.clearedLevels(for: "count-fruit") == 5)

        // The store clamps a corrupt or out-of-range clear to the ten levels.
        model.completeLevel(gameID: "count-fruit", level: 42)
        #expect(model.clearedCount(for: countFruit) == 10)
    }

    // MARK: - Mute

    @Test func toggleMutedFlipsAndPersistsTheProgressFlag() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory)
        model.load()
        #expect(model.isMuted == false)

        model.toggleMuted()
        #expect(model.isMuted)
        #expect(ProgressStore(directory: directory).load().muted, "the mute choice is durable")

        model.toggleMuted()
        #expect(model.isMuted == false)
        #expect(ProgressStore(directory: directory).load().muted == false)
    }

    // MARK: - Locale

    @Test func localeUsesTheProgressOverrideBeforePreferredLanguages() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(
            Lumi.Progress(languageOverride: "ro"),
            in: directory
        )

        let model = makeModel(in: directory, preferredLanguages: ["it-IT", "en-US"])
        model.load()

        #expect(model.pack?.locale == "ro")
        #expect(model.locale == "ro")
        #expect(model.strings?["allGames"] == "Toate jocurile")
    }

    @Test func localeUsesTheFirstSupportedPreferredLanguage() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory, preferredLanguages: ["fr-FR", "de-DE", "en-US"])
        model.load()

        #expect(model.pack?.locale == "de")
        #expect(model.locale == "de")
    }

    @Test func localeFallsBackToEnglishWhenNoPreferredLanguageIsSupported() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let model = makeModel(in: directory, preferredLanguages: ["fr-FR", "ja-JP"])
        model.load()

        #expect(model.pack?.locale == "en")
        #expect(model.locale == "en")
        #expect(model.strings?["allGames"] == "All games")
    }

    @Test func anUnsupportedOverrideFallsBackToPreferredLanguages() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(Lumi.Progress(languageOverride: "fr"), in: directory)

        let model = makeModel(in: directory, preferredLanguages: ["it-IT"])
        model.load()

        #expect(model.pack?.locale == "it")
    }

    // MARK: - UI strings formatter

    @Test func uiStringsFormatterFillsTheLevelPlaceholder() throws {
        let strings = UIStrings(values: [
            "level": "Livello {n}",
            "lockedDetail": "Finisci prima il livello {n}.",
            "other": "nothing to fill"
        ])

        #expect(strings.level(4) == "Livello 4")
        #expect(strings.lockedDetail(level: 3) == "Finisci prima il livello 3.")
        #expect(strings.formatted("other", n: 9) == "nothing to fill")
        #expect(strings.level(-1) == "Livello -1")
        #expect(strings.formatted("missing", n: 2) == "missing", "a missing key stays its own token")
    }

    @Test func theShippedPacksFormatLevelAndLockedDetailInEveryLocale() throws {
        for locale in GeneratedPack.locales {
            let pack = try GeneratedPack.pack(locale)
            let level = pack.ui.level(7)
            let locked = pack.ui.lockedDetail(level: 7)

            #expect(!level.contains("{n}"), "\(locale) level still has the placeholder")
            #expect(!locked.contains("{n}"), "\(locale) lockedDetail still has the placeholder")
            #expect(level.contains("7"), "\(locale) level shows the number")
            #expect(locked.contains("7"), "\(locale) lockedDetail shows the number")
        }
    }
}

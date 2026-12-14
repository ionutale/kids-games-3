import Foundation
import Testing
@testable import Lumi

/// The grown-ups settings model: the gate state, the language override reload,
/// mute persistence, the progress reset, restore outcomes, links and version.
///
/// Every test injects a temporary `ProgressStore` and uses the real generated
/// pack; StoreKit is never contacted because the restore action is a closure.
@MainActor
@Suite struct SettingsTests {
    // MARK: - Fixtures

    private func makeTemporaryDirectory() throws -> URL {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "LumiSettingsTests-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory
    }

    private func remove(_ directory: URL) {
        try? FileManager.default.removeItem(at: directory)
    }

    private func makeModel(
        in directory: URL,
        preferredLanguages: [String] = ["en-US"]
    ) -> AppModel {
        AppModel(
            catalog: ContentCatalog(),
            progressStore: ProgressStore(directory: directory),
            store: StoreKitManager(),
            preferredLanguages: preferredLanguages
        )
    }

    private func seed(_ progress: Lumi.Progress, in directory: URL) throws {
        try ProgressStore(directory: directory).save(progress)
    }

    private func readProgress(in directory: URL) -> Lumi.Progress {
        ProgressStore(directory: directory).load()
    }

    // MARK: - Gate state

    @Test func settingsOpenOnlyAfterTheGateAndCloseResetsBothFlags() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()

        #expect(app.settingsPresented == false)
        #expect(app.settingsPassed == false)

        app.requestSettings()
        #expect(app.settingsPresented)
        #expect(app.settingsPassed == false, "the settings screen stays behind the gate")

        // A wrong answer never reaches `passSettingsGate`; the gate stays up.
        #expect(app.settingsPassed == false)

        app.passSettingsGate()
        #expect(app.settingsPassed)

        app.closeSettings()
        #expect(app.settingsPresented == false)
        #expect(app.settingsPassed == false, "closing resets the gate too")

        // Reopening starts at the gate again, never straight on settings.
        app.requestSettings()
        #expect(app.settingsPresented)
        #expect(app.settingsPassed == false)
    }

    // MARK: - Language

    @Test func languageOverrideReloadsThePackLocaleStringsAndVoiceLocale() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()
        #expect(app.locale == "en")

        let settings = SettingsModel(app: app)
        #expect(settings.voiceLocale == "en")

        settings.setLanguage("it")

        #expect(app.locale == "it")
        #expect(app.pack?.locale == "it")
        #expect(app.strings?["allGames"] == "Tutti i giochi")
        #expect(settings.strings["grownUpsTitle"] == "Per i grandi")
        #expect(settings.voiceLocale == "it", "a new game screen reads the new locale")
        #expect(app.progress.languageOverride == "it")
        #expect(readProgress(in: directory).languageOverride == "it", "the choice is durable")
    }

    @Test func languageReloadIsRepeatableAndLoadStaysIdempotentForNormalCallers() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()
        let settings = SettingsModel(app: app)

        settings.setLanguage("ro")
        #expect(app.pack?.locale == "ro")

        settings.setLanguage("de")
        #expect(app.locale == "de")
        #expect(app.pack?.locale == "de")
        #expect(app.strings?["allGames"] == "Alle Spiele")

        // A normal `load()` after the reload is still a no-op: it must not
        // re-read the store or rebuild the pack.
        let pack = try #require(app.pack)
        try seed(Lumi.Progress(cleared: ["count-fruit": 7]), in: directory)
        app.load()
        #expect(app.pack == pack)
        #expect(app.progress.clearedLevels(for: "count-fruit") == 0)
    }

    @Test func systemLanguageUsesTheInjectedPreferredLanguages() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        try seed(Lumi.Progress(languageOverride: "it"), in: directory)
        let app = makeModel(in: directory, preferredLanguages: ["de-DE", "en-US"])
        app.load()
        #expect(app.locale == "it", "the stored override wins first")

        let settings = SettingsModel(app: app)
        #expect(settings.currentLanguage == "it")

        settings.setLanguage(nil)

        #expect(settings.currentLanguage == nil, "system is the absence of an override")
        #expect(app.locale == "de", "system language resolves from the preferred languages")
        #expect(app.pack?.locale == "de")
        #expect(readProgress(in: directory).languageOverride == nil)
    }

    @Test func languageOptionsAreSystemPlusTheFourNativeNames() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()
        let settings = SettingsModel(app: app)

        #expect(settings.languageOptions.map(\.code) == [nil, "it", "ro", "en", "de"])
        #expect(settings.languageOptions.map(\.title) == [
            "System",
            "Italiano",
            "Română",
            "English",
            "Deutsch"
        ])
        #expect(settings.languageOptions.map(\.identifier) == [
            "system",
            "it",
            "ro",
            "en",
            "de"
        ])

        #expect(settings.currentLanguage == nil)
        settings.setLanguage("ro")
        #expect(settings.currentLanguage == "ro")
    }

    // MARK: - Mute

    @Test func mutePersistsAcrossAReload() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()
        let settings = SettingsModel(app: app)
        #expect(settings.isMuted == false)

        settings.setMuted(true)
        #expect(settings.isMuted)
        #expect(app.isMuted)
        #expect(readProgress(in: directory).muted, "the mute choice is durable")

        let relaunched = makeModel(in: directory)
        relaunched.load()
        #expect(relaunched.isMuted, "a new launch reads the persisted choice")
        #expect(SettingsModel(app: relaunched).isMuted)

        settings.setMuted(false)
        #expect(app.isMuted == false)
        #expect(readProgress(in: directory).muted == false)
    }

    // MARK: - Reset

    @Test func resetClearsLevelsAndRecentsButKeepsLanguageAndMute() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        var seeded = Lumi.Progress(
            cleared: ["count-fruit": 5, "memory": 2],
            lastPlayed: ["count-fruit": Date(), "memory": Date().addingTimeInterval(-60)],
            muted: true,
            languageOverride: "it"
        )
        seeded.trimRecentGames()
        try seed(seeded, in: directory)

        let app = makeModel(in: directory)
        app.load()
        #expect(app.locale == "it")
        #expect(app.isMuted)

        let settings = SettingsModel(app: app)
        settings.resetProgress()

        #expect(app.progress.cleared.isEmpty)
        #expect(app.progress.lastPlayed.isEmpty)
        #expect(app.progress.languageOverride == "it", "reset keeps the language choice")
        #expect(app.progress.muted, "reset keeps the mute choice")
        #expect(app.locale == "it", "the pack is not reloaded by a reset")

        let saved = readProgress(in: directory)
        #expect(saved.cleared.isEmpty)
        #expect(saved.lastPlayed.isEmpty)
        #expect(saved.languageOverride == "it")
        #expect(saved.muted)

        let game = try #require(app.game(id: "count-fruit"))
        #expect(app.clearedCount(for: game) == 0)
    }

    // MARK: - Restore

    @Test func restoreSuccessMapsToSuccess() async throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()
        let settings = SettingsModel(
            app: app,
            restoreAction: { true },
            openURL: { _ in },
            version: "1.2.3 (45)"
        )

        #expect(settings.restoreState == .idle)
        await settings.restore()
        #expect(settings.restoreState == .success)
    }

    @Test func restoreEmptyMapsToEmpty() async throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()
        let settings = SettingsModel(
            app: app,
            restoreAction: { false },
            openURL: { _ in }
        )

        await settings.restore()
        #expect(settings.restoreState == .empty)
    }

    @Test func restoreFailureMapsToFailed() async throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        struct RestoreError: Error {}

        let app = makeModel(in: directory)
        app.load()
        let settings = SettingsModel(
            app: app,
            restoreAction: { throw RestoreError() },
            openURL: { _ in }
        )

        await settings.restore()
        #expect(settings.restoreState == .failed)
    }

    // MARK: - Links and version

    @Test func privacyAndSupportOpenTheLumiPages() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        var opened: [URL] = []
        let app = makeModel(in: directory)
        app.load()
        let settings = SettingsModel(
            app: app,
            restoreAction: { false },
            openURL: { opened.append($0) }
        )

        #expect(SettingsModel.privacyURL.absoluteString == "https://lumi.aiu-media.com/privacy")
        #expect(SettingsModel.supportURL.absoluteString == "https://lumi.aiu-media.com/support")

        settings.openPrivacy()
        settings.openSupport()

        #expect(opened == [SettingsModel.privacyURL, SettingsModel.supportURL])
    }

    @Test func versionIsTheInjectedBuildString() throws {
        let directory = try makeTemporaryDirectory()
        defer { remove(directory) }

        let app = makeModel(in: directory)
        app.load()

        let injected = SettingsModel(app: app, restoreAction: { false }, version: "9.8.7 (65)")
        #expect(injected.version == "9.8.7 (65)")

        // The default reads the bundle's short version and build number.
        let defaulted = SettingsModel(app: app, restoreAction: { false })
        #expect(defaulted.version.isEmpty == false)
        #expect(defaulted.version.contains("("), "the build number is shown with the version")
    }
}

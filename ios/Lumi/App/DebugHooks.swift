#if DEBUG
import Foundation

/// Task 24's DEBUG-only launch flags, parsed once at launch.
///
/// The parser is pure so unit tests can pin the contract without a running app:
/// `parse(_:enabled:)` reads exactly the known flags, ignores unknown or
/// malformed arguments and returns defaults when `enabled` is false. `current`
/// is the only place that reads `ProcessInfo`; the type is compiled only under
/// `#if DEBUG`, so Release never sees or honours a flag.
struct DebugHooks: Equatable {
    /// Opens this game (and `openLevel`) once content loads.
    var openGameID: String?
    /// The level for `openGameID`; default 1.
    var openLevel = 1
    /// Grants the paid catalogue in memory only, never through StoreKit.
    var unlockAll = false
    /// Uses a throw-away empty store instead of Application Support.
    var freshProgress = false
    /// Forces the content language, for example `en` or `de`.
    var language: String?
    /// The Home/areas/level-picker fixture the UI suites seed.
    var homeFixture = false

    static let defaults = DebugHooks()

    /// Reads the known flags in order, tolerating missing values and unknowns.
    static func parse(_ arguments: [String], enabled: Bool) -> DebugHooks {
        guard enabled else { return defaults }

        var hooks = DebugHooks()
        var index = 0

        while index < arguments.count {
            switch arguments[index] {
            case "-openGame":
                if let value = value(after: index, in: arguments) {
                    hooks.openGameID = value
                    index += 1
                }
            case "-openLevel":
                if let value = value(after: index, in: arguments),
                   let level = Int(value),
                   level >= 1 {
                    hooks.openLevel = level
                    index += 1
                }
            case "-unlockAll":
                hooks.unlockAll = true
            case "-freshProgress":
                hooks.freshProgress = true
            case "-lang":
                if let value = value(after: index, in: arguments) {
                    hooks.language = value
                    index += 1
                }
            case "-homeFixture":
                hooks.homeFixture = true
            default:
                break
            }
            index += 1
        }

        return hooks
    }

    static var current: DebugHooks {
        parse(ProcessInfo.processInfo.arguments, enabled: true)
    }

    /// Builds the app's model from the hooks. The normal path is an untouched
    /// `AppModel` reading Application Support and the system languages.
    @MainActor
    static func makeModel(_ hooks: DebugHooks = .current) -> AppModel {
        let progressStore: ProgressStore
        if hooks.homeFixture {
            progressStore = homeFixtureStore()
        } else if hooks.freshProgress {
            progressStore = temporaryStore()
        } else {
            progressStore = ProgressStore()
        }

        let languages = hooks.language.map { [$0] } ?? Locale.preferredLanguages
        let model = AppModel(
            catalog: ContentCatalog(),
            progressStore: progressStore,
            preferredLanguages: languages
        )

        model.debugUnlockAll = hooks.unlockAll
        model.debugOpenGameID = hooks.openGameID
        model.debugOpenLevel = hooks.openLevel
        return model
    }

    /// A flag's value, or nil when it is missing, empty or another flag.
    private static func value(after index: Int, in arguments: [String]) -> String? {
        let next = index + 1
        guard arguments.indices.contains(next) else { return nil }

        let value = arguments[next]
        guard !value.isEmpty, !value.hasPrefix("-") else { return nil }
        return value
    }

    /// The `-homeFixture` seed: a throw-away store in the temporary directory,
    /// never Application Support.
    ///
    /// `count-fruit` has three cleared levels, `memory` one, `days-week` five
    /// (its fill levels are open) and `jigsaw` seven (the six-column level eight
    /// board is reachable). The three fixture games are the most recent plays
    /// (now, −1 min, −2 min). `adding` stays paid and locked.
    private static func homeFixtureStore() -> ProgressStore {
        let store = ProgressStore(directory: temporaryDirectory(prefix: "LumiHomeFixture"))

        let now = Date()
        var progress = Progress()
        progress.markCleared(gameID: "count-fruit", level: 3)
        progress.markCleared(gameID: "memory", level: 1)
        progress.markCleared(gameID: "days-week", level: 5)
        progress.markCleared(gameID: "jigsaw", level: 7)
        progress.recordPlayed("count-fruit", at: now)
        progress.recordPlayed("memory", at: now.addingTimeInterval(-60))
        progress.recordPlayed("letters", at: now.addingTimeInterval(-120))
        try? store.save(progress)

        return store
    }

    /// `-freshProgress`: a unique empty directory, so `load()` returns defaults
    /// even when an earlier test wrote to the simulator's Application Support.
    private static func temporaryStore() -> ProgressStore {
        ProgressStore(directory: temporaryDirectory(prefix: "LumiFreshProgress"))
    }

    private static func temporaryDirectory(prefix: String) -> URL {
        FileManager.default.temporaryDirectory
            .appending(path: "\(prefix)-\(UUID().uuidString)", directoryHint: .isDirectory)
    }
}
#endif

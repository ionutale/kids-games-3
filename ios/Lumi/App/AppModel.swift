import Foundation
import Observation

/// The Home screen's state and the app's one navigation model.
///
/// The model owns the loaded content pack, the child's local progress, the
/// StoreKit entitlement and the typed navigation path. Views never load content
/// or touch the store file themselves: they read the model and call its methods,
/// which keeps the free/paid rule, the open-level rule and the gate → paywall
/// hand-off in one place.
///
/// `load()` is synchronous and idempotent so unit tests can exercise every rule
/// without StoreKit. `start()` is the app's launch entry point; it loads the
/// pack and then asks StoreKit for the product and entitlement.
@MainActor
@Observable
final class AppModel {
    // MARK: - Injected collaborators

    let catalog: ContentCatalog
    let progressStore: ProgressStore
    let store: StoreKitManager
    let preferredLanguages: [String]

    // MARK: - Loaded state

    private(set) var pack: ContentPack?
    private(set) var progress: Progress
    /// The resolved content language (`it`, `ro`, `en` or `de`), set by `load`.
    private(set) var locale: String = "en"
    /// A human-readable reason Home cannot show content. Never a crash.
    private(set) var loadError: String?

    // MARK: - Navigation and gate state

    var path: [AppRoute] = []
    /// The paid game behind the gate/paywall cover, if any.
    var lockedGame: GameContent?
    /// The parental gate's session flag. It stays true while the paywall is
    /// open and is reset whenever the cover closes.
    var gatePassed = false

    /// Whether the grown-ups settings screen is presented. Opening it always
    /// starts at the gate: `settingsPassed` is false until a correct answer.
    var settingsPresented = false
    /// The settings gate's session flag. It is true only after the correct
    /// arithmetic answer and is reset whenever settings close.
    var settingsPassed = false

    /// `load()` runs exactly once. A second call is a no-op, so the shell can
    /// call it defensively without reloading or re-reading progress.
    @ObservationIgnored private var didLoad = false

    #if DEBUG
    /// Task 24's launch hooks, set only by `DebugHooks`. They live in memory:
    /// `debugUnlockAll` never writes StoreKit or progress, and `start()` opens
    /// `debugOpenGameID` after content loads. Release compiles none of this.
    var debugUnlockAll = false
    var debugOpenGameID: String?
    var debugOpenLevel = 1
    #endif

    init(
        catalog: ContentCatalog = ContentCatalog(),
        progressStore: ProgressStore = ProgressStore(),
        store: StoreKitManager = StoreKitManager(),
        preferredLanguages: [String] = Locale.preferredLanguages
    ) {
        self.catalog = catalog
        self.progressStore = progressStore
        self.store = store
        self.preferredLanguages = preferredLanguages
        self.progress = Progress()
    }

    // MARK: - Loading

    /// Reads progress, resolves the locale and loads/validates that pack.
    ///
    /// A missing or invalid pack is a state, not a crash: `loadError` explains
    /// what failed and Home shows the localized content-unavailable message.
    func load() {
        guard !didLoad else { return }
        didLoad = true

        progress = progressStore.load()

        let locale = Self.resolveLocale(
            override: progress.languageOverride,
            preferredLanguages: preferredLanguages
        )
        self.locale = locale

        do {
            pack = try catalog.pack(for: locale)
            loadError = nil
        } catch {
            pack = nil
            loadError = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
    }

    /// The app's launch entry point: content first, then StoreKit.
    ///
    /// StoreKit load failures are contained by `StoreKitManager`; the free set
    /// stays playable, which is exactly the tier Home renders until the verified
    /// entitlement arrives. A DEBUG `-openGame` opens the game as soon as its
    /// content is loaded, before the StoreKit round-trip, so the smoke does not
    /// wait on the store.
    func start() async {
        load()
        #if DEBUG
        applyDebugOpenGame()
        #endif
        await store.load()
    }

    #if DEBUG
    /// Opens the debug game/level once, after `load()` resolved the pack.
    ///
    /// The guard is the same game/level existence rule as `openGame(id:level:)`;
    /// with no hook this does nothing, so the normal launch path is unchanged.
    func applyDebugOpenGame() {
        guard let id = debugOpenGameID else { return }
        openGame(id: id, level: debugOpenLevel)
    }
    #endif

    /// The locale rule: the child's explicit override, then the first preferred
    /// language the app ships, then English.
    static func resolveLocale(override: String?, preferredLanguages: [String]) -> String {
        let supported = Set(ContentValidation.supportedLocales)

        if let override, let language = baseLanguage(override), supported.contains(language) {
            return language
        }

        for preferred in preferredLanguages {
            if let language = baseLanguage(preferred), supported.contains(language) {
                return language
            }
        }

        return "en"
    }

    /// Turns `it-IT`, `it_IT` or `it` into `it`; blank values become `nil`.
    private static func baseLanguage(_ value: String) -> String? {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !trimmed.isEmpty else { return nil }
        return trimmed
            .split(whereSeparator: { $0 == "-" || $0 == "_" })
            .first
            .map(String.init)
    }

    // MARK: - Content

    var strings: UIStrings? {
        pack?.ui
    }

    var allGames: [GameContent] {
        pack?.games ?? []
    }

    func game(id: String) -> GameContent? {
        allGames.first { $0.id == id }
    }

    func games(in area: Area) -> [GameContent] {
        allGames.filter { $0.area == area }
    }

    /// Up to three recently played games, newest first.
    ///
    /// Progress may name a game that a newer content pack dropped; those ids are
    /// skipped rather than shown as a broken card.
    var continueGames: [GameContent] {
        guard let pack else { return [] }
        let byID = Dictionary(uniqueKeysWithValues: pack.games.map { ($0.id, $0) })

        let recent = progress.lastPlayed.sorted { lhs, rhs in
            if lhs.value == rhs.value {
                return lhs.key < rhs.key
            }
            return lhs.value > rhs.value
        }

        return Array(recent.compactMap { byID[$0.key] }.prefix(Progress.recentGameLimit))
    }

    // MARK: - Progress and access rules

    /// Cleared levels for one game, clamped to the ten shipped levels.
    func clearedCount(for game: GameContent) -> Int {
        min(
            Progress.maximumLevel,
            max(0, progress.clearedLevels(for: game.id))
        )
    }

    /// Level 1 is always open; every cleared level opens exactly the next one.
    ///
    /// The stored count is clamped first: a corrupt `-3` reads as zero rather
    /// than locking a child out of even the first level.
    func isLevelOpen(_ level: Int, in game: GameContent) -> Bool {
        let cleared = clearedCount(for: game)
        return level >= 1 && level <= cleared + 1
    }

    /// The free set is always playable; paid games need the verified unlock.
    ///
    /// Task 24's DEBUG `-unlockAll` short-circuits the StoreKit entitlement in
    /// memory only; Release has no such field and always reads the store.
    func isUnlocked(_ game: GameContent) -> Bool {
        entitlement.canPlay(game)
    }

    var entitlement: Entitlement {
        #if DEBUG
        if debugUnlockAll { return .full }
        #endif
        return store.entitlement
    }

    /// The persisted mute choice. The game shell and settings read the same
    /// value so they can never disagree.
    var isMuted: Bool {
        progress.muted
    }

    // MARK: - Navigation

    /// Routes an unlocked game to its level picker, or a locked one to the
    /// parental gate.
    func selectGame(_ game: GameContent) {
        if isUnlocked(game) {
            lockedGame = nil
            gatePassed = false

            let route = AppRoute.levels(gameID: game.id)
            guard path.last != route else { return }
            path.append(route)
        } else {
            gatePassed = false
            lockedGame = game
        }
    }

    /// Opens a game at a level directly, replacing the whole navigation path.
    ///
    /// This is the DEBUG `-openGame`/`-openLevel` entry (Task 24) and a plain
    /// route helper: it guards that the game and that level exist, but does not
    /// invent progress or bypass the level picker for a child's tap.
    func openGame(id: String, level: Int) {
        guard let game = game(id: id),
              game.levels.contains(where: { $0.level == level })
        else { return }

        path = [.game(gameID: id, level: level)]
    }

    /// Records the game as played, persists progress, and pushes the level into
    /// the shared game shell.
    ///
    /// Only an open tile can be selected: the picker disables locked tiles, and
    /// this guard keeps a stray tap from recording unplayable progress.
    func selectLevel(_ level: Int, in game: GameContent) {
        guard isLevelOpen(level, in: game) else { return }

        progress.recordPlayed(game.id)
        persist()

        let route = AppRoute.game(gameID: game.id, level: level)
        guard path.last != route else { return }
        path.append(route)
    }

    /// Records a cleared level with the maximum/clamp rule and saves it, so the
    /// level picker reflects the win as soon as the child goes back.
    func completeLevel(gameID: String, level: Int) {
        progress.markCleared(gameID: gameID, level: level)
        persist()
    }

    /// Replaces the current `.game` route with the next level after a
    /// completion-sheet "Next" tap.
    ///
    /// The typed path is the source of truth for the visible game screen; a
    /// replacement (instead of an append) keeps the path and the level on screen
    /// from diverging or stacking a second `.game` route.
    func advanceToNextLevel(gameID: String, from level: Int) {
        guard let game = game(id: gameID),
              game.levels.contains(where: { $0.level == level + 1 })
        else { return }

        let route = AppRoute.game(gameID: gameID, level: level + 1)
        guard path.last != route else { return }

        if case .game = path.last {
            path[path.count - 1] = route
        } else {
            path.append(route)
        }
    }

    /// Flips the persisted mute choice. The game shell also applies it to
    /// `AudioEngine`; this method only owns the durable flag.
    func toggleMuted() {
        setMuted(!progress.muted)
    }

    /// Persists one mute choice. The settings toggle and the game shell both
    /// apply it to `AudioEngine`; this method only owns the durable flag.
    func setMuted(_ muted: Bool) {
        progress.muted = muted
        persist()
    }

    // MARK: - Grown-ups settings

    /// Opens the grown-ups settings flow at its gate.
    ///
    /// Nothing priced, external or destructive renders until
    /// `passSettingsGate()`: the cover shows `ParentalGateView` while
    /// `settingsPassed` is false.
    func requestSettings() {
        settingsPassed = false
        settingsPresented = true
    }

    /// A correct answer on the settings gate swaps the cover to the settings.
    func passSettingsGate() {
        settingsPassed = true
    }

    /// Closing or cancelling settings resets both flags and dismisses the cover.
    func closeSettings() {
        settingsPassed = false
        settingsPresented = false
    }

    // MARK: - Language

    /// Stores the child's explicit language override (`nil` means system) and
    /// reloads the pack, locale and strings so Home and settings update at once.
    ///
    /// The idempotent guard is reset first: this is the one deliberate reload.
    /// A normal `load()` after it is a no-op again.
    func setLanguageOverride(_ code: String?) {
        progress.languageOverride = code
        persist()

        didLoad = false
        load()
    }

    // MARK: - Progress reset

    /// Clears every level and recent game on this device, keeping the child's
    /// language and mute choices. The view confirms before calling this.
    func resetProgress() {
        progress.cleared = [:]
        progress.lastPlayed = [:]
        persist()
    }

    /// A correct answer on the parental gate opens the paywall.
    func passGate() {
        gatePassed = true
    }

    /// Closing or cancelling the gate/paywall resets both flags and dismisses
    /// the cover.
    func closePaywall() {
        gatePassed = false
        lockedGame = nil
    }

    /// A verified purchase (or restore) closes the cover and opens the level
    /// picker for the game that started the flow.
    ///
    /// `PaywallView` already delivers `onUnlocked` once per acquisition; the
    /// route check keeps a defensive duplicate from pushing twice.
    func handleUnlocked(_ game: GameContent) {
        gatePassed = false
        lockedGame = nil

        let route = AppRoute.levels(gameID: game.id)
        guard path.last != route else { return }
        path.append(route)
    }

    // MARK: - Persistence

    /// Saves progress. A read-only or full disk never crashes the app or loses
    /// the in-memory session; the next successful write persists it.
    private func persist() {
        do {
            try progressStore.save(progress)
        } catch {
            // Deliberately contained: a child can keep playing.
        }
    }
}

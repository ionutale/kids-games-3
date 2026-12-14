import SwiftUI

/// The app's root: Home inside the typed navigation stack, plus the DEBUG
/// launch hooks.
///
/// The `-paywallHarness` and `-homeFixture` branches are temporary. Task 24
/// folds every debug launch flag into `DebugHooks`; until then they stay here,
/// compiled only under `#if DEBUG`, and Release ignores both.
struct RootView: View {
    @State private var model: AppModel

    init() {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-homeFixture") {
            _model = State(initialValue: Self.makeHomeFixtureModel())
        } else {
            _model = State(initialValue: AppModel())
        }
        #else
        _model = State(initialValue: AppModel())
        #endif
    }

    var body: some View {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-paywallHarness") {
            // Task 18's temporary hook, kept for `GatePaywallTests`.
            PaywallHarness()
        } else {
            AppRootView(model: model)
        }
        #else
        AppRootView(model: model)
        #endif
    }

    #if DEBUG
    /// The `-homeFixture` seed: a throw-away store in the temporary directory,
    /// never Application Support.
    ///
    /// `count-fruit` has three cleared levels, `memory` one, `days-week` five
    /// (so its fill levels are open) and `jigsaw` seven (so the compact
    /// six-column level eight board is reachable); the three fixture games are
    /// the most recent plays (now, −1 min, −2 min). `adding` is paid, so it stays
    /// locked. `small-big`, `days-week`, `sort-color` and `spell-word` are opened
    /// through the content override below for the sequence/special UI flows.
    /// Task 24 replaces this with a `DebugHooks` fixture.
    private static func makeHomeFixtureModel() -> AppModel {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: "LumiHomeFixture-\(UUID().uuidString)", directoryHint: .isDirectory)
        let store = ProgressStore(directory: directory)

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

        // `small-big`, `days-week`, `sort-color` and `spell-word` are paid, but
        // the sequence/special UI flows need their boards. The fixture opens
        // exactly those four so `adding` stays locked, which the Home tests
        // assert. `memory` and `jigsaw` are already free and use the real free
        // path. Task 24 folds this into DebugHooks.
        let catalog = ContentCatalog(
            unlockedGameIDs: ["small-big", "days-week", "sort-color", "spell-word"]
        )
        return AppModel(catalog: catalog, progressStore: store)
    }
    #endif
}

/// The production shell: one typed `NavigationStack` and the gate → paywall
/// full-screen cover.
///
/// Home is the root; `AppRoute` names the three pushed screens. Selecting a paid
/// game sets `lockedGame`, which presents `ParentalGateView`; a correct answer
/// sets `gatePassed` and swaps the cover to `PaywallView`. Closing or cancelling
/// resets both flags, and a verified unlock closes the cover and pushes that
/// game's level picker.
struct AppRootView: View {
    let model: AppModel

    var body: some View {
        @Bindable var model = model

        NavigationStack(path: $model.path) {
            HomeView(model: model)
                .navigationDestination(for: AppRoute.self) { route in
                    destination(for: route, model: model)
                }
        }
        .tint(Theme.coralDeep)
        .fullScreenCover(item: $model.lockedGame) { game in
            LockedGameFlow(model: model, game: game)
        }
        .fullScreenCover(isPresented: $model.settingsPresented) {
            SettingsGateFlow(model: model)
        }
        .task {
            await model.start()
        }
    }

    @ViewBuilder
    private func destination(for route: AppRoute, model: AppModel) -> some View {
        switch route {
        case .allGames:
            AllGamesView(model: model)
        case .levels(let gameID):
            if let game = model.game(id: gameID) {
                LevelPickerView(model: model, game: game)
            } else {
                MissingGameView(model: model)
            }
        case .game(let gameID, let level):
            if let game = model.game(id: gameID),
               let content = game.levels.first(where: { $0.level == level }) {
                // The route element is replaced in place on "next level"; the
                // explicit id gives the new level a fresh shell instead of
                // reusing the completed level's @State.
                GameScreen(model: model, game: game, level: content)
                    .id("\(gameID)-\(level)")
            } else {
                MissingGameView(model: model)
            }
        }
    }
}

/// The gate and paywall for one locked game, presented full screen.
private struct LockedGameFlow: View {
    let model: AppModel
    let game: GameContent

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    var body: some View {
        if model.gatePassed {
            PaywallView(
                strings: strings,
                manager: model.store,
                gatePassed: true,
                artKeys: GameArt.keys(for: game, limit: 5),
                onUnlocked: {
                    model.handleUnlocked(game)
                },
                onClose: {
                    model.closePaywall()
                }
            )
        } else {
            ParentalGateView(
                strings: strings,
                onPass: {
                    model.passGate()
                },
                onCancel: {
                    model.closePaywall()
                }
            )
        }
    }
}

/// The gate and settings for the grown-ups button, presented full screen.
///
/// The cover always starts on `ParentalGateView`: a correct answer flips
/// `settingsPassed` and swaps in `SettingsView`; closing either screen resets
/// both flags through `closeSettings()`.
private struct SettingsGateFlow: View {
    let model: AppModel

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    var body: some View {
        if model.settingsPassed {
            SettingsView(
                app: model,
                onClose: {
                    model.closeSettings()
                }
            )
        } else {
            ParentalGateView(
                strings: strings,
                onPass: {
                    model.passSettingsGate()
                },
                onCancel: {
                    model.closeSettings()
                }
            )
        }
    }
}

/// A route can only name an id the loaded pack contained. If the pack changed
/// while the app was running, explain it instead of crashing.
private struct MissingGameView: View {
    let model: AppModel

    var body: some View {
        ZStack {
            CreamBackground()
            Text(model.strings?["contentError"] ?? "Content unavailable")
                .font(Theme.font(22, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .multilineTextAlignment(.center)
                .padding(24)
        }
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
    }
}

#if DEBUG
#Preview {
    RootView()
}
#endif

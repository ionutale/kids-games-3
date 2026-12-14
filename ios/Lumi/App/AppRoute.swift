import Foundation

/// Every pushed destination in the app's single navigation stack.
///
/// The stack is typed (`.navigationDestination(for: AppRoute.self)`), so a
/// screen can only be reached through a route the shell understands. Task 20
/// adds the game route; Task 19 ships Home, All games and the level picker.
enum AppRoute: Hashable {
    /// The grouped, filterable catalogue.
    case allGames
    /// The ten levels of one game.
    case levels(gameID: String)
}

/// The level a child tapped on the level picker.
///
/// Task 19 only records the choice: the tile calls `AppModel.selectLevel`, which
/// marks the game as played, saves progress and publishes this value. The game
/// shell in Task 20 observes it and opens the level, so Home never pretends to
/// have a game screen it does not own.
struct PendingLevel: Hashable, Identifiable {
    let gameID: String
    let level: Int

    var id: String { "\(gameID)-\(level)" }
}

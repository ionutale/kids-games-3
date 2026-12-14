import Foundation

/// Every pushed destination in the app's single navigation stack.
///
/// The stack is typed (`.navigationDestination(for: AppRoute.self)`), so a
/// screen can only be reached through a route the shell understands. The game
/// route carries both the game and the level, so the shell never needs a second
/// piece of pending state.
enum AppRoute: Hashable {
    /// The grouped, filterable catalogue.
    case allGames
    /// The ten levels of one game.
    case levels(gameID: String)
    /// One level of one game, played by the shared shell.
    case game(gameID: String, level: Int)
}

/// What the player may open: the free set, or the whole catalogue.
///
/// This type deliberately carries no UI state. `StoreKitManager` owns the
/// purchase lifecycle; `Entitlement` answers only the access question so every
/// screen and test shares one rule: free games are always playable, everything
/// else needs the one-time unlock.
enum Entitlement: Sendable, Equatable {
    case free
    case full

    /// Whether the one-time unlock is active.
    var isFullUnlocked: Bool {
        self == .full
    }

    /// Free games stay playable before StoreKit loads, offline, after a
    /// cancelled purchase and after a refund. Paid games need the unlock.
    func canPlay(_ game: GameContent) -> Bool {
        game.isFree || isFullUnlocked
    }
}

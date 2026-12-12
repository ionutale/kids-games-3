import Foundation
import Observation
import StoreKit

/// Loads the one-time unlock product, runs purchases and restore, and keeps a
/// verified entitlement for the app.
///
/// The unlock is granted only from `Transaction.currentEntitlements` (or a
/// verified transaction update), never from a price, a cached flag or an
/// unverified purchase result. Product loading failures leave the manager in
/// `.failed` while the free set stays playable through `entitlement`.
@MainActor
@Observable
final class StoreKitManager {
    enum State: Sendable, Equatable {
        /// The first product load has not finished yet.
        case loading
        /// StoreKit is reachable and the free set is the current tier.
        case free
        /// The one-time unlock is active.
        case full
        /// The product could not be loaded; the free set is still playable.
        case failed
    }

    /// The single non-consumable that unlocks the full catalogue.
    nonisolated static let productID = "com.aiu-media.lumi.full"

    private(set) var state: State = .loading
    private(set) var product: Product?
    /// Derived only from verified current entitlements.
    private(set) var entitlement: Entitlement = .free

    /// Test seam proving the transaction listener is started exactly once.
    private(set) var listenerStartCount = 0

    /// The store-formatted price of the loaded product, or `nil` until it
    /// loads. The paywall must show this value, never a hardcoded price.
    var displayPrice: String? {
        product?.displayPrice
    }

    private let productID: String
    private var productLoadFailed = false
    /// `Task` is Sendable; `nonisolated(unsafe)` lets the nonisolated `deinit`
    /// cancel the listener while every mutation still happens on the main actor.
    @ObservationIgnored
    private nonisolated(unsafe) var updatesTask: Task<Void, Never>?

    init(productID: String = StoreKitManager.productID) {
        self.productID = productID
    }

    deinit {
        updatesTask?.cancel()
    }

    // MARK: - Loading

    /// Starts the transaction listener and loads the product plus the current
    /// entitlement. Any load failure is contained: no throw, no crash.
    func load() async {
        startTransactionListener()
        state = .loading

        do {
            let products = try await Product.products(for: [productID])
            product = products.first { $0.id == productID }
            productLoadFailed = product == nil
        } catch {
            product = nil
            productLoadFailed = true
        }

        await refreshEntitlements()
    }

    // MARK: - Purchasing

    /// Starts a purchase and grants the unlock only after a verified result.
    ///
    /// Cancelling or a pending Ask to Buy leaves the current tier untouched.
    func purchase() async {
        startTransactionListener()
        guard let product else { return }

        do {
            switch try await product.purchase() {
            case .success(let verification):
                await apply(verification)
            case .userCancelled, .pending:
                break
            @unknown default:
                break
            }
        } catch StoreKitError.userCancelled {
            // A cancelled purchase is not a failure; the free set stays open.
        } catch {
            if entitlement != .full {
                state = .failed
            }
        }
    }

    /// Asks the App Store for the account's purchases and re-reads the verified
    /// entitlement. A sync error is contained because current entitlements are
    /// still the source of truth (and StoreKitTest may not support syncing).
    func restore() async {
        startTransactionListener()

        do {
            try await AppStore.sync()
        } catch {
            // Offline or unsupported in StoreKitTest: refresh below still finds
            // any entitlement the device already knows about.
        }

        await refreshEntitlements()
    }

    // MARK: - Entitlements

    /// Re-reads `Transaction.currentEntitlements` and derives the tier. Only
    /// verified, non-revoked transactions for this product count.
    func refreshEntitlements() async {
        var unlocked = false

        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result else { continue }
            guard
                transaction.productID == productID,
                transaction.revocationDate == nil
            else { continue }
            unlocked = true
        }

        entitlement = unlocked ? .full : .free
        if unlocked {
            state = .full
        } else {
            state = productLoadFailed ? .failed : .free
        }
    }

    /// Applies one verification result. Unverified transactions are ignored,
    /// so a failed signature check can never unlock the catalogue.
    @discardableResult
    func apply(_ result: VerificationResult<Transaction>) async -> Bool {
        guard case .verified(let transaction) = result else { return false }
        guard transaction.productID == productID else { return false }

        await transaction.finish()
        await refreshEntitlements()
        return true
    }

    // MARK: - Transaction listener

    /// Starts the long-lived `Transaction.updates` listener once. Repeated
    /// calls (from `load`, `purchase`, `restore` or the app) are no-ops.
    func startTransactionListener() {
        guard updatesTask == nil else { return }

        listenerStartCount += 1
        updatesTask = Task { [weak self] in
            for await result in Transaction.updates {
                guard let self else { return }
                await self.apply(result)
            }
        }
    }
}

import Foundation
import StoreKit
import StoreKitTest
import Testing
@testable import Lumi

/// Resolves the bundle that contains the `.storekit` fixture. The file is copied
/// into both the app and the unit-test bundle, so either lookup succeeds.
private final class StoreKitBundleToken {}

/// StoreKit test-session loading regressed on the iOS 26.4 and 26.5
/// simulators: `SKTestSession` logs `SKInternalErrorDomain Code=3`, cannot
/// save the configuration and every product lookup returns empty (FB22237318).
///
/// The purchase suite is disabled only on that known-bad range. It stays
/// enabled on 26.6 and later so a fix is re-tested instead of staying skipped
/// forever; revisit this guard when Apple ships the next 26.x runtime.
private enum StoreKitTestRuntime {
    static var hasKnownConfigurationBug: Bool {
        #if targetEnvironment(simulator)
        let version = ProcessInfo.processInfo.operatingSystemVersion
        return version.majorVersion == 26 && (4...5).contains(version.minorVersion)
        #else
        return false
        #endif
    }
}

@MainActor
private enum StoreKitHarness {
    static let productID = "com.aiu-media.lumi.full"

    /// A fresh StoreKit test session for one test: no transactions, no dialogs,
    /// and a predictable storefront and locale.
    static func makeSession(
        storefront: String = "USA",
        locale: String = "en_US"
    ) throws -> SKTestSession {
        let session = try SKTestSession(configurationFileNamed: "Lumi")
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true
        session.askToBuyEnabled = false
        session.storefront = storefront
        session.locale = Locale(identifier: locale)
        return session
    }

    static func makeManager(productID: String? = nil) -> StoreKitManager {
        StoreKitManager(productID: productID ?? self.productID)
    }

    static func games() throws -> [GameContent] {
        try GeneratedPack.pack("en").games
    }

    static func expectOnlyFreeGamesPlayable(
        _ entitlement: Entitlement,
        comment: Comment? = nil
    ) throws {
        let games = try games()
        #expect(games.filter(\.isFree).count == 15, comment ?? "the generated pack has 15 free games")

        for game in games {
            #expect(
                entitlement.canPlay(game) == game.isFree,
                comment ?? "\(game.id) free=\(game.isFree) must match the free tier"
            )
        }
    }

    static func expectEveryGamePlayable(
        _ entitlement: Entitlement,
        comment: Comment? = nil
    ) throws {
        for game in try games() {
            #expect(entitlement.canPlay(game), comment ?? "\(game.id) must be unlocked")
        }
    }

    static func storeKitConfiguration() throws -> [String: Any] {
        let bundles = [Bundle.main, Bundle(for: StoreKitBundleToken.self)]
        let url = try #require(
            bundles.lazy.compactMap { $0.url(forResource: "Lumi", withExtension: "storekit") }.first,
            "Lumi.storekit must be bundled with the app or tests"
        )
        let data = try Data(contentsOf: url)
        return try #require(
            try JSONSerialization.jsonObject(with: data) as? [String: Any],
            "Lumi.storekit must contain a JSON object"
        )
    }

    /// Polls until a condition holds, for StoreKit changes that propagate
    /// asynchronously (a refund on iOS 27 updates entitlements slightly later).
    static func waitUntil(
        timeout: Duration = .seconds(5),
        _ condition: @MainActor () async -> Bool
    ) async -> Bool {
        let deadline = ContinuousClock.now + timeout
        while ContinuousClock.now < deadline {
            if await condition() { return true }
            try? await Task.sleep(for: .milliseconds(100))
        }
        return await condition()
    }
}

/// StoreKit tests share one process-wide test environment. The parent
/// `.serialized` trait orders both child suites and all their tests, so a
/// configuration test can never reset or clear the environment while a live
/// purchase test holds a transaction.
@MainActor
@Suite(.serialized)
struct StoreKitSuites {
    /// Product configuration, empty-store behaviour and listener lifetime. These do
    /// not depend on a working live transaction, so they run on every runtime.
    @MainActor
    @Suite(.serialized)
    struct StoreKitConfigurationTests {
        @Test func productIdentifierIsTheAppStoreConnectIdentifier() {
            #expect(StoreKitManager.productID == "com.aiu-media.lumi.full")
            #expect(StoreKitHarness.productID == StoreKitManager.productID)
        }

        @Test func configurationShipsOneSharedNonConsumableAtFourNinetyNine() throws {
            let configuration = try StoreKitHarness.storeKitConfiguration()
            let products = try #require(configuration["products"] as? [[String: Any]])
            #expect(products.count == 1)

            let product = try #require(products.first)
            #expect(product["productID"] as? String == StoreKitHarness.productID)
            #expect(product["type"] as? String == "NonConsumable")
            #expect(product["familyShareable"] as? Bool == true)
            #expect(product["displayPrice"] as? String == "4.99")
        }

        @Test func missingProductDoesNotCrashAndKeepsTheFreeSet() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            let manager = StoreKitHarness.makeManager(productID: "com.aiu-media.lumi.missing")
            await manager.load()

            #expect(manager.product == nil)
            #expect(manager.displayPrice == nil)
            #expect(manager.state == .failed)
            #expect(manager.entitlement == .free)
            try StoreKitHarness.expectOnlyFreeGamesPlayable(manager.entitlement)
        }

        @Test func offlineProductLoadDoesNotCrashAndKeepsTheFreeSet() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            try await session.setSimulatedError(
                SKTestFailures.LoadProducts.generic(.networkError(URLError(.notConnectedToInternet))),
                forAPI: .loadProducts
            )

            // A product id that no earlier test loaded, so StoreKit cannot answer
            // from its product cache instead of honoring the simulated failure.
            let manager = StoreKitHarness.makeManager(productID: "com.aiu-media.lumi.offline")
            await manager.load()

            #expect(manager.product == nil)
            #expect(manager.state == .failed)
            #expect(manager.entitlement == .free)
            try StoreKitHarness.expectOnlyFreeGamesPlayable(manager.entitlement)
        }

        @Test func transactionListenerStartsExactlyOnce() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            let manager = StoreKitHarness.makeManager()
            await manager.load()
            #expect(manager.listenerStartCount == 1)

            manager.startTransactionListener()
            manager.startTransactionListener()

            #expect(manager.listenerStartCount == 1)
        }
    }

    /// The live StoreKit path: real products, purchases, restore, refund and
    /// entitlement derivation through StoreKitTest.
    @MainActor
    @Suite(
        .serialized,
        .disabled(
            if: StoreKitTestRuntime.hasKnownConfigurationBug,
            "iOS 26.4/26.5 simulator cannot load a StoreKit test configuration under xcodebuild (SKInternalErrorDomain Code=3, FB22237318). Run this suite on the iOS 18.5 floor or iOS 27.2."
        )
    )
    struct StoreKitTests {
        @Test func productLoadsAsNonConsumableWithTheStoreFormattedPrice() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            let manager = StoreKitHarness.makeManager()
            await manager.load()

            #expect(manager.state == .free)
            let product = try #require(manager.product)
            #expect(product.id == StoreKitHarness.productID)
            #expect(product.type == .nonConsumable)
            #expect(!product.displayPrice.isEmpty)
            #expect(manager.displayPrice == product.displayPrice)
            #expect(abs(product.price - 4.99) < 0.001)
            #expect(product.displayPrice.contains("$"))
            #expect(product.displayPrice.contains("4.99"))
        }

        @Test func euroStorefrontFormatsTheConfiguredEuroPrice() async throws {
            let session = try StoreKitHarness.makeSession(storefront: "ITA", locale: "it_IT")
            defer { session.clearTransactions() }

            let manager = StoreKitHarness.makeManager()
            await manager.load()

            let product = try #require(manager.product)
            #expect(product.displayPrice.contains("€"))
            #expect(product.displayPrice.contains("4,99"))
            #expect(manager.displayPrice == product.displayPrice)
        }

        @Test func freshStateUnlocksExactlyTheFifteenFreeGames() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            let manager = StoreKitHarness.makeManager()
            await manager.load()

            #expect(manager.state == .free)
            #expect(manager.entitlement == .free)
            #expect(!manager.entitlement.isFullUnlocked)
            try StoreKitHarness.expectOnlyFreeGamesPlayable(manager.entitlement)
        }

        @Test func purchaseUnlocksEveryGame() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            let manager = StoreKitHarness.makeManager()
            await manager.load()
            #expect(manager.state == .free)

            await manager.purchase()

            #expect(manager.state == .full)
            #expect(manager.entitlement == .full)
            #expect(manager.entitlement.isFullUnlocked)
            try StoreKitHarness.expectEveryGamePlayable(manager.entitlement)
        }

        @Test func cancelledPurchaseKeepsTheFreeSetPlayable() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            try await session.setSimulatedError(
                SKTestFailures.Purchase.generic(.userCancelled),
                forAPI: .purchase
            )

            let manager = StoreKitHarness.makeManager()
            await manager.load()
            await manager.purchase()

            #expect(manager.state == .free)
            #expect(manager.entitlement == .free)
            try StoreKitHarness.expectOnlyFreeGamesPlayable(manager.entitlement)
        }

        @Test func restoreFindsAnExistingEntitlement() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            // The purchase happens outside the manager, like a purchase made on
            // another device that AppStore.sync() discovers.
            _ = try await session.buyProduct(identifier: StoreKitHarness.productID)

            let manager = StoreKitHarness.makeManager()
            await manager.restore()

            #expect(manager.state == .full)
            #expect(manager.entitlement == .full)
            try StoreKitHarness.expectEveryGamePlayable(manager.entitlement)
        }

        @Test func refundLocksTheFullSetAgain() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            _ = try await session.buyProduct(identifier: StoreKitHarness.productID)

            let manager = StoreKitHarness.makeManager()
            await manager.load()
            #expect(manager.state == .full)

            let identifier = try #require(session.allTransactions().first?.identifier)
            try session.refundTransaction(identifier: identifier)

            let relocked = await StoreKitHarness.waitUntil {
                await manager.refreshEntitlements()
                return manager.state == .free
            }

            #expect(relocked, "the refund must revoke the entitlement")
            #expect(manager.state == .free)
            #expect(manager.entitlement == .free)
            try StoreKitHarness.expectOnlyFreeGamesPlayable(manager.entitlement)
        }

        @Test func unverifiedTransactionNeverUnlocks() async throws {
            let session = try StoreKitHarness.makeSession()
            defer { session.clearTransactions() }

            let transaction = try await session.buyProduct(identifier: StoreKitHarness.productID)

            let manager = StoreKitHarness.makeManager()
            // The real transaction, marked unverified the way StoreKit reports a
            // failed signature check.
            await manager.apply(.unverified(transaction, .invalidSignature))

            #expect(manager.entitlement == .free)
            #expect(!manager.entitlement.isFullUnlocked)
            try StoreKitHarness.expectOnlyFreeGamesPlayable(manager.entitlement)
        }
    }
}

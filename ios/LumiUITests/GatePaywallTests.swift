import StoreKitTest
import XCTest

/// The direct purchase flow behind the arithmetic parental gate.
///
/// The app is launched through the DEBUG-only `-paywallHarness` branch until
/// Task 19 wires the real Home. The gate and paywall are the production views.
@MainActor
final class GatePaywallTests: XCTestCase {
    private static let fullProductID = "com.aiu-media.lumi.full"

    private struct LocalizedPack: Decodable {
        struct UI: Decodable {
            let values: [String: String]
        }

        let ui: UI
    }

    /// StoreKit test configurations do not load on the iOS 26.4/26.5 simulator
    /// (SKInternalErrorDomain Code=3, FB22237318 — the same guard Task 17 uses).
    private static var hasKnownConfigurationBug: Bool {
        #if targetEnvironment(simulator)
        let version = ProcessInfo.processInfo.operatingSystemVersion
        return version.majorVersion == 26 && (4...5).contains(version.minorVersion)
        #else
        return false
        #endif
    }

    // MARK: - Harness

    private func launchHarness() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-paywallHarness"]
        app.launch()
        return app
    }

    /// A real StoreKit test session for the app under test. UI tests configure
    /// the shared StoreKit Test environment, which the launched app uses.
    private func makeSession() -> SKTestSession? {
        guard !Self.hasKnownConfigurationBug else { return nil }
        guard let session = try? SKTestSession(configurationFileNamed: "Lumi") else { return nil }
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true
        session.askToBuyEnabled = false
        session.storefront = "USA"
        session.locale = Locale(identifier: "en_US")
        return session
    }

    private func openGate(_ app: XCUIApplication, file: StaticString = #filePath, line: UInt = #line) {
        let card = app.buttons["harness.lockedGame"]
        XCTAssertTrue(card.waitForExistence(timeout: 20), "locked game card", file: file, line: line)
        card.tap()

        XCTAssertTrue(
            app.staticTexts["gate.title"].waitForExistence(timeout: 5),
            "the gate title", file: file, line: line
        )
        XCTAssertTrue(app.staticTexts["gate.expression"].exists, "the sum", file: file, line: line)
    }

    private func gateOperands(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) -> (left: Int, right: Int) {
        let expression = app.staticTexts["gate.expression"]
        XCTAssertTrue(expression.waitForExistence(timeout: 5), "gate expression", file: file, line: line)

        let numbers = expression.label
            .split(whereSeparator: { !$0.isNumber })
            .compactMap { Int($0) }
        XCTAssertEqual(numbers.count, 2, "expression '\(expression.label)' has two operands", file: file, line: line)
        guard numbers.count == 2 else { return (5, 5) }
        return (numbers[0], numbers[1])
    }

    private func answerButton(_ app: XCUIApplication, value: Int) -> XCUIElement {
        app.buttons["gate.answer.\(value)"]
    }

    private func tapCorrectAnswer(_ app: XCUIApplication, file: StaticString = #filePath, line: UInt = #line) {
        let operands = gateOperands(app, file: file, line: line)
        let sum = operands.left + operands.right
        let button = answerButton(app, value: sum)
        XCTAssertTrue(button.waitForExistence(timeout: 5), "answer \(sum)", file: file, line: line)
        button.tap()
    }

    private func openPaywall(_ app: XCUIApplication, file: StaticString = #filePath, line: UInt = #line) {
        openGate(app, file: file, line: line)
        tapCorrectAnswer(app, file: file, line: line)
        XCTAssertTrue(
            app.staticTexts["paywall.title"].waitForExistence(timeout: 10),
            "the paywall after a correct answer", file: file, line: line
        )
    }

    private func firstGateAnswer(excluding value: Int, in app: XCUIApplication) -> Int? {
        for candidate in 0...30 where candidate != value {
            if answerButton(app, value: candidate).exists { return candidate }
        }
        return nil
    }

    private func makeHittable(_ element: XCUIElement, in app: XCUIApplication) {
        for _ in 0..<5 where !element.isHittable {
            app.swipeUp()
        }
    }

    /// The generated `paywallLoading` copy for the locale this run uses, read
    /// from the same source pack the app bundle ships. Falls back to the key,
    /// which is what `UIStrings` shows for a missing value.
    private func paywallLoadingCopy() -> String {
        let testFile = URL(fileURLWithPath: #filePath)
        let iosRoot = testFile.deletingLastPathComponent().deletingLastPathComponent()
        let contentDirectory = iosRoot.appendingPathComponent("Generated/Content")

        let preferred = Locale.preferredLanguages.first?
            .split(separator: "-")
            .first
            .map { String($0).lowercased() }

        var locales = ["en"]
        if let preferred, !locales.contains(preferred) {
            locales.insert(preferred, at: 0)
        }

        for locale in locales {
            let url = contentDirectory.appendingPathComponent("content.\(locale).json")
            guard
                let data = try? Data(contentsOf: url),
                let pack = try? JSONDecoder().decode(LocalizedPack.self, from: data),
                let loading = pack.ui.values["paywallLoading"]
            else { continue }
            return loading
        }

        return "paywallLoading"
    }

    /// The DEBUG harness counts `onUnlocked` calls. A second callback would
    /// make this label "2", which the review flagged for in-app purchase and
    /// restore.
    private func assertUnlockNotifiedExactlyOnce(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) async {
        let count = app.staticTexts["harness.unlockCount"]
        XCTAssertTrue(count.waitForExistence(timeout: 10), "unlock counter", file: file, line: line)
        XCTAssertEqual(count.label, "1", "the unlock callback fired exactly once", file: file, line: line)

        try? await Task.sleep(for: .seconds(2))
        XCTAssertEqual(
            count.label,
            "1",
            "a late second unlock callback would change the counter",
            file: file,
            line: line
        )
    }

    private func waitUntil(
        timeout: TimeInterval,
        _ condition: () -> Bool
    ) async -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if condition() { return true }
            try? await Task.sleep(for: .milliseconds(200))
        }
        return condition()
    }

    /// Without a StoreKit test configuration the simulator may ask for an Apple
    /// Account before `AppStore.sync()` returns. Dismissing the system alert lets
    /// restore finish and report its outcome.
    private func dismissStoreAuthenticationAlert() {
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let alert = springboard.alerts.firstMatch
        guard alert.exists else { return }

        for title in ["Cancel", "Not Now", "Annulla", "Abbrechen", "Anulează"] {
            let button = alert.buttons[title]
            if button.exists {
                button.tap()
                return
            }
        }

        let buttons = alert.buttons
        if buttons.count > 0 {
            buttons.element(boundBy: buttons.count - 1).tap()
        }
    }

    // MARK: - Gate

    func test1_lockedCardOpensTheGateWithNoPurchaseControlsOrLinks() {
        let app = launchHarness()

        let card = app.buttons["harness.lockedGame"]
        XCTAssertTrue(card.waitForExistence(timeout: 20), "the locked game card")

        // Nothing purchasable or external exists before the gate.
        XCTAssertFalse(app.staticTexts["paywall.price"].exists)
        XCTAssertFalse(app.buttons["paywall.buy"].exists)
        XCTAssertFalse(app.buttons["paywall.restore"].exists)
        XCTAssertFalse(app.buttons["paywall.privacy"].exists)
        XCTAssertFalse(app.buttons["paywall.support"].exists)

        openGate(app)

        XCTAssertTrue(app.buttons["gate.cancel"].exists, "the gate can be cancelled")
        XCTAssertFalse(app.staticTexts["paywall.price"].exists)
        XCTAssertFalse(app.buttons["paywall.buy"].exists)
        XCTAssertFalse(app.buttons["paywall.restore"].exists)
        XCTAssertFalse(app.buttons["paywall.privacy"].exists)
        XCTAssertFalse(app.buttons["paywall.support"].exists)
    }

    func test2_wrongAnswerKeepsTheGateLocked() {
        let app = launchHarness()
        openGate(app)

        let operands = gateOperands(app)
        let sum = operands.left + operands.right
        let wrong = firstGateAnswer(excluding: sum, in: app)
        XCTAssertNotNil(wrong, "the gate offers a wrong answer")
        guard let wrong else { return }

        answerButton(app, value: wrong).tap()

        XCTAssertTrue(app.staticTexts["gate.title"].waitForExistence(timeout: 5), "the gate stays open")
        XCTAssertTrue(app.staticTexts["gate.expression"].exists, "a new problem is shown")
        XCTAssertFalse(
            app.staticTexts["paywall.title"].waitForExistence(timeout: 1),
            "a wrong answer must not open the paywall"
        )
    }

    func test3_correctAnswerShowsThePaywall() {
        let app = launchHarness()
        openPaywall(app)

        XCTAssertTrue(app.staticTexts["paywall.title"].exists)
        XCTAssertTrue(app.buttons["paywall.close"].exists)
    }

    // MARK: - Price and purchase controls

    func test4_priceComesFromTheStoreOrShowsUnavailableOnTheBuggyRuntime() async throws {
        let session = makeSession()
        defer { session?.clearTransactions() }

        let app = launchHarness()
        openPaywall(app)

        let buy = app.buttons["paywall.buy"]
        XCTAssertTrue(buy.waitForExistence(timeout: 10), "the Buy button")

        if Self.hasKnownConfigurationBug {
            let unavailable = app.staticTexts["paywall.storeUnavailable"]
            XCTAssertTrue(
                unavailable.waitForExistence(timeout: 20),
                "iOS 26.4/26.5 cannot load the test configuration, so the store is unavailable"
            )
            XCTAssertFalse(buy.isEnabled, "Buy is disabled without a product")
            XCTAssertFalse(app.staticTexts["paywall.price"].exists, "no price without a product")
        } else {
            let price = app.staticTexts["paywall.price"]
            XCTAssertTrue(price.waitForExistence(timeout: 30), "a store-formatted price")

            let enabled = await waitUntil(timeout: 30) { buy.isEnabled }
            XCTAssertTrue(enabled, "Buy enables once the product and price load")
            XCTAssertFalse(price.label.isEmpty)
            XCTAssertNotEqual(
                price.label,
                paywallLoadingCopy(),
                "the real displayPrice replaced the localized loading placeholder"
            )
            XCTAssertFalse(app.staticTexts["paywall.storeUnavailable"].exists)
        }
    }

    func test5_restoreIsAvailableAndReportsAnOutcome() async throws {
        let session = makeSession()
        defer { session?.clearTransactions() }

        let app = launchHarness()
        openPaywall(app)

        let restore = app.buttons["paywall.restore"]
        XCTAssertTrue(restore.waitForExistence(timeout: 10), "the Restore button")
        makeHittable(restore, in: app)
        restore.tap()

        let message = app.staticTexts["paywall.restoreMessage"]
        let appeared = await waitUntil(timeout: 30) {
            dismissStoreAuthenticationAlert()
            return message.exists
        }
        XCTAssertTrue(appeared, "a restore outcome is shown")
        XCTAssertFalse(message.label.isEmpty)
        XCTAssertTrue(app.state == .runningForeground, "restore did not crash the app")
    }

    func test6_privacyAndSupportAreOnlyBehindTheGate() {
        let app = launchHarness()

        XCTAssertTrue(app.buttons["harness.lockedGame"].waitForExistence(timeout: 20))
        XCTAssertFalse(app.buttons["paywall.privacy"].exists)
        XCTAssertFalse(app.buttons["paywall.support"].exists)

        openPaywall(app)

        XCTAssertTrue(app.buttons["paywall.privacy"].exists, "privacy is available on the paywall")
        XCTAssertTrue(app.buttons["paywall.support"].exists, "support is available on the paywall")
    }

    // MARK: - External StoreKit transaction

    /// The deferred Task 17 StoreKit UI flow: buy through the real
    /// `SKTestSession` while the paywall is open and prove the app's verified
    /// transaction listener unlocks it.
    func test7_externalStoreKitPurchaseUnlocksTheOpenPaywall() async throws {
        try XCTSkipIf(
            Self.hasKnownConfigurationBug,
            "iOS 26.4/26.5 cannot load a StoreKit test configuration under xcodebuild (FB22237318)"
        )

        guard let session = makeSession() else {
            throw XCTSkip("SKTestSession could not load Lumi.storekit on this runtime")
        }
        defer { session.clearTransactions() }

        let app = launchHarness()
        openPaywall(app)

        let buy = app.buttons["paywall.buy"]
        XCTAssertTrue(buy.waitForExistence(timeout: 10))
        let loaded = await waitUntil(timeout: 30) { buy.isEnabled }
        XCTAssertTrue(loaded, "the app loaded the product before the external purchase")

        let transaction = try await session.buyProduct(identifier: Self.fullProductID)
        XCTAssertEqual(transaction.productID, Self.fullProductID)
        XCTAssertNil(transaction.revocationDate)

        let unlocked = app.staticTexts["harness.unlocked"]
        XCTAssertTrue(
            unlocked.waitForExistence(timeout: 30),
            "the app received the verified transaction and unlocked"
        )
        await assertUnlockNotifiedExactlyOnce(app)
    }

    /// The in-app Buy path uses `manager.purchase()`; `onChange` and the direct
    /// post-await check both observe the full entitlement, so the one-shot guard
    /// must keep the owner callback at exactly one.
    func test8_inAppPurchaseNotifiesUnlockExactlyOnce() async throws {
        try XCTSkipIf(
            Self.hasKnownConfigurationBug,
            "iOS 26.4/26.5 cannot load a StoreKit test configuration under xcodebuild (FB22237318)"
        )

        guard let session = makeSession() else {
            throw XCTSkip("SKTestSession could not load Lumi.storekit on this runtime")
        }
        defer { session.clearTransactions() }

        let app = launchHarness()
        openPaywall(app)

        let buy = app.buttons["paywall.buy"]
        XCTAssertTrue(buy.waitForExistence(timeout: 10))
        let loaded = await waitUntil(timeout: 30) { buy.isEnabled }
        XCTAssertTrue(loaded, "the product loaded before the in-app purchase")

        makeHittable(buy, in: app)
        buy.tap()

        let unlocked = app.staticTexts["harness.unlocked"]
        XCTAssertTrue(unlocked.waitForExistence(timeout: 30), "the in-app purchase unlocked")
        await assertUnlockNotifiedExactlyOnce(app)
    }

    /// A successful restore also notifies the owner. The transaction exists
    /// before the app launches, so the restore path (not the transaction
    /// listener) is the one that delivers the unlock while the paywall is open.
    func test9_restoreNotifiesUnlockExactlyOnce() async throws {
        try XCTSkipIf(
            Self.hasKnownConfigurationBug,
            "iOS 26.4/26.5 cannot load a StoreKit test configuration under xcodebuild (FB22237318)"
        )

        guard let session = makeSession() else {
            throw XCTSkip("SKTestSession could not load Lumi.storekit on this runtime")
        }
        defer { session.clearTransactions() }

        _ = try await session.buyProduct(identifier: Self.fullProductID)

        let app = launchHarness()
        openPaywall(app)

        let restore = app.buttons["paywall.restore"]
        XCTAssertTrue(restore.waitForExistence(timeout: 10))
        makeHittable(restore, in: app)
        restore.tap()

        let unlocked = app.staticTexts["harness.unlocked"]
        XCTAssertTrue(unlocked.waitForExistence(timeout: 30), "restore unlocked the paywall")

        let message = app.staticTexts["paywall.restoreMessage"]
        XCTAssertTrue(message.waitForExistence(timeout: 10), "restore reports its outcome")
        await assertUnlockNotifiedExactlyOnce(app)
    }
}

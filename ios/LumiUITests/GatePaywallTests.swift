import StoreKitTest
import XCTest

/// The direct purchase flow behind the arithmetic parental gate, on the real
/// DEBUG `-homeFixture` Home.
///
/// Home is the production screen and `adding` is a real paid card, so the flow
/// is exactly a child's: Home → locked `adding` → parental gate → paywall. The
/// fixture seeds progress only; it never changes a game's free/paid flag. A
/// verified purchase closes the cover and routes to `adding`'s level picker,
/// which replaces Task 18's temporary `-paywallHarness` surface.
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

    // MARK: - Launch and navigation

    private func launchFixture() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-homeFixture"]
        app.launch()
        return app
    }

    /// Identifiers may sit on a button, a static text or a container; ask any
    /// element type so the tests do not depend on SwiftUI's accessibility
    /// collapsing.
    private func element(_ app: XCUIApplication, _ identifier: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: identifier).firstMatch
    }

    @discardableResult
    private func waitForHome(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) -> XCUIElement {
        let area = element(app, "home.area.numbers")
        XCTAssertTrue(area.waitForExistence(timeout: 20), "Home loads", file: file, line: line)
        return area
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

    private func openGate(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        waitForHome(app, file: file, line: line)

        let card = element(app, "home.game.adding")
        XCTAssertTrue(card.waitForExistence(timeout: 10), "the locked adding card", file: file, line: line)
        XCTAssertTrue(element(app, "home.lock.adding").exists, "adding shows its lock", file: file, line: line)
        card.tap()

        XCTAssertTrue(
            app.staticTexts["gate.title"].waitForExistence(timeout: 10),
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

    /// The production unlock signal: `AppModel.handleUnlocked` closes the cover
    /// and routes to that game's level picker. A second callback cannot stack a
    /// duplicate route (the model and `PaywallView`'s one-shot flag both guard
    /// it), so the visible proof is the picker appearing once and staying put.
    private func assertUnlockOpensTheAddingLevelPicker(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) async {
        let title = app.staticTexts["levels.title"]
        XCTAssertTrue(
            title.waitForExistence(timeout: 30),
            "the verified unlock opens adding's level picker", file: file, line: line
        )
        XCTAssertTrue(app.buttons["level.1"].waitForExistence(timeout: 5), "level one opens", file: file, line: line)
        XCTAssertFalse(app.staticTexts["paywall.title"].exists, "the paywall is dismissed", file: file, line: line)

        try? await Task.sleep(for: .seconds(2))
        XCTAssertTrue(title.exists, "the picker stays; a duplicate callback cannot stack it", file: file, line: line)
        XCTAssertEqual(app.state, .runningForeground, "the unlock did not crash the app", file: file, line: line)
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
        let app = launchFixture()
        waitForHome(app)

        let card = element(app, "home.game.adding")
        XCTAssertTrue(card.waitForExistence(timeout: 10), "the locked game card")
        XCTAssertTrue(element(app, "home.lock.adding").exists, "the card shows its lock badge")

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
        let app = launchFixture()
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
        let app = launchFixture()
        openPaywall(app)

        XCTAssertTrue(app.staticTexts["paywall.title"].exists)
        XCTAssertTrue(app.buttons["paywall.close"].exists)
    }

    // MARK: - Price and purchase controls

    func test4_priceComesFromTheStoreOrShowsUnavailableOnTheBuggyRuntime() async throws {
        let session = makeSession()
        defer { session?.clearTransactions() }

        let app = launchFixture()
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

        let app = launchFixture()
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
        let app = launchFixture()
        waitForHome(app)

        XCTAssertTrue(element(app, "home.game.adding").waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["paywall.privacy"].exists)
        XCTAssertFalse(app.buttons["paywall.support"].exists)

        openPaywall(app)

        XCTAssertTrue(app.buttons["paywall.privacy"].exists, "privacy is available on the paywall")
        XCTAssertTrue(app.buttons["paywall.support"].exists, "support is available on the paywall")
    }

    // MARK: - External StoreKit transaction

    /// The deferred Task 17 StoreKit UI flow: buy through the real
    /// `SKTestSession` while the paywall is open and prove the app's verified
    /// transaction listener unlocks it and opens `adding`.
    func test7_externalStoreKitPurchaseUnlocksAndOpensTheLevelPicker() async throws {
        try XCTSkipIf(
            Self.hasKnownConfigurationBug,
            "iOS 26.4/26.5 cannot load a StoreKit test configuration under xcodebuild (FB22237318)"
        )

        guard let session = makeSession() else {
            throw XCTSkip("SKTestSession could not load Lumi.storekit on this runtime")
        }
        defer { session.clearTransactions() }

        let app = launchFixture()
        openPaywall(app)

        let buy = app.buttons["paywall.buy"]
        XCTAssertTrue(buy.waitForExistence(timeout: 10))
        let loaded = await waitUntil(timeout: 30) { buy.isEnabled }
        XCTAssertTrue(loaded, "the app loaded the product before the external purchase")

        let transaction = try await session.buyProduct(identifier: Self.fullProductID)
        XCTAssertEqual(transaction.productID, Self.fullProductID)
        XCTAssertNil(transaction.revocationDate)

        await assertUnlockOpensTheAddingLevelPicker(app)
    }

    /// The in-app Buy path uses `manager.purchase()`; `onChange` and the direct
    /// post-await check both observe the full entitlement, and the one-shot guard
    /// delivers the owner callback once, which routes to `adding`.
    func test8_inAppPurchaseUnlocksAndOpensTheLevelPicker() async throws {
        try XCTSkipIf(
            Self.hasKnownConfigurationBug,
            "iOS 26.4/26.5 cannot load a StoreKit test configuration under xcodebuild (FB22237318)"
        )

        guard let session = makeSession() else {
            throw XCTSkip("SKTestSession could not load Lumi.storekit on this runtime")
        }
        defer { session.clearTransactions() }

        let app = launchFixture()
        openPaywall(app)

        let buy = app.buttons["paywall.buy"]
        XCTAssertTrue(buy.waitForExistence(timeout: 10))
        let loaded = await waitUntil(timeout: 30) { buy.isEnabled }
        XCTAssertTrue(loaded, "the product loaded before the in-app purchase")

        makeHittable(buy, in: app)
        buy.tap()

        await assertUnlockOpensTheAddingLevelPicker(app)
    }

    /// A transaction that exists before launch is read from
    /// `Transaction.currentEntitlements`, so Home already knows the app is
    /// unlocked: `adding` has no lock and opens its level picker without the
    /// gate. This is the launch-restore half of the StoreKit proof; the Restore
    /// button's outcome is covered by test 5.
    func test9_existingPurchaseUnlocksOnLaunchAndSkipsTheGate() async throws {
        try XCTSkipIf(
            Self.hasKnownConfigurationBug,
            "iOS 26.4/26.5 cannot load a StoreKit test configuration under xcodebuild (FB22237318)"
        )

        guard let session = makeSession() else {
            throw XCTSkip("SKTestSession could not load Lumi.storekit on this runtime")
        }
        defer { session.clearTransactions() }

        let transaction = try await session.buyProduct(identifier: Self.fullProductID)
        XCTAssertEqual(transaction.productID, Self.fullProductID)

        let app = launchFixture()
        waitForHome(app)

        let card = element(app, "home.game.adding")
        XCTAssertTrue(card.waitForExistence(timeout: 20), "the adding card")

        let unlocked = await waitUntil(timeout: 30) {
            !self.element(app, "home.lock.adding").exists
        }
        XCTAssertTrue(unlocked, "the launch entitlement removed the lock")

        card.tap()

        XCTAssertTrue(
            app.staticTexts["levels.title"].waitForExistence(timeout: 10),
            "adding opens its level picker"
        )
        XCTAssertTrue(app.buttons["level.1"].exists, "level one is playable")
        XCTAssertFalse(app.staticTexts["gate.title"].exists, "no gate for an unlocked game")
        XCTAssertEqual(app.state, .runningForeground, "the launch restore did not crash the app")
    }
}

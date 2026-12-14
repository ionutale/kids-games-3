import XCTest

/// The grown-ups settings screen behind the arithmetic gate, on the DEBUG
/// `-homeFixture` seed: gate-only entry, language switch, mute persistence,
/// confirmed progress reset and the restore/privacy/support/version rows.
///
/// The language change is proved by identifiers and selected values, not by
/// localized text; the settings title label is captured before and after and
/// must change.
@MainActor
final class SettingsTests: XCTestCase {
    // MARK: - Launch and helpers

    private func launchFixture() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-homeFixture"]
        app.launch()
        return app
    }

    private func element(_ app: XCUIApplication, _ identifier: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: identifier).firstMatch
    }

    private func waitForHome(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        XCTAssertTrue(
            element(app, "home.area.numbers").waitForExistence(timeout: 20),
            "Home and the Numbers area", file: file, line: line
        )
    }

    @discardableResult
    private func scrollTo(
        _ app: XCUIApplication,
        _ identifier: String,
        maxSwipes: Int = 14,
        file: StaticString = #filePath,
        line: UInt = #line
    ) -> XCUIElement {
        let target = element(app, identifier)
        for _ in 0..<maxSwipes {
            if target.exists && target.isHittable { return target }
            app.swipeUp()
        }
        XCTAssertTrue(target.exists, "\(identifier) exists after scrolling", file: file, line: line)
        return target
    }

    private func openGate(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let button = element(app, "home.grownUps")
        XCTAssertTrue(button.waitForExistence(timeout: 20), "the grown-ups button", file: file, line: line)
        button.tap()

        XCTAssertTrue(
            app.staticTexts["gate.title"].waitForExistence(timeout: 10),
            "the gate opens first", file: file, line: line
        )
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
        XCTAssertEqual(
            numbers.count, 2,
            "expression '\(expression.label)' has two operands", file: file, line: line
        )
        guard numbers.count == 2 else { return (5, 5) }
        return (numbers[0], numbers[1])
    }

    private func answerButton(_ app: XCUIApplication, value: Int) -> XCUIElement {
        app.buttons["gate.answer.\(value)"]
    }

    private func firstGateAnswer(excluding value: Int, in app: XCUIApplication) -> Int? {
        for candidate in 0...30 where candidate != value {
            if answerButton(app, value: candidate).exists { return candidate }
        }
        return nil
    }

    private func tapCorrectAnswer(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let operands = gateOperands(app, file: file, line: line)
        let sum = operands.left + operands.right
        let button = answerButton(app, value: sum)
        XCTAssertTrue(button.waitForExistence(timeout: 5), "answer \(sum)", file: file, line: line)
        button.tap()
    }

    private func openSettings(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        openGate(app, file: file, line: line)
        tapCorrectAnswer(app, file: file, line: line)
        XCTAssertTrue(
            app.staticTexts["settings.title"].waitForExistence(timeout: 10),
            "the settings screen after a correct answer", file: file, line: line
        )
    }

    private func waitUntil(
        timeout: TimeInterval,
        _ condition: () -> Bool
    ) async -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if condition() { return true }
            try? await Task.sleep(for: .milliseconds(150))
        }
        return condition()
    }

    private func selectedValue(_ app: XCUIApplication, _ identifier: String) -> String {
        element(app, identifier).value as? String ?? ""
    }

    private func closeSettings(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let close = element(app, "settings.close")
        for _ in 0..<8 where !(close.exists && close.isHittable) {
            app.swipeDown()
        }
        XCTAssertTrue(close.exists && close.isHittable, "the close control is reachable", file: file, line: line)
        close.tap()
    }

    private func confirmReset(_ app: XCUIApplication, file: StaticString = #filePath, line: UInt = #line) {
        let alert = app.alerts.firstMatch
        XCTAssertTrue(alert.waitForExistence(timeout: 5), "the reset confirmation alert", file: file, line: line)

        let identified = alert.buttons["settings.reset.confirm"].firstMatch
        if identified.exists {
            identified.tap()
            return
        }

        // SwiftUI alerts do not always forward an accessibility identifier to
        // their buttons; the destructive action is the non-cancel button.
        let buttons = alert.buttons
        XCTAssertGreaterThanOrEqual(buttons.count, 2, "the alert offers confirm and cancel", file: file, line: line)
        for index in 0..<buttons.count {
            let button = buttons.element(boundBy: index)
            if button.label != "Cancel" && button.label != "Annulla"
                && button.label != "Anulează" && button.label != "Abbrechen" {
                button.tap()
                return
            }
        }
        buttons.element(boundBy: 0).tap()
    }

    // MARK: - Gate

    func test1_grownUpsOpensTheGateWithNoSettingsBefore() {
        let app = launchFixture()
        waitForHome(app)

        let grownUps = element(app, "home.grownUps")
        XCTAssertTrue(grownUps.exists, "the grown-ups control is on Home")
        XCTAssertTrue(grownUps.isHittable, "the grown-ups control is reachable")

        grownUps.tap()

        XCTAssertTrue(app.staticTexts["gate.title"].waitForExistence(timeout: 10), "the gate opens")
        XCTAssertTrue(app.staticTexts["gate.expression"].exists, "the gate shows its sum")

        // Nothing from settings, the store or an external page exists before
        // the correct answer.
        XCTAssertFalse(app.staticTexts["settings.title"].exists)
        XCTAssertFalse(element(app, "settings.restore").exists)
        XCTAssertFalse(element(app, "settings.privacy").exists)
        XCTAssertFalse(element(app, "settings.support").exists)
        XCTAssertFalse(app.buttons["paywall.buy"].exists)

        app.buttons["gate.cancel"].tap()

        XCTAssertTrue(
            element(app, "home.area.numbers").waitForExistence(timeout: 10),
            "cancel returns to Home"
        )
        XCTAssertFalse(app.staticTexts["settings.title"].exists, "settings never appeared")
        XCTAssertEqual(app.state, .runningForeground, "cancel did not crash the app")
    }

    func test2_wrongAnswerStaysOnTheGate() {
        let app = launchFixture()
        waitForHome(app)
        openGate(app)

        let operands = gateOperands(app)
        let sum = operands.left + operands.right
        let wrong = firstGateAnswer(excluding: sum, in: app)
        XCTAssertNotNil(wrong, "the gate offers a wrong answer")
        guard let wrong else { return }

        answerButton(app, value: wrong).tap()

        XCTAssertTrue(app.staticTexts["gate.title"].waitForExistence(timeout: 5), "the gate stays open")
        XCTAssertTrue(app.staticTexts["gate.expression"].exists, "a new sum is shown")
        XCTAssertFalse(
            app.staticTexts["settings.title"].waitForExistence(timeout: 1),
            "a wrong answer must not open settings"
        )

        app.buttons["gate.cancel"].tap()
        XCTAssertTrue(element(app, "home.area.numbers").waitForExistence(timeout: 10))
    }

    // MARK: - Settings contents

    func test3_correctAnswerShowsEverySettingsRowAndCloseReturnsHome() {
        let app = launchFixture()
        waitForHome(app)
        openSettings(app)

        XCTAssertTrue(element(app, "settings.close").exists, "the close control")
        for identifier in [
            "settings.language.system",
            "settings.language.it",
            "settings.language.ro",
            "settings.language.en",
            "settings.language.de"
        ] {
            XCTAssertTrue(element(app, identifier).exists, "\(identifier) is on settings")
        }
        XCTAssertTrue(element(app, "settings.mute").exists, "the sound toggle")

        for identifier in [
            "settings.restore",
            "settings.reset",
            "settings.privacy",
            "settings.support",
            "settings.version"
        ] {
            _ = scrollTo(app, identifier)
        }

        // Never open an external page from this test.
        XCTAssertEqual(app.state, .runningForeground)

        _ = scrollTo(app, "settings.close", maxSwipes: 0)
        closeSettings(app)

        XCTAssertTrue(
            element(app, "home.area.numbers").waitForExistence(timeout: 10),
            "close returns to Home"
        )
        XCTAssertFalse(app.staticTexts["settings.title"].exists)
    }

    func test4_languageSelectionChangesTheSettingsTitleAndSelectedRow() async {
        let app = launchFixture()
        waitForHome(app)
        openSettings(app)

        let title = app.staticTexts["settings.title"]
        XCTAssertTrue(title.exists, "the settings title")
        let before = title.label

        // Select a language other than whatever the simulator started with,
        // then select German: the title must change on each visible switch.
        element(app, "settings.language.it").tap()
        let italianSelected = await waitUntil(timeout: 5) {
            self.selectedValue(app, "settings.language.it") == "selected"
        }
        XCTAssertTrue(italianSelected, "Italian is marked selected")
        let italian = title.label
        if italian == before {
            // The simulator was already Italian; prove the change with German.
            element(app, "settings.language.de").tap()
            let germanTitle = await waitUntil(timeout: 5) { title.label != italian }
            XCTAssertTrue(germanTitle, "the title changes with the language")
            return
        }

        element(app, "settings.language.de").tap()
        let germanTitle = await waitUntil(timeout: 5) { title.label != italian }
        XCTAssertTrue(germanTitle, "the title changes with the language")
        let germanSelected = await waitUntil(timeout: 5) {
            self.selectedValue(app, "settings.language.de") == "selected"
        }
        XCTAssertTrue(germanSelected, "German is marked selected")
        XCTAssertNotEqual(selectedValue(app, "settings.language.it"), "selected")
    }

    func test5_muteTogglePersistsAfterCloseAndReopen() {
        let app = launchFixture()
        waitForHome(app)
        openSettings(app)

        let toggle = element(app, "settings.mute")
        XCTAssertTrue(toggle.exists, "the sound toggle")
        XCTAssertEqual(toggle.value as? String, "0", "sound starts on")

        toggle.tap()
        XCTAssertEqual(toggle.value as? String, "1", "sound is muted")

        closeSettings(app)
        XCTAssertTrue(element(app, "home.area.numbers").waitForExistence(timeout: 10))

        openSettings(app)
        XCTAssertEqual(
            element(app, "settings.mute").value as? String,
            "1",
            "the mute choice persisted across close and reopen"
        )
    }

    // MARK: - Reset

    func test6_resetNeedsConfirmationThenClearsLevelsAndContinue() {
        let app = launchFixture()
        waitForHome(app)
        openSettings(app)

        let reset = scrollTo(app, "settings.reset")
        reset.tap()
        confirmReset(app)

        closeSettings(app)
        XCTAssertTrue(element(app, "home.area.numbers").waitForExistence(timeout: 10))

        let progress = element(app, "home.progress.count-fruit")
        XCTAssertTrue(progress.waitForExistence(timeout: 10), "the count-fruit progress readout")
        XCTAssertEqual(progress.label, "0/10", "the reset cleared every level")

        XCTAssertFalse(
            element(app, "home.continue.count-fruit").exists,
            "the Continue row is gone after the reset"
        )
        XCTAssertFalse(element(app, "home.continue.memory").exists)
        XCTAssertFalse(element(app, "home.continue.letters").exists)
    }

    // MARK: - Links and version

    func test7_restorePrivacySupportAndVersionExistWithoutOpeningSafari() {
        let app = launchFixture()
        waitForHome(app)
        openSettings(app)

        for identifier in [
            "settings.restore",
            "settings.privacy",
            "settings.support",
            "settings.version"
        ] {
            let row = scrollTo(app, identifier)
            XCTAssertTrue(row.exists, "\(identifier) is on settings")
        }

        // Do not tap privacy/support: the pages may not be live until Task 27,
        // and leaving Safari would break the test process.
        XCTAssertEqual(app.state, .runningForeground, "links never opened on their own")
    }
}

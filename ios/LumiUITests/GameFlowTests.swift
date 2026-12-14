import XCTest

/// The shared game shell from the child's point of view: open a level from the
/// picker, hear/see the prompt, use the hint, recover from a wrong answer, clear
/// three rounds, then continue to the next level and return to the picker.
///
/// The app launches through the DEBUG-only `-homeFixture` branch. In that
/// fixture `letters` is free, was played two minutes ago and has no cleared
/// levels, so `home.continue.letters` → `level.1` is the shortest real path.
@MainActor
final class GameFlowTests: XCTestCase {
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

    private func wait(
        _ predicate: NSPredicate,
        on element: XCUIElement,
        timeout: TimeInterval = 10
    ) -> Bool {
        let expectation = XCTNSPredicateExpectation(predicate: predicate, object: element)
        return XCTWaiter().wait(for: [expectation], timeout: timeout) == .completed
    }

    @discardableResult
    private func waitForValue(
        _ element: XCUIElement,
        _ value: String,
        timeout: TimeInterval = 10
    ) -> Bool {
        wait(NSPredicate(format: "value == %@", value), on: element, timeout: timeout)
    }

    private func optionElements(_ app: XCUIApplication) -> XCUIElementQuery {
        app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "option."))
    }

    private func currentHintOption(_ app: XCUIApplication) -> XCUIElement? {
        let options = optionElements(app)
        for index in 0..<options.count {
            let option = options.element(boundBy: index)
            if (option.value as? String) == "hint" {
                return option
            }
        }
        return nil
    }

    private func currentNonHintOption(_ app: XCUIApplication) -> XCUIElement? {
        let options = optionElements(app)
        for index in 0..<options.count {
            let option = options.element(boundBy: index)
            if (option.value as? String) != "hint" {
                return option
            }
        }
        return nil
    }

    private func isCenterOnScreen(_ element: XCUIElement, in app: XCUIApplication) -> Bool {
        guard element.exists else { return false }
        let frame = element.frame
        let bounds = app.frame
        return frame.midX >= bounds.minX && frame.midX <= bounds.maxX
            && frame.midY >= bounds.minY && frame.midY <= bounds.maxY
    }

    private func openLettersLevelOne(
        _ app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let area = element(app, "home.area.numbers")
        XCTAssertTrue(area.waitForExistence(timeout: 20), "Home", file: file, line: line)

        let card = element(app, "home.continue.letters")
        XCTAssertTrue(card.waitForExistence(timeout: 10), "letters in Continue", file: file, line: line)

        // Compact Home scrolls Continue horizontally; letters is the third card.
        // iOS 18.5 reports a clipped card as hittable but taps its off-screen
        // centre, so require the centre to be visible before tapping.
        let continueRow = element(app, "home.continueRow")
        for _ in 0..<3 {
            if isCenterOnScreen(card, in: app) { break }
            if continueRow.exists { continueRow.swipeLeft() } else { app.swipeUp() }
        }
        XCTAssertTrue(isCenterOnScreen(card, in: app), "the letters card is reachable", file: file, line: line)
        card.tap()

        let levelOne = element(app, "level.1")
        XCTAssertTrue(levelOne.waitForExistence(timeout: 10), "the level picker", file: file, line: line)
        levelOne.tap()

        XCTAssertTrue(
            element(app, "game.prompt").waitForExistence(timeout: 10),
            "the game shell opens",
            file: file,
            line: line
        )
    }

    private func tapHelpTwice(_ app: XCUIApplication) {
        let help = element(app, "game.help")
        help.tap()
        help.tap()
    }

    // MARK: - The full flow

    func test1_choiceGamePlaysHintsFeedbackCompletionAndNextLevel() {
        let app = launchFixture()
        openLettersLevelOne(app)

        XCTAssertTrue(element(app, "game.title").exists, "the game title is in the top bar")
        XCTAssertTrue(element(app, "game.speaker").exists, "the prompt speaker")
        XCTAssertTrue(element(app, "game.help").exists, "the help button")
        XCTAssertTrue(element(app, "game.mute").exists, "the mute button")
        XCTAssertTrue(element(app, "game.back").exists, "the back button")

        let levelNumber = element(app, "game.levelNumber")
        XCTAssertTrue(waitForValue(levelNumber, "1"), "level 1 is the subtitle")

        let pips = element(app, "game.pips")
        XCTAssertTrue(pips.exists, "the round pips are in the top bar")
        XCTAssertTrue(waitForValue(pips, "0"), "the first round is current")

        XCTAssertGreaterThanOrEqual(optionElements(app).count, 3, "the choice options are buttons")

        // The speaker replays the prompt voice; a missing clip is silence, not a
        // crash.
        element(app, "game.speaker").tap()
        XCTAssertEqual(app.state, .runningForeground, "the speaker did not crash the app")

        // The mute button flips its label and keeps the app alive.
        let mute = element(app, "game.mute")
        let initialMuteLabel = mute.label
        mute.tap()
        XCTAssertTrue(
            wait(NSPredicate(format: "label != %@", initialMuteLabel), on: mute),
            "the mute button's label changes"
        )
        mute.tap()
        XCTAssertTrue(
            wait(NSPredicate(format: "label == %@", initialMuteLabel), on: mute),
            "the mute button flips back"
        )

        // Help twice reveals the written hint and the answer label.
        tapHelpTwice(app)
        XCTAssertTrue(element(app, "hint.banner").waitForExistence(timeout: 5), "the written hint")
        XCTAssertTrue(element(app, "hint.answer").waitForExistence(timeout: 5), "the answer label")

        guard let hintOption = currentHintOption(app) else {
            XCTFail("the correct option is highlighted at hint stage two")
            return
        }
        XCTAssertEqual(hintOption.value as? String, "hint")

        // A wrong option keeps the round and the pips.
        guard let wrongOption = currentNonHintOption(app) else {
            XCTFail("a non-hint option exists")
            return
        }
        wrongOption.tap()
        XCTAssertTrue(element(app, "feedback.wrong").waitForExistence(timeout: 5), "wrong feedback")
        XCTAssertTrue(waitForValue(pips, "0"), "a wrong answer does not advance the round")

        // The highlighted answer advances after the 0.9 s feedback delay.
        hintOption.tap()
        XCTAssertTrue(waitForValue(pips, "1"), "a correct answer advances to round two")

        // Rounds two and three: two helps then the highlighted answer.
        for round in 2...3 {
            XCTAssertTrue(waitForValue(pips, "\(round - 1)"), "round \(round) is current")
            tapHelpTwice(app)

            guard let option = currentHintOption(app) else {
                XCTFail("round \(round) highlights its answer")
                return
            }
            option.tap()

            if round < 3 {
                XCTAssertTrue(waitForValue(pips, "\(round)"), "round \(round) completed")
            }
        }

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "the completion overlay appears after the third round"
        )
        XCTAssertTrue(element(app, "complete.pips").exists, "the completion pips are full")
        XCTAssertTrue(element(app, "complete.replay").exists, "play again is offered")
        XCTAssertTrue(element(app, "complete.allLevels").exists, "all levels is offered")
        XCTAssertTrue(element(app, "complete.next").exists, "the next level is offered")

        // Next stays in the game screen and starts level two from round one.
        element(app, "complete.next").tap()
        XCTAssertTrue(element(app, "complete.title").waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitForValue(levelNumber, "2"), "the shell switched to level two")
        XCTAssertTrue(waitForValue(pips, "0"), "level two starts at round one")

        // Back returns to the picker, which now reflects the clear.
        element(app, "game.back").tap()
        XCTAssertTrue(element(app, "levels.root").waitForExistence(timeout: 10), "the picker is back")
        XCTAssertTrue(
            element(app, "level.1.cleared").waitForExistence(timeout: 10),
            "level one shows its cleared check"
        )
        XCTAssertTrue(element(app, "level.2.new").exists, "level two is the new level")
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }
}

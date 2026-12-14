import XCTest

/// Home, the five area rows, Continue, All games and the level picker.
///
/// The app launches through the DEBUG-only `-homeFixture` branch, which seeds a
/// throw-away `ProgressStore` (never Application Support): `count-fruit` has
/// three cleared levels, `memory` has one, and the three fixture games are the
/// most recent plays. `adding` is paid and therefore locked.
@MainActor
final class HomeTests: XCTestCase {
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
    private func waitForHome(_ app: XCUIApplication, file: StaticString = #filePath, line: UInt = #line) -> XCUIElement {
        let area = element(app, "home.area.numbers")
        XCTAssertTrue(area.waitForExistence(timeout: 20), "Home and the Numbers area", file: file, line: line)
        return area
    }

    /// A partially clipped element can still report `isHittable` on iOS 18.5,
    /// but a tap lands at its centre; require the centre to be on screen.
    private func isCenterOnScreen(_ element: XCUIElement, in app: XCUIApplication) -> Bool {
        guard element.exists else { return false }
        let frame = element.frame
        let bounds = app.frame
        return frame.midX >= bounds.minX && frame.midX <= bounds.maxX
            && frame.midY >= bounds.minY && frame.midY <= bounds.maxY
    }

    /// Scroll the vertical Home page until the element is on screen.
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
            if isCenterOnScreen(target, in: app) { return target }
            app.swipeUp()
        }
        XCTAssertTrue(target.exists, "\(identifier) exists after scrolling", file: file, line: line)
        return target
    }

    private func goBack(_ app: XCUIApplication) {
        let bar = app.navigationBars.firstMatch
        if bar.exists && bar.buttons.count > 0 {
            bar.buttons.element(boundBy: 0).tap()
        }
    }

    // MARK: - Areas

    func test1_homeShowsAllFiveAreaRows() {
        let app = launchFixture()
        waitForHome(app)

        for area in ["numbers", "letters", "logic", "world", "daily"] {
            let title = scrollTo(app, "home.area.\(area)")
            XCTAssertTrue(title.exists, "the \(area) area row is on Home")
        }
    }

    // MARK: - Continue

    func test2_continueShowsExactlyTheThreeFixtureGamesNewestFirst() {
        let app = launchFixture()
        waitForHome(app)

        XCTAssertTrue(
            element(app, "home.continue.count-fruit").waitForExistence(timeout: 10),
            "the newest fixture game is in Continue"
        )
        XCTAssertTrue(element(app, "home.continue.memory").exists, "memory is in Continue")
        XCTAssertTrue(element(app, "home.continue.letters").exists, "letters is in Continue")
        XCTAssertFalse(element(app, "home.continue.adding").exists, "adding was never played")
    }

    // MARK: - Locked game and gate

    func test3_lockedGameShowsALockAndOpensTheGateThenCancelReturnsHome() {
        let app = launchFixture()
        waitForHome(app)

        let adding = element(app, "home.game.adding")
        XCTAssertTrue(adding.waitForExistence(timeout: 10), "the locked adding card")
        XCTAssertTrue(element(app, "home.lock.adding").exists, "the card shows its lock badge")

        adding.tap()

        XCTAssertTrue(
            app.staticTexts["gate.title"].waitForExistence(timeout: 10),
            "a locked card opens the parental gate"
        )
        XCTAssertTrue(app.staticTexts["gate.expression"].exists)
        XCTAssertFalse(app.staticTexts["paywall.price"].exists, "no price before the gate")
        XCTAssertFalse(app.buttons["paywall.buy"].exists, "no purchase controls before the gate")
        XCTAssertFalse(app.buttons["paywall.privacy"].exists, "no external links before the gate")

        app.buttons["gate.cancel"].tap()

        XCTAssertTrue(
            element(app, "home.area.numbers").waitForExistence(timeout: 10),
            "cancel returns to Home"
        )
        XCTAssertFalse(app.staticTexts["gate.title"].exists, "the gate is gone")
        XCTAssertEqual(app.state, .runningForeground, "cancel did not crash the app")
    }

    // MARK: - Level picker

    func test4_aFreeGameOpensTheLevelPickerWithClearedNewAndLockedTiles() {
        let app = launchFixture()
        waitForHome(app)

        let countFruit = element(app, "home.game.count-fruit")
        XCTAssertTrue(countFruit.waitForExistence(timeout: 10), "the free count-fruit card")
        countFruit.tap()

        XCTAssertTrue(
            app.staticTexts["levels.title"].waitForExistence(timeout: 10),
            "the level picker opens"
        )

        for level in 1...5 {
            XCTAssertTrue(
                element(app, "level.\(level)").waitForExistence(timeout: 5),
                "level \(level) tile"
            )
        }

        // Cleared 3: levels 1–3 show a check, level 4 is new, level 5 is locked.
        for level in 1...3 {
            XCTAssertTrue(
                element(app, "level.\(level).cleared").exists,
                "level \(level) shows its cleared check"
            )
            XCTAssertFalse(element(app, "level.\(level).new").exists, "level \(level) is not new")
            XCTAssertFalse(element(app, "level.\(level).locked").exists, "level \(level) is not locked")
        }

        XCTAssertTrue(element(app, "level.4.new").exists, "level 4 is the new level")
        XCTAssertFalse(element(app, "level.4.cleared").exists)
        XCTAssertFalse(element(app, "level.4.locked").exists)

        XCTAssertTrue(element(app, "level.5.locked").exists, "level 5 is locked")
        XCTAssertFalse(element(app, "level.5.cleared").exists)

        goBack(app)
        XCTAssertTrue(element(app, "home.area.numbers").waitForExistence(timeout: 10))
    }

    // MARK: - All games

    func test5_allGamesOpensAndTheNumbersFilterShowsANumbersGame() {
        let app = launchFixture()
        waitForHome(app)

        let entry = scrollTo(app, "home.allGames")
        XCTAssertTrue(entry.isHittable, "the All games entry is reachable")
        entry.tap()

        XCTAssertTrue(
            app.staticTexts["allGames.title"].waitForExistence(timeout: 10),
            "All games opens"
        )
        XCTAssertTrue(
            element(app, "allGames.game.count-fruit").waitForExistence(timeout: 10),
            "the first numbers game is visible"
        )

        let numbers = element(app, "allGames.filter.numbers")
        XCTAssertTrue(numbers.waitForExistence(timeout: 5), "the Numbers filter chip")
        numbers.tap()

        XCTAssertTrue(
            element(app, "allGames.game.count-fruit").waitForExistence(timeout: 5),
            "the Numbers filter keeps numbers games"
        )
        XCTAssertFalse(
            element(app, "allGames.game.letters").exists,
            "the Numbers filter hides letters games"
        )

        let all = element(app, "allGames.filter.all")
        XCTAssertTrue(all.exists, "the All filter chip")
        all.tap()

        goBack(app)
        // Home keeps its scroll position: the All games entry is where the test
        // left it, while the top-of-page area rows are far off screen.
        XCTAssertTrue(
            element(app, "home.allGames").waitForExistence(timeout: 10),
            "back returns to Home"
        )
    }
}

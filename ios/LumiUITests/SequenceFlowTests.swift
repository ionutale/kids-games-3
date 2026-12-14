import XCTest

/// The sequence engine from the child's point of view: hygiene order, small-big
/// piles, the days-week fill board (tap and drag) and replay of a one-round
/// level.
///
/// Every flow launches through the DEBUG `-homeFixture` seed with `-unlockAll`.
/// `wash-hands` is free; the in-memory full entitlement opens the normally paid
/// `small-big` and `days-week` without a StoreKit purchase, and the fixture seeds
/// `days-week` five cleared levels so its fill board is reachable. The tests use
/// identifiers and accessibility values only, so the content locale does not
/// matter.
@MainActor
final class SequenceFlowTests: XCTestCase {
    private func launchFixture() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-homeFixture", "-unlockAll"]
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

    private func scrollToTop(_ app: XCUIApplication) {
        for _ in 0..<3 {
            app.swipeDown()
        }
    }

    private func makeHittable(_ element: XCUIElement, in app: XCUIApplication, maxSwipes: Int = 10) {
        let board = self.element(app, "sequence.board")
        for _ in 0..<maxSwipes {
            if isCenterOnScreen(element, in: app) { break }

            if element.exists {
                let frame = element.frame
                let bounds = app.frame
                if frame.midX > bounds.maxX, board.exists {
                    // The fill board scrolls horizontally; bring a later-day
                    // slot on screen with a board swipe, not a page swipe.
                    board.swipeLeft()
                    continue
                }
                if frame.midX < bounds.minX, board.exists {
                    board.swipeRight()
                    continue
                }
            }
            app.swipeUp()
        }
    }

    // MARK: - Navigation

    /// A partially clipped element can still report `isHittable` on iOS 18.5,
    /// but a tap lands at its centre; require the centre to be on screen.
    private func isCenterOnScreen(_ element: XCUIElement, in app: XCUIApplication) -> Bool {
        guard element.exists else { return false }
        let frame = element.frame
        let bounds = app.frame
        return frame.midX >= bounds.minX && frame.midX <= bounds.maxX
            && frame.midY >= bounds.minY && frame.midY <= bounds.maxY
    }

    private func openAllGames(_ app: XCUIApplication) {
        XCTAssertTrue(
            element(app, "home.area.numbers").waitForExistence(timeout: 20),
            "Home loads"
        )

        let entry = element(app, "home.allGames")
        for _ in 0..<14 {
            if isCenterOnScreen(entry, in: app) { break }
            app.swipeUp()
        }
        XCTAssertTrue(isCenterOnScreen(entry, in: app), "the All games entry is reachable")
        entry.tap()

        XCTAssertTrue(
            element(app, "allGames.title").waitForExistence(timeout: 10),
            "All games opens"
        )
    }

    private func openLevel(
        _ app: XCUIApplication,
        gameID: String,
        filter: String,
        level: Int = 1
    ) {
        let chip = element(app, "allGames.filter.\(filter)")
        let filterRow = element(app, "allGames.filters")
        XCTAssertTrue(chip.waitForExistence(timeout: 5), "the \(filter) filter chip")
        for _ in 0..<4 where !isCenterOnScreen(chip, in: app) {
            filterRow.swipeLeft()
        }
        XCTAssertTrue(isCenterOnScreen(chip, in: app), "the \(filter) filter chip is reachable")
        chip.tap()

        let card = element(app, "allGames.game.\(gameID)")
        XCTAssertTrue(card.waitForExistence(timeout: 10), "\(gameID) is in the grid")
        for _ in 0..<14 {
            if isCenterOnScreen(card, in: app) { break }
            app.swipeUp()
        }
        XCTAssertTrue(isCenterOnScreen(card, in: app), "\(gameID) is reachable")
        card.tap()

        let tile = element(app, "level.\(level)")
        XCTAssertTrue(tile.waitForExistence(timeout: 10), "the level picker")
        tile.tap()

        XCTAssertTrue(
            element(app, "game.prompt").waitForExistence(timeout: 10),
            "the game shell opens"
        )
    }

    // MARK: - Sequence helpers

    private func sequenceItems(_ app: XCUIApplication) -> XCUIElementQuery {
        app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "sequence.item."))
    }

    /// The item the stage-two hint has marked, or nil before stage two.
    private func hintItem(_ app: XCUIApplication) -> XCUIElement? {
        let items = sequenceItems(app)
        for index in 0..<items.count {
            let item = items.element(boundBy: index)
            if (item.value as? String) == "hint" {
                return item
            }
        }
        return nil
    }

    /// An item that is neither the hint nor already placed.
    private func nonHintItem(_ app: XCUIApplication) -> XCUIElement? {
        let items = sequenceItems(app)
        for index in 0..<items.count {
            let item = items.element(boundBy: index)
            let value = item.value as? String
            if value != "hint" && item.isEnabled {
                return item
            }
        }
        return nil
    }

    /// The fill slot the stage-two hint has marked, or nil before stage two.
    private func hintSlot(_ app: XCUIApplication) -> XCUIElement? {
        let slots = app.buttons.matching(
            NSPredicate(format: "identifier BEGINSWITH %@", "sequence.slot.")
        )
        for index in 0..<slots.count {
            let slot = slots.element(boundBy: index)
            if (slot.value as? String) == "hint" {
                return slot
            }
        }
        return nil
    }

    private func tapHelpTwice(_ app: XCUIApplication) {
        scrollToTop(app)
        let help = element(app, "game.help")
        XCTAssertTrue(help.waitForExistence(timeout: 5), "the help button")
        help.tap()
        help.tap()

        XCTAssertTrue(
            element(app, "hint.banner").waitForExistence(timeout: 5),
            "the written hint appears"
        )
    }

    private func tapHintItem(_ app: XCUIApplication, file: StaticString = #filePath, line: UInt = #line) -> String? {
        guard let hint = hintItem(app) else {
            XCTFail("the stage-two hint marks the next sequence item", file: file, line: line)
            return nil
        }

        let identifier = hint.identifier
        let itemID = identifier.replacingOccurrences(of: "sequence.item.", with: "")
        makeHittable(hint, in: app)
        hint.tap()

        XCTAssertTrue(
            element(app, "sequence.rank.\(itemID)").waitForExistence(timeout: 5),
            "\(itemID) shows its placed rank",
            file: file,
            line: line
        )
        return itemID
    }

    /// Solves the current wash-hands round by following the stage-two hint.
    private func solveRoundByHint(_ app: XCUIApplication, steps: Int = 3) {
        tapHelpTwice(app)

        for _ in 0..<steps {
            guard let hint = hintItem(app) else {
                XCTFail("the hint marks the next step")
                return
            }
            makeHittable(hint, in: app)
            hint.tap()
        }
    }

    // MARK: - wash-hands

    func test1_washHandsOrdersWetSoapDryAndCompletesTheLevel() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "wash-hands", filter: "daily")

        let pips = element(app, "game.pips")
        XCTAssertTrue(pips.exists, "the round pips are in the top bar")
        XCTAssertTrue(waitForValue(pips, "0"), "the first round is current")

        tapHelpTwice(app)

        guard let hint = hintItem(app) else {
            XCTFail("wet is highlighted at hint stage two")
            return
        }
        XCTAssertEqual(hint.identifier, "sequence.item.wet")

        // A non-hint step is wrong and never earns a rank.
        guard let wrong = nonHintItem(app) else {
            XCTFail("a non-hint step exists")
            return
        }
        let wrongID = wrong.identifier.replacingOccurrences(of: "sequence.item.", with: "")
        wrong.tap()

        XCTAssertTrue(
            element(app, "feedback.wrong").waitForExistence(timeout: 5),
            "wrong feedback"
        )
        XCTAssertFalse(
            element(app, "sequence.rank.\(wrongID)").exists,
            "a wrong step never shows a rank"
        )
        XCTAssertTrue(waitForValue(pips, "0"), "a wrong step does not advance")

        // wet → soap → dry, each highlighted in turn.
        XCTAssertEqual(tapHintItem(app), "wet")
        XCTAssertEqual(tapHintItem(app), "soap")
        XCTAssertEqual(tapHintItem(app), "dry")

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "the one-round level completes"
        )
        XCTAssertTrue(element(app, "complete.allLevels").exists)

        element(app, "complete.allLevels").tap()
        XCTAssertTrue(
            element(app, "levels.root").waitForExistence(timeout: 10),
            "all levels returns to the picker"
        )
        XCTAssertTrue(
            element(app, "level.1.cleared").waitForExistence(timeout: 10),
            "level one now shows its cleared check"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }

    // MARK: - small-big

    func test2_smallBigOrdersThePileGroupsAndCompletesEveryRound() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "small-big", filter: "numbers")

        let pips = element(app, "game.pips")
        XCTAssertTrue(waitForValue(pips, "0"), "the first round is current")

        for round in 1...3 {
            XCTAssertTrue(waitForValue(pips, "\(round - 1)"), "round \(round) is current")

            tapHelpTwice(app)

            guard let hint = hintItem(app) else {
                XCTFail("round \(round) highlights its first pile")
                return
            }
            XCTAssertTrue(
                hint.identifier.hasPrefix("sequence.item.pile-"),
                "small-big options are pile groups"
            )

            // Every round asks for all three piles, smallest first. The third
            // placement solves the round, so only the first two steps keep a
            // visible rank long enough to assert.
            for rank in 1...3 {
                guard let item = hintItem(app) else {
                    XCTFail("round \(round) highlights step \(rank)")
                    return
                }
                let itemID = item.identifier.replacingOccurrences(of: "sequence.item.", with: "")
                makeHittable(item, in: app)
                item.tap()

                if rank < 3 {
                    let rankBadge = element(app, "sequence.rank.\(itemID)")
                    XCTAssertTrue(
                        rankBadge.waitForExistence(timeout: 5),
                        "round \(round) \(itemID) shows rank \(rank)"
                    )
                    XCTAssertTrue(
                        waitForValue(rankBadge, "\(rank)"),
                        "round \(round) \(itemID) is step \(rank)"
                    )
                }
            }

            if round < 3 {
                XCTAssertTrue(
                    waitForValue(pips, "\(round)"),
                    "round \(round) completes and pips advance"
                )
            }
        }

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "all three rounds complete"
        )
        XCTAssertTrue(element(app, "complete.allLevels").exists)

        element(app, "complete.allLevels").tap()
        XCTAssertTrue(
            element(app, "level.1.cleared").waitForExistence(timeout: 10),
            "level one shows its cleared check"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }

    // MARK: - days-week fill

    func test3_daysWeekFillsTheMissingDaysByTapAndByDrag() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "days-week", filter: "world", level: 6)

        let pips = element(app, "game.pips")
        XCTAssertTrue(waitForValue(pips, "0"), "the first fill round is current")

        tapHelpTwice(app)

        let monSlot = element(app, "sequence.slot.board-day-mon")
        let monItem = element(app, "sequence.item.mon")
        XCTAssertTrue(waitForValue(monSlot, "hint"), "the first empty slot is highlighted")
        XCTAssertTrue(waitForValue(monItem, "hint"), "Monday is highlighted")

        // Tap the item, then the slot.
        makeHittable(monItem, in: app)
        monItem.tap()
        XCTAssertTrue(waitForValue(monItem, "selected"), "the tray item shows its selection")

        makeHittable(monSlot, in: app)
        monSlot.tap()
        XCTAssertTrue(waitForValue(monSlot, "filled"), "the slot shows its filled value")

        // Drag the second day into its slot: both paths must work.
        let wedItem = element(app, "sequence.item.wed")
        let wedSlot = element(app, "sequence.slot.board-day-wed")
        XCTAssertTrue(waitForValue(wedItem, "hint"), "Wednesday is highlighted next")
        XCTAssertTrue(waitForValue(wedSlot, "hint"), "its slot is highlighted next")

        makeHittable(wedItem, in: app)
        makeHittable(wedSlot, in: app)
        wedItem.press(forDuration: 0.2, thenDragTo: wedSlot)

        // The drag completes the round; the 0.9 s advance means the filled slot
        // is the round's proof, not a value read after the fact.
        XCTAssertTrue(waitForValue(pips, "1"), "the drag placed Wednesday and the round advanced")

        // Rounds two and three: tap each highlighted item into its slot. Each
        // level-six round has exactly two missing days.
        for round in 2...3 {
            XCTAssertTrue(waitForValue(pips, "\(round - 1)"), "round \(round) is current")
            tapHelpTwice(app)

            for index in 0..<2 {
                guard let item = hintItem(app), let slot = hintSlot(app) else {
                    XCTFail("round \(round) highlights both missing days")
                    return
                }
                let slotID = slot.identifier.replacingOccurrences(of: "sequence.slot.", with: "")

                makeHittable(item, in: app)
                item.tap()
                makeHittable(slot, in: app)
                slot.tap()

                // The final placement solves the round and can advance before a
                // value read; every earlier placement is durable.
                if index == 0 {
                    XCTAssertTrue(
                        waitForValue(element(app, "sequence.slot.\(slotID)"), "filled"),
                        "round \(round) filled \(slotID)"
                    )
                }
            }

            if round < 3 {
                XCTAssertTrue(waitForValue(pips, "\(round)"), "round \(round) advances")
            }
        }

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "all three fill rounds complete"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }

    // MARK: - replay

    /// A one-round level keeps `roundIndex == 0` after replay, so the engine
    /// must reset its own board rather than rely on a round-id change.
    func test4_washHandsReplayClearsTheSolvedBoardAndPlaysAgain() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "wash-hands", filter: "daily")

        let pips = element(app, "game.pips")
        XCTAssertTrue(waitForValue(pips, "0"), "the first round is current")

        solveRoundByHint(app)
        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "the one-round level completes"
        )

        let replay = element(app, "complete.replay")
        XCTAssertTrue(replay.waitForExistence(timeout: 5), "play again is offered")
        replay.tap()

        XCTAssertTrue(
            element(app, "complete.title").waitForNonExistence(timeout: 5),
            "replay dismisses the completion overlay"
        )
        XCTAssertTrue(waitForValue(pips, "0"), "replay resets the pips")

        // The solved board must be gone: no ranks, no highlighted step.
        for itemID in ["wet", "soap", "dry"] {
            XCTAssertFalse(
                element(app, "sequence.rank.\(itemID)").exists,
                "\(itemID) rank is cleared by replay"
            )
        }
        XCTAssertTrue(
            element(app, "hint.banner").waitForNonExistence(timeout: 2),
            "replay clears the written hint"
        )

        // The controls work again: solve the level a second time.
        solveRoundByHint(app)
        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "the replayed level can complete again"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }
}

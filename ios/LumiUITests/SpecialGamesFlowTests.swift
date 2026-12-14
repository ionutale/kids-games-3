import XCTest

/// The sort, memory, jigsaw and spell engines from the child's point of view.
///
/// Every flow launches through the DEBUG `-homeFixture` seed with `-unlockAll`.
/// The fixture seeds progress only; `-unlockAll` grants the paid catalogue in
/// memory so `small-big`, `sort-color` and `spell-word` are reachable without a
/// StoreKit purchase, while `memory` and `jigsaw` stay free. The tests use
/// identifiers and accessibility values only, so the content locale does not
/// matter.
@MainActor
final class SpecialGamesFlowTests: XCTestCase {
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
        for _ in 0..<maxSwipes where !element.isHittable {
            app.swipeUp()
        }
    }

    // MARK: - Hint discovery

    private func hintElements(_ app: XCUIApplication, prefix: String) -> [XCUIElement] {
        let query = app.buttons.matching(
            NSPredicate(format: "identifier BEGINSWITH %@", prefix)
        )
        var hints: [XCUIElement] = []

        for index in 0..<query.count {
            let candidate = query.element(boundBy: index)
            if (candidate.value as? String) == "hint" {
                hints.append(candidate)
            }
        }
        return hints
    }

    /// Polls the accessibility tree until a hinted element appears. Hints move
    /// from card to card and from item to item, so the tests cannot pin one id.
    private func firstHint(
        _ app: XCUIApplication,
        prefix: String,
        timeout: TimeInterval = 8
    ) -> XCUIElement? {
        let deadline = Date().addingTimeInterval(timeout)

        while Date() < deadline {
            if let hint = hintElements(app, prefix: prefix).first, hint.exists {
                return hint
            }
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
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

    // MARK: - Round solvers (hint-driven)

    /// Taps the hinted item and then the hinted bucket until the round solves.
    private func solveSortRound(_ app: XCUIApplication) {
        for _ in 0..<10 {
            guard let item = firstHint(app, prefix: "sort.item.") else { return }
            let itemID = item.identifier

            scrollToTop(app)
            let itemElement = element(app, itemID)
            XCTAssertTrue(itemElement.waitForExistence(timeout: 5), "\(itemID) is present")
            makeHittable(itemElement, in: app)
            itemElement.tap()
            XCTAssertTrue(waitForValue(itemElement, "selected"), "\(itemID) is selected")

            scrollToTop(app)
            guard let bucket = firstHint(app, prefix: "sort.bucket.", timeout: 5) else {
                XCTFail("the stage-two hint marks the matching bucket")
                return
            }
            makeHittable(bucket, in: app)
            bucket.tap()
        }
    }

    /// Taps the two hinted cards of the next unmatched pair.
    private func solveMemoryRound(_ app: XCUIApplication) {
        for _ in 0..<10 {
            let hinted = hintElements(app, prefix: "memory.card.")
            guard !hinted.isEmpty else { return }
            XCTAssertEqual(hinted.count, 2, "the hint marks exactly one pair")

            let identifiers = hinted.map(\.identifier)
            for identifier in identifiers {
                let card = element(app, identifier)
                makeHittable(card, in: app)
                card.tap()
            }
        }
    }

    /// Taps the hinted piece and then its hinted slot until the round solves.
    private func solveJigsawRound(_ app: XCUIApplication) {
        for _ in 0..<40 {
            guard let piece = firstHint(app, prefix: "jigsaw.piece.") else { return }
            let pieceID = piece.identifier

            scrollToTop(app)
            let pieceElement = element(app, pieceID)
            XCTAssertTrue(pieceElement.waitForExistence(timeout: 5), "\(pieceID) is present")
            makeHittable(pieceElement, in: app)
            pieceElement.tap()
            XCTAssertTrue(waitForValue(pieceElement, "selected"), "\(pieceID) is selected")

            scrollToTop(app)
            guard let slot = firstHint(app, prefix: "jigsaw.slot.", timeout: 5) else {
                XCTFail("the stage-two hint marks the matching slot")
                return
            }
            makeHittable(slot, in: app)
            slot.tap()
        }
    }

    /// Taps the hinted next-letter tile until the word is complete.
    private func solveSpellRound(_ app: XCUIApplication) {
        for _ in 0..<10 {
            guard let tile = firstHint(app, prefix: "spell.tile.") else { return }
            makeHittable(tile, in: app)
            tile.tap()
        }
    }

    // MARK: - sort-color

    func test1_sortColorSortsEveryItemAndClearsLevelOne() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "sort-color", filter: "logic")

        let pips = element(app, "game.pips")
        XCTAssertTrue(pips.exists, "the round pips are in the top bar")
        XCTAssertTrue(waitForValue(pips, "0"), "the first round is current")

        XCTAssertTrue(element(app, "sort.board").exists, "the bucket board")
        XCTAssertTrue(element(app, "sort.tray").exists, "the item tray")

        for round in 1...3 {
            XCTAssertTrue(waitForValue(pips, "\(round - 1)"), "round \(round) is current")

            tapHelpTwice(app)

            guard let hintItem = firstHint(app, prefix: "sort.item.") else {
                XCTFail("round \(round) highlights its first item")
                return
            }
            XCTAssertTrue(
                hintItem.identifier.hasPrefix("sort.item."),
                "sort options are tray items"
            )

            solveSortRound(app)

            if round < 3 {
                XCTAssertTrue(
                    waitForValue(pips, "\(round)"),
                    "round \(round) solves and the pips advance"
                )
            }
        }

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "all three sort rounds complete"
        )
        XCTAssertTrue(element(app, "complete.allLevels").exists)

        element(app, "complete.allLevels").tap()
        XCTAssertTrue(
            element(app, "level.1.cleared").waitForExistence(timeout: 10),
            "level one shows its cleared check"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }

    // MARK: - memory

    func test2_memoryMatchesTheHintedPairsReplaysAndClearsLevelOne() {
        let app = launchFixture()

        let continueCard = element(app, "home.continue.memory")
        XCTAssertTrue(continueCard.waitForExistence(timeout: 20), "memory is in Continue")
        continueCard.tap()

        let tile = element(app, "level.1")
        XCTAssertTrue(tile.waitForExistence(timeout: 10), "the memory level picker")
        tile.tap()

        let pips = element(app, "game.pips")
        XCTAssertTrue(pips.exists, "the one-round pips")
        XCTAssertTrue(waitForValue(pips, "0"), "the only round is current")
        XCTAssertTrue(element(app, "memory.board").exists, "the card board")

        // Two mismatches prove the 900 ms look resets and that misses still reach
        // the hint ladder: level one's card-1/card-2 are different pairs in every
        // shipped locale. At stage zero both cards must return to `hidden`.
        let firstCard = element(app, "memory.card.card-1")
        let secondCard = element(app, "memory.card.card-2")

        for attempt in 1...2 {
            XCTAssertTrue(waitForValue(firstCard, "hidden"), "attempt \(attempt) starts face down")
            XCTAssertTrue(waitForValue(secondCard, "hidden"), "attempt \(attempt) starts face down")

            makeHittable(firstCard, in: app)
            firstCard.tap()
            makeHittable(secondCard, in: app)
            secondCard.tap()

            XCTAssertTrue(
                waitForValue(firstCard, "hidden", timeout: 3),
                "attempt \(attempt) flips card-1 back after the mismatch"
            )
            XCTAssertTrue(
                waitForValue(secondCard, "hidden", timeout: 3),
                "attempt \(attempt) flips card-2 back after the mismatch"
            )
        }

        // The two misses are durable: stage one appears without a help tap.
        XCTAssertTrue(
            element(app, "hint.banner").waitForExistence(timeout: 5),
            "two mismatches raise the written hint"
        )

        tapHelpTwice(app)
        XCTAssertEqual(
            hintElements(app, prefix: "memory.card.").count,
            2,
            "the hint marks one pair"
        )

        solveMemoryRound(app)

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "matching every pair completes the level"
        )

        let replay = element(app, "complete.replay")
        XCTAssertTrue(replay.exists, "play again is offered")
        replay.tap()

        XCTAssertTrue(
            element(app, "complete.title").waitForNonExistence(timeout: 5),
            "replay dismisses the completion overlay"
        )
        XCTAssertTrue(waitForValue(pips, "0"), "replay resets the pips")

        let cards = app.buttons.matching(
            NSPredicate(format: "identifier BEGINSWITH %@", "memory.card.")
        )
        XCTAssertGreaterThan(cards.count, 0, "the replayed board has cards")
        for index in 0..<cards.count {
            XCTAssertTrue(
                waitForValue(cards.element(boundBy: index), "hidden"),
                "card \(index) is face down after replay"
            )
        }

        // The replayed board is playable: solve it again and clear the level.
        tapHelpTwice(app)
        solveMemoryRound(app)
        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "the replayed level can complete again"
        )

        element(app, "complete.allLevels").tap()
        XCTAssertTrue(
            element(app, "level.1.cleared").waitForExistence(timeout: 10),
            "level one shows its cleared check"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }

    // MARK: - jigsaw

    func test3_jigsawPlacesEveryFragmentAndClearsLevelOne() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "jigsaw", filter: "logic")

        let pips = element(app, "game.pips")
        XCTAssertTrue(pips.exists, "the round pips are in the top bar")
        XCTAssertTrue(waitForValue(pips, "0"), "the first round is current")

        XCTAssertTrue(element(app, "jigsaw.board").exists, "the puzzle board")
        XCTAssertTrue(element(app, "jigsaw.tray").exists, "the piece tray")

        for round in 1...3 {
            XCTAssertTrue(waitForValue(pips, "\(round - 1)"), "round \(round) is current")

            tapHelpTwice(app)

            guard let hintPiece = firstHint(app, prefix: "jigsaw.piece.") else {
                XCTFail("round \(round) highlights its first piece")
                return
            }
            XCTAssertTrue(
                hintPiece.identifier.hasPrefix("jigsaw.piece."),
                "jigsaw options are tray pieces"
            )
            XCTAssertEqual(
                hintElements(app, prefix: "jigsaw.slot.").count,
                1,
                "the hint marks one slot"
            )

            solveJigsawRound(app)

            if round < 3 {
                XCTAssertTrue(
                    waitForValue(pips, "\(round)"),
                    "round \(round) solves and the pips advance"
                )
            }
        }

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "all three jigsaw rounds complete"
        )
        XCTAssertTrue(element(app, "complete.allLevels").exists)

        element(app, "complete.allLevels").tap()
        XCTAssertTrue(
            element(app, "level.1.cleared").waitForExistence(timeout: 10),
            "level one shows its cleared check"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }

    // MARK: - dense jigsaw board

    /// Level 8 is a six-column board. Its 64 pt cells make the board slightly
    /// wider than a compact viewport, so this flow proves the slot frames still
    /// map for both the drag and tap paths, including after scrolling the board.
    func test5_jigsawDenseBoardKeepsTapAndDragOnTheRightSlot() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "jigsaw", filter: "logic", level: 8)

        let pips = element(app, "game.pips")
        XCTAssertTrue(pips.exists, "the round pips are in the top bar")
        XCTAssertTrue(waitForValue(pips, "0"), "the dense board's first round is current")
        XCTAssertTrue(element(app, "jigsaw.board").exists, "the dense puzzle board")

        tapHelpTwice(app)

        // Drag the first hinted fragment onto its hinted slot.
        guard let piece = firstHint(app, prefix: "jigsaw.piece."),
              let slot = firstHint(app, prefix: "jigsaw.slot.")
        else {
            XCTFail("the dense board highlights a piece and slot")
            return
        }
        let draggedSlotID = slot.identifier.replacingOccurrences(of: "jigsaw.slot.", with: "")

        makeHittable(piece, in: app)
        makeHittable(slot, in: app)
        XCTAssertTrue(piece.isHittable, "the first tray piece is reachable")
        XCTAssertTrue(slot.isHittable, "the hinted dense slot is reachable")
        piece.press(forDuration: 0.2, thenDragTo: slot)

        XCTAssertTrue(
            waitForValue(element(app, "jigsaw.slot.\(draggedSlotID)"), "filled", timeout: 5),
            "the drag fills \(draggedSlotID), not a neighbouring cell"
        )

        // Scroll the board to its right edge, then drag the next fragment into a
        // slot whose centre moved left. A stale canvas frame would miss the target;
        // the named-space frame includes the horizontal scroll offset.
        element(app, "jigsaw.board").swipeLeft()

        guard let nextPiece = firstHint(app, prefix: "jigsaw.piece."),
              let nextSlot = firstHint(app, prefix: "jigsaw.slot.")
        else {
            XCTFail("the dense board highlights the next piece and slot")
            return
        }
        let scrolledSlotID = nextSlot.identifier.replacingOccurrences(of: "jigsaw.slot.", with: "")

        makeHittable(nextPiece, in: app)
        makeHittable(nextSlot, in: app)
        nextPiece.press(forDuration: 0.2, thenDragTo: nextSlot)

        XCTAssertTrue(
            waitForValue(element(app, "jigsaw.slot.\(scrolledSlotID)"), "filled", timeout: 5),
            "the drag after scrolling fills \(scrolledSlotID)"
        )

        // The tap path still lands on the next hinted slot.
        guard let tapPiece = firstHint(app, prefix: "jigsaw.piece."),
              let tapSlot = firstHint(app, prefix: "jigsaw.slot.")
        else {
            XCTFail("the dense board highlights the next piece and slot")
            return
        }
        let tappedSlotID = tapSlot.identifier.replacingOccurrences(of: "jigsaw.slot.", with: "")

        makeHittable(tapPiece, in: app)
        tapPiece.tap()
        XCTAssertTrue(waitForValue(tapPiece, "selected"), "the next piece is selected")
        makeHittable(tapSlot, in: app)
        tapSlot.tap()

        XCTAssertTrue(
            waitForValue(element(app, "jigsaw.slot.\(tappedSlotID)"), "filled", timeout: 5),
            "the tap fills \(tappedSlotID), not a neighbouring cell"
        )
        XCTAssertEqual(app.state, .runningForeground, "the dense flow did not crash the app")
    }

    // MARK: - spell-word

    func test4_spellWordTapsTheNextLetterAndClearsLevelOne() {
        let app = launchFixture()
        openAllGames(app)
        openLevel(app, gameID: "spell-word", filter: "letters")

        let pips = element(app, "game.pips")
        XCTAssertTrue(pips.exists, "the round pips are in the top bar")
        XCTAssertTrue(waitForValue(pips, "0"), "the first round is current")

        XCTAssertTrue(element(app, "spell.word").exists, "the word slots")
        XCTAssertTrue(element(app, "spell.tray").exists, "the letter tray")

        for round in 1...3 {
            XCTAssertTrue(waitForValue(pips, "\(round - 1)"), "round \(round) is current")

            tapHelpTwice(app)

            guard let hintTile = firstHint(app, prefix: "spell.tile.") else {
                XCTFail("round \(round) highlights the next letter")
                return
            }
            XCTAssertTrue(
                hintTile.identifier.hasPrefix("spell.tile."),
                "spell options are tray tiles"
            )

            solveSpellRound(app)

            if round < 3 {
                XCTAssertTrue(
                    waitForValue(pips, "\(round)"),
                    "round \(round) solves and the pips advance"
                )
            }
        }

        XCTAssertTrue(
            element(app, "complete.title").waitForExistence(timeout: 10),
            "all three spell rounds complete"
        )
        XCTAssertTrue(element(app, "complete.allLevels").exists)

        element(app, "complete.allLevels").tap()
        XCTAssertTrue(
            element(app, "level.1.cleared").waitForExistence(timeout: 10),
            "level one shows its cleared check"
        )
        XCTAssertEqual(app.state, .runningForeground, "the flow did not crash the app")
    }
}

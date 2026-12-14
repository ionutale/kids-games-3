import XCTest

/// Every one of the 101 shipped games opens its level-one surface.
///
/// The app is launched once per game through the Task 24 DEBUG hooks:
/// `-openGame <id> -openLevel 1 -unlockAll -freshProgress -lang en`. That opens
/// the game after content loads, grants the full catalogue in memory (no
/// StoreKit write) and starts from empty progress, so the run does not depend on
/// a previous test's save or on a purchase. The list is the content manifest's
/// ids in area order; it is committed here so the smoke pins the shipped 101.
///
/// For each game the test asserts the shell title, the round prompt and a first
/// engine option all exist within five seconds, and that the app is still in the
/// foreground. `XCTContext.runActivity` names the failing game. The ids are an
/// exact set: the smoke never skips a game.
@MainActor
final class AllGamesSmokeTests: XCTestCase {
    /// The 101 game ids, in the manifest's area order.
    static let gameIDs: [String] = [
        // Numbers (21)
        "count-fruit",
        "adding",
        "subtract",
        "more-less",
        "small-big",
        "missing",
        "match-count",
        "next-number",
        "one-less",
        "one-more",
        "skip-count",
        "half-share",
        "compare-numbers",
        "place-value",
        "double-number",
        "even-odd",
        "how-many-more",
        "make-ten",
        "same-number",
        "num-before-after",
        "money-coins",
        // Letters (16)
        "letters",
        "read-word",
        "abc-order",
        "before-after",
        "rhyme",
        "syllable",
        "blend-sounds",
        "letter-case",
        "spell-word",
        "first-sound",
        "word-length",
        "real-word",
        "word-or-picture",
        "last-sound",
        "opposites",
        "sentence-order",
        // Logic (21)
        "color-shapes",
        "memory",
        "odd-one",
        "pattern",
        "sides",
        "shape-pattern",
        "same-pair",
        "shadow-match",
        "jigsaw",
        "position",
        "complete-set",
        "above-below",
        "left-right",
        "sort-color",
        "sort-kind",
        "follow-path",
        "in-on-under",
        "front-behind",
        "near-far",
        "inside-outside",
        "up-down",
        // World (28)
        "seasons",
        "weather",
        "what-time",
        "days-week",
        "months",
        "body-parts",
        "animal-homes",
        "day-night",
        "land-water-air",
        "plant-animal",
        "sink-float",
        "five-senses",
        "day-night-animal",
        "living-nonliving",
        "magnet-or-not",
        "solid-liquid",
        "heavy-light",
        "object-size",
        "hard-soft",
        "rough-smooth",
        "wet-dry",
        "hot-cold",
        "full-empty",
        "loud-quiet",
        "new-old",
        "push-pull",
        "open-closed",
        "map-places",
        // Daily (15)
        "wash-hands",
        "brush-teeth",
        "bath",
        "feelings",
        "healthy-choice",
        "dress-weather",
        "day-jobs",
        "recycle-sort",
        "hungry-thirsty",
        "safe-choice",
        "stop-go",
        "share-keep",
        "ask-grab",
        "morning-evening",
        "clean-dirty"
    ]

    /// The first interactive option of every engine.
    private static let optionPrefixes = [
        "option.",
        "sequence.item.",
        "sort.item.",
        "memory.card.",
        "jigsaw.piece.",
        "spell.tile."
    ]

    override func setUp() {
        super.setUp()
        // A failed game should stop the long run at that game; the activity name
        // identifies it and the report does not need 100 repeated launches.
        continueAfterFailure = false
    }

    func testEveryGameOpensItsLevelOneSurface() {
        XCTAssertEqual(Self.gameIDs.count, 101, "the smoke pins the 101 shipped games")
        XCTAssertEqual(Set(Self.gameIDs).count, 101, "the smoke list has no duplicate ids")

        for id in Self.gameIDs {
            XCTContext.runActivity(named: "Open \(id) at level 1") { _ in
                let app = XCUIApplication()
                app.launchArguments = [
                    "-openGame", id,
                    "-openLevel", "1",
                    "-unlockAll",
                    "-freshProgress",
                    "-lang", "en"
                ]
                app.launch()
                defer { app.terminate() }

                XCTAssertTrue(
                    element(app, "game.title").waitForExistence(timeout: 5),
                    "\(id) shows its game title"
                )
                XCTAssertTrue(
                    element(app, "game.prompt").waitForExistence(timeout: 5),
                    "\(id) shows its level-one prompt"
                )
                XCTAssertTrue(
                    firstOption(in: app).waitForExistence(timeout: 5),
                    "\(id) shows an option for its level-one engine"
                )
                XCTAssertEqual(
                    app.state,
                    .runningForeground,
                    "\(id) did not crash the app"
                )
            }
        }
    }

    /// Identifiers may sit on a button, a static text or a container; ask any
    /// element type so the smoke does not depend on SwiftUI's accessibility
    /// collapsing.
    private func element(_ app: XCUIApplication, _ identifier: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: identifier).firstMatch
    }

    private func firstOption(in app: XCUIApplication) -> XCUIElement {
        let format = Self.optionPrefixes
            .map { "identifier BEGINSWITH '\($0)'" }
            .joined(separator: " OR ")
        return app.descendants(matching: .any)
            .matching(NSPredicate(format: format))
            .firstMatch
    }
}

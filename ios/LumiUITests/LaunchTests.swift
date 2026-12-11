import XCTest

@MainActor
final class LaunchTests: XCTestCase {
    func testAppLaunchesAndShowsLumi() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Lumi"].waitForExistence(timeout: 5))
    }
}

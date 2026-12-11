import Foundation
import Testing
@testable import Lumi

@Suite struct SmokeTests {
    @Test func rootViewExists() {
        _ = RootView()
    }

    @Test func appBundleIdentifier() {
        #expect(Bundle.main.bundleIdentifier == "com.aiu-media.lumi")
    }

    @Test func supportsPortraitAndUpsideDown() {
        let orientations = Bundle.main.object(forInfoDictionaryKey: "UISupportedInterfaceOrientations") as? [String]
        #expect(orientations?.contains("UIInterfaceOrientationPortrait") == true)
        #expect(orientations?.contains("UIInterfaceOrientationPortraitUpsideDown") == true)
    }
}

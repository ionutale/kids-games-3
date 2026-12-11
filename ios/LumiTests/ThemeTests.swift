import SwiftUI
import Testing
@testable import Lumi

@Test func brandColorsRoundTrip() {
    #expect(Theme.cream == Color(hex: 0xFFF7EC))
    #expect(Theme.honey == Color(hex: 0xF5A623))
    #expect(Theme.ink == Color(hex: 0x4A342E))
}

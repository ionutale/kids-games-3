import SwiftUI

/// Raw palette values ported from the web identity (`src/app.css`).
///
/// These are the only place hex values live; `Theme` gives them names.
enum Palette {
    static let cream: UInt32 = 0xFFF7EC
    static let card: UInt32 = 0xFFFDF7
    static let ink: UInt32 = 0x4A342E
    static let inkSoft: UInt32 = 0x7A5F56
    static let coral: UInt32 = 0xE4574F
    static let coralDeep: UInt32 = 0xB93A34
    static let honey: UInt32 = 0xF5A623
    static let sun: UInt32 = 0xFFD66E
    static let sky: UInt32 = 0x5AA9E6
    static let leaf: UInt32 = 0x5DA85F
    static let lilac: UInt32 = 0x9B7ED9
    static let blush: UInt32 = 0xF4A3A3
    static let line: UInt32 = 0xF0DFC8
    /// The night sky behind the `what-time` clock (`#2c3a66` on the web).
    static let nightSky: UInt32 = 0x2C3A66
    /// Background washes from the web's three radial gradients.
    static let honeyWash: UInt32 = 0xFFE9C9
    static let skyWash: UInt32 = 0xDCEFFF
    static let blushWash: UInt32 = 0xFFE3E3
}

/// Shared layout values from the web stylesheet.
enum Metrics {
    /// Card and sheet corner radius (`--radius`).
    static let radius: CGFloat = 22
    /// Smallest comfortable tap target for a child's finger.
    static let tapTarget: CGFloat = 64
    /// Height of the hard bottom lip under the primary button.
    static let buttonLip: CGFloat = 4
}

extension Color {
    /// Creates an opaque sRGB colour from a `0xRRGGBB` value.
    init(hex: UInt32, opacity: Double = 1) {
        let red = Double((hex >> 16) & 0xFF) / 255
        let green = Double((hex >> 8) & 0xFF) / 255
        let blue = Double(hex & 0xFF) / 255
        self.init(.sRGB, red: red, green: green, blue: blue, opacity: opacity)
    }
}

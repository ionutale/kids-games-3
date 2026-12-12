import SwiftUI

/// Brand colours and type for the native app.
///
/// Every value mirrors the web identity so both surfaces feel like Lumi.
enum Theme {
    static let cream = Color(hex: Palette.cream)
    static let card = Color(hex: Palette.card)
    static let ink = Color(hex: Palette.ink)
    static let inkSoft = Color(hex: Palette.inkSoft)
    static let coral = Color(hex: Palette.coral)
    static let coralDeep = Color(hex: Palette.coralDeep)
    static let honey = Color(hex: Palette.honey)
    static let sky = Color(hex: Palette.sky)
    static let leaf = Color(hex: Palette.leaf)
    static let lilac = Color(hex: Palette.lilac)
    static let blush = Color(hex: Palette.blush)
    static let line = Color(hex: Palette.line)
    /// Lighter amber on the sun's face.
    static let sun = Color(hex: Palette.sun)
    /// The night sky behind the what-time clock.
    static let nightSky = Color(hex: Palette.nightSky)

    /// The rounded system font. It is the only type used in the app.
    static func font(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
        .system(size: size, weight: weight, design: .rounded)
    }
}

import SwiftUI

/// The warm cream page background with the web's three soft radial washes.
struct CreamBackground: View {
    var body: some View {
        GeometryReader { proxy in
            ZStack {
                Theme.cream
                wash(Palette.honeyWash, at: UnitPoint(x: 0.12, y: 0.08), spread: 0.34, in: proxy.size)
                wash(Palette.skyWash, at: UnitPoint(x: 0.88, y: 0.12), spread: 0.30, in: proxy.size)
                wash(Palette.blushWash, at: UnitPoint(x: 0.85, y: 0.90), spread: 0.32, in: proxy.size)
            }
        }
        .ignoresSafeArea()
    }

    /// One radial wash, sized like the web's `circle at x y … transparent n%`.
    private func wash(
        _ hex: UInt32,
        at center: UnitPoint,
        spread: CGFloat,
        in size: CGSize
    ) -> RadialGradient {
        let tint = Color(hex: hex)
        let point = CGPoint(x: size.width * center.x, y: size.height * center.y)
        let corners: [CGPoint] = [
            CGPoint.zero,
            CGPoint(x: size.width, y: 0),
            CGPoint(x: 0, y: size.height),
            CGPoint(x: size.width, y: size.height),
        ]
        var farthest: CGFloat = 0
        for corner in corners {
            let dx = corner.x - point.x
            let dy = corner.y - point.y
            farthest = max(farthest, (dx * dx + dy * dy).squareRoot())
        }
        return RadialGradient(
            colors: [tint, tint.opacity(0)],
            center: center,
            startRadius: 0,
            endRadius: farthest * spread
        )
    }
}

#Preview {
    CreamBackground()
}

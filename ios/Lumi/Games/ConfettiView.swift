import SwiftUI

/// A deterministic sprinkle of paper confetti.
///
/// Every piece's position, size, tilt and colour comes from a fixed-seed
/// generator, so the same view always looks the same and screenshots/tests are
/// stable. Reduce Motion keeps a smaller, still sprinkle with no entrance
/// animation.
struct ConfettiView: View {
    var count: Int = 32

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var appeared = false

    private struct Piece {
        let x: Double
        let y: Double
        let width: Double
        let height: Double
        let rotation: Double
        let colorIndex: Int
    }

    var body: some View {
        let pieces = Self.pieces(count: reduceMotion ? min(count, 12) : count)

        GeometryReader { proxy in
            ZStack {
                ForEach(pieces.indices, id: \.self) { index in
                    let piece = pieces[index]
                    RoundedRectangle(cornerRadius: 2, style: .continuous)
                        .fill(Self.colors[piece.colorIndex % Self.colors.count])
                        .frame(width: piece.width, height: piece.height)
                        .rotationEffect(.degrees(piece.rotation))
                        .position(
                            x: piece.x * proxy.size.width,
                            y: piece.y * proxy.size.height
                        )
                }
            }
            .scaleEffect(appeared || reduceMotion ? 1 : 0.9)
            .opacity(appeared || reduceMotion ? 1 : 0)
            .animation(
                reduceMotion ? nil : .easeOut(duration: 0.35),
                value: appeared
            )
            .onAppear { appeared = true }
        }
        .accessibilityHidden(true)
        .allowsHitTesting(false)
    }

    private static let colors: [Color] = [
        Theme.honey,
        Theme.coral,
        Theme.leaf,
        Theme.sky,
        Theme.lilac,
        Theme.blush
    ]

    /// A tiny fixed-seed LCG: deterministic by construction, never Date/Random.
    private static func pieces(count: Int) -> [Piece] {
        var state: UInt64 = 0x9E37_79B9_7F4A_7C15
        func next() -> Double {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return Double((state >> 33) % 10_000) / 10_000
        }

        return (0..<max(0, count)).map { _ in
            Piece(
                x: next(),
                y: 0.08 + next() * 0.72,
                width: 5 + next() * 7,
                height: 8 + next() * 10,
                rotation: next() * 360,
                colorIndex: Int(next() * Double(colors.count))
            )
        }
    }
}

#if DEBUG
#Preview {
    ConfettiView()
        .frame(height: 240)
        .background(Theme.cream)
}
#endif

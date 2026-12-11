import SwiftUI

/// Lumi's sun: eight amber rays around an amber face with two eyes and a calm smile.
///
/// The rays turn once every ten seconds, matching the web animation, and stop
/// when Reduce Motion is on. The sun is decorative, as it is on the web.
struct LumiSun: View {
    var size: CGFloat = 64

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var rayAngle = Angle.zero

    private var unit: CGFloat { size / SunGeometry.grid }

    var body: some View {
        ZStack {
            SunRays()
                .stroke(Theme.honey, style: StrokeStyle(lineWidth: 5 * unit, lineCap: .round))
                .rotationEffect(rayAngle)
            Circle()
                .fill(Theme.sun)
                .padding(SunGeometry.faceInset * unit)
            SunEyes()
                .fill(Theme.ink)
            SunSmile()
                .stroke(Theme.ink, style: StrokeStyle(lineWidth: 2.6 * unit, lineCap: .round))
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
        .onAppear { updateRotation() }
        .onChange(of: reduceMotion) { _, _ in updateRotation() }
    }

    private func updateRotation() {
        if reduceMotion {
            withAnimation(nil) { rayAngle = .zero }
        } else {
            rayAngle = .zero
            withAnimation(.linear(duration: 10).repeatForever(autoreverses: false)) {
                rayAngle = .degrees(360)
            }
        }
    }
}

/// Geometry traced from the web SVG, which draws the sun in a 64 × 64 box.
private enum SunGeometry {
    static let grid: CGFloat = 64
    static let faceInset: CGFloat = 15
    static let rayInner: CGFloat = 20
    static let rayOuter: CGFloat = 28
    static let eyeOffsetX: CGFloat = 6
    static let eyeOffsetY: CGFloat = 2
    static let eyeRadius: CGFloat = 2.6
}

private struct SunRays: Shape {
    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / SunGeometry.grid
        let center = CGPoint(x: rect.midX, y: rect.midY)
        var path = Path()
        for index in 0..<8 {
            let angle = Double(index) * .pi / 4
            let direction = CGPoint(x: cos(angle), y: sin(angle))
            let inner = CGPoint(
                x: center.x + direction.x * SunGeometry.rayInner * scale,
                y: center.y + direction.y * SunGeometry.rayInner * scale
            )
            let outer = CGPoint(
                x: center.x + direction.x * SunGeometry.rayOuter * scale,
                y: center.y + direction.y * SunGeometry.rayOuter * scale
            )
            path.move(to: inner)
            path.addLine(to: outer)
        }
        return path
    }
}

private struct SunEyes: Shape {
    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / SunGeometry.grid
        let center = CGPoint(x: rect.midX, y: rect.midY)
        let radius = SunGeometry.eyeRadius * scale
        var path = Path()
        for offset in [-SunGeometry.eyeOffsetX, SunGeometry.eyeOffsetX] {
            let eye = CGPoint(
                x: center.x + offset * scale,
                y: center.y - SunGeometry.eyeOffsetY * scale
            )
            path.addEllipse(
                in: CGRect(
                    x: eye.x - radius,
                    y: eye.y - radius,
                    width: radius * 2,
                    height: radius * 2
                )
            )
        }
        return path
    }
}

private struct SunSmile: Shape {
    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / SunGeometry.grid
        let center = CGPoint(x: rect.midX, y: rect.midY)
        func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(
                x: center.x + (x - SunGeometry.grid / 2) * scale,
                y: center.y + (y - SunGeometry.grid / 2) * scale
            )
        }
        var path = Path()
        path.move(to: point(25, 37))
        path.addQuadCurve(to: point(39, 37), control: point(32, 43))
        return path
    }
}

#Preview {
    LumiSun(size: 160)
        .padding()
        .background(Theme.cream)
}

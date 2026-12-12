import Foundation
import SwiftUI

/// How far the balance beam is tipped.
///
/// `.rest` is the static scene. The shell drives `.left`/`.right` after correct
/// feedback or the stage-2 hint; the heavier cue in the scene alone never tips
/// the beam, so the picture does not give the answer away up front.
enum ScaleTip: String, Equatable, Sendable {
    case rest
    case left
    case right

    var angle: Double {
        switch self {
        case .rest: return 0
        case .left: return -10
        case .right: return 10
        }
    }
}

/// The heavy-light cue resolved from a `scale` scene.
///
/// The two objects are choice options, so the scene itself only carries which
/// side is heavier.
struct ScaleSceneModel: Equatable {
    let heavier: ScaleTip

    init?(spec: SceneSpec) {
        guard let label = spec.items.first(where: { $0.id == "heavier" })?.label,
              let tip = ScaleTip(rawValue: label) else {
            return nil
        }
        heavier = tip
    }
}

/// A `scale` scene: the native balance with two empty pans.
///
/// The objects stay on the choice options (showing them in both places would
/// duplicate every picture). The beam is at rest until the shell passes a tip.
struct ScaleScene: View {
    var tip: ScaleTip = .rest

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size

            ZStack {
                ScaleStand()
                    .fill(Theme.honey.opacity(0.55))
                    .overlay {
                        ScaleStand()
                            .stroke(Theme.inkSoft, lineWidth: max(1.5, min(size.width, size.height) * 0.008))
                    }

                RoundedRectangle(cornerRadius: size.width * 0.01, style: .continuous)
                    .fill(Theme.inkSoft)
                    .frame(width: size.width * 0.026, height: size.height * 0.2)
                    .position(x: size.width * 0.5, y: size.height * 0.54)

                ScaleBeam(size: size, tip: tip)
                    .position(x: size.width * 0.5, y: size.height * 0.44)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Balance scale")
    }
}

/// The beam, strings and empty pans. The whole group rotates around the post.
private struct ScaleBeam: View {
    let size: CGSize
    var tip: ScaleTip

    var body: some View {
        let beamWidth = size.width * 0.64
        let panWidth = size.width * 0.19
        let panHeight = size.height * 0.11
        let stringHeight = size.height * 0.11
        let panDrop = stringHeight + panHeight

        ZStack {
            Capsule()
                .fill(Theme.inkSoft)
                .frame(width: beamWidth, height: max(4, size.height * 0.036))

            pan(width: panWidth, height: panHeight, stringHeight: stringHeight)
                .offset(x: -beamWidth * 0.5, y: panDrop * 0.5)
            pan(width: panWidth, height: panHeight, stringHeight: stringHeight)
                .offset(x: beamWidth * 0.5, y: panDrop * 0.5)
        }
        .frame(width: beamWidth + panWidth, height: panDrop + panHeight * 0.4)
        .rotationEffect(.degrees(tip.angle))
    }

    private func pan(width: CGFloat, height: CGFloat, stringHeight: CGFloat) -> some View {
        VStack(spacing: 0) {
            Rectangle()
                .fill(Theme.inkSoft)
                .frame(width: max(1.5, size.width * 0.006), height: stringHeight)
            ScalePan()
                .fill(Theme.sun.opacity(0.65))
                .overlay {
                    ScalePan()
                        .stroke(Theme.inkSoft, lineWidth: max(1.5, size.width * 0.006))
                }
                .frame(width: width, height: height)
        }
        .frame(width: width)
    }
}

/// The trapezoid pan seen in the web's `ScaleArt`.
private struct ScalePan: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX - rect.width * 0.14, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.minX + rect.width * 0.14, y: rect.maxY))
        path.closeSubpath()
        return path
    }
}

/// The stand triangle traced from the web's `ScaleArt` viewBox.
private struct ScaleStand: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.width * 0.32, y: rect.height * 0.9))
        path.addLine(to: CGPoint(x: rect.width * 0.5, y: rect.height * 0.62))
        path.addLine(to: CGPoint(x: rect.width * 0.68, y: rect.height * 0.9))
        path.closeSubpath()
        return path
    }
}

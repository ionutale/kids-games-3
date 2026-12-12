import Foundation
import SwiftUI

/// The clock face resolved from a `clock` scene.
///
/// `hour` and `minute` are visual inputs. `part` (morning/day/night) is a
/// machine label used only to tint the sky cue; it is never printed as text.
/// The future player can read `part` for the day-part prompt without parsing
/// the scene again.
struct ClockSceneModel: Equatable {
    static let validParts: Set<String> = ["morning", "day", "night"]

    let hour: Int
    let minute: Int
    /// The raw machine label from the scene, kept for the shell's prompt logic.
    let part: String?

    init?(spec: SceneSpec) {
        func label(_ id: String) -> String? {
            spec.items.first(where: { $0.id == id })?.label
        }

        guard let hourLabel = label("hour"),
              let hour = Int(hourLabel),
              let minuteLabel = label("minute"),
              let minute = Int(minuteLabel) else {
            return nil
        }

        self.hour = hour
        self.minute = minute
        self.part = label("part").flatMap { $0.isEmpty ? nil : $0 }
    }

    /// The hour hand angle, measured clockwise from 12 o'clock.
    var hourAngle: Double {
        Double(hour % 12) / 12 * 360
    }

    /// The minute hand angle, measured clockwise from 12 o'clock.
    var minuteAngle: Double {
        Double(minute) / 60 * 360
    }

    /// VoiceOver copy. It deliberately omits the raw day-part enum.
    var accessibilityLabel: String {
        var label = "Clock showing \(hour) o'clock"
        if minute > 0 {
            label += " and \(minute) minutes"
        }
        return label
    }
}

/// A `clock` scene: a native clock face with an hour and minute hand.
///
/// The whole-hour model means `minute` is always 0 today, but the renderer
/// honours any minute the content supplies. The sky tint communicates the day
/// part; the raw `part` string is a cue behind the scenes only.
struct ClockScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let side = min(size.width, size.height) * 0.9

            if let clock = model.clock {
                ClockArt(clock: clock)
                    .frame(width: side, height: side)
                    .position(x: size.width / 2, y: size.height / 2)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(clock.accessibilityLabel)
            }
        }
    }
}

private struct ClockArt: View {
    let clock: ClockSceneModel

    private var sky: Color {
        switch clock.part {
        case "morning":
            return Theme.sun.opacity(0.55)
        case "night":
            return Theme.nightSky
        default:
            return Theme.sky.opacity(0.55)
        }
    }

    private var ground: Color {
        switch clock.part {
        case "morning":
            return Theme.leaf.opacity(0.5)
        case "night":
            return Theme.leaf.opacity(0.32)
        default:
            return Theme.leaf.opacity(0.65)
        }
    }

    var body: some View {
        GeometryReader { proxy in
            let side = min(proxy.size.width, proxy.size.height)
            let face = side * 0.54
            let faceCenter = CGPoint(x: side * 0.42, y: side * 0.5)

            ZStack(alignment: .topLeading) {
                RoundedRectangle(cornerRadius: side * 0.17, style: .continuous)
                    .fill(sky)

                Rectangle()
                    .fill(ground)
                    .frame(width: side, height: side * 0.28)
                    .offset(y: side * 0.72)

                skyBody(side: side)

                clockFace(face: face)
                    .position(faceCenter)
            }
            .frame(width: side, height: side)
            .clipShape(RoundedRectangle(cornerRadius: side * 0.17, style: .continuous))
            .position(x: proxy.size.width / 2, y: proxy.size.height / 2)
        }
    }

    @ViewBuilder
    private func skyBody(side: CGFloat) -> some View {
        if clock.part == "night" {
            ZStack {
                Circle()
                    .fill(Theme.sun.opacity(0.9))
                    .frame(width: side * 0.2, height: side * 0.2)
                Circle()
                    .fill(sky)
                    .frame(width: side * 0.18, height: side * 0.18)
                    .offset(x: side * 0.035, y: -side * 0.02)
            }
            .position(x: side * 0.72, y: side * 0.22)

            ForEach(0..<3, id: \.self) { index in
                Circle()
                    .fill(Theme.card.opacity(0.9))
                    .frame(width: side * 0.022, height: side * 0.022)
                    .position(
                        x: side * (0.2 + CGFloat(index) * 0.1),
                        y: side * (0.16 + CGFloat(index % 2) * 0.08)
                    )
            }
        } else {
            Circle()
                .fill(Theme.sun)
                .frame(width: side * 0.24, height: side * 0.24)
                .position(x: side * 0.72, y: side * 0.22)
        }
    }

    private func clockFace(face: CGFloat) -> some View {
        ZStack {
            Circle()
                .fill(Theme.card)
            Circle()
                .stroke(Theme.ink, lineWidth: max(2, face * 0.028))

            ForEach(0..<12, id: \.self) { index in
                let angle = Double(index) / 12 * 2 * Double.pi - .pi / 2
                let mark = face * (index % 3 == 0 ? 0.055 : 0.035)
                Circle()
                    .fill(Theme.ink.opacity(index % 3 == 0 ? 0.9 : 0.55))
                    .frame(width: mark, height: mark)
                    .offset(
                        x: CGFloat(cos(angle)) * face * 0.37,
                        y: CGFloat(sin(angle)) * face * 0.37
                    )
            }

            ClockHand(angleDegrees: clock.hourAngle, length: 0.46)
                .stroke(
                    Theme.ink,
                    style: StrokeStyle(lineWidth: max(2, face * 0.045), lineCap: .round)
                )
                .frame(width: face, height: face)

            ClockHand(angleDegrees: clock.minuteAngle, length: 0.64)
                .stroke(
                    Theme.coral,
                    style: StrokeStyle(lineWidth: max(1.5, face * 0.03), lineCap: .round)
                )
                .frame(width: face, height: face)

            Circle()
                .fill(Theme.ink)
                .frame(width: face * 0.08, height: face * 0.08)
        }
        .frame(width: face, height: face)
    }
}

/// A clock hand drawn from the face centre outward. `length` is a fraction of
/// the face radius and the angle is clockwise from 12 o'clock.
private struct ClockHand: Shape {
    let angleDegrees: Double
    let length: CGFloat

    func path(in rect: CGRect) -> Path {
        let center = CGPoint(x: rect.midX, y: rect.midY)
        let angle = (angleDegrees - 90) * .pi / 180
        let radius = min(rect.width, rect.height) / 2 * length
        let end = CGPoint(
            x: center.x + CGFloat(cos(angle)) * radius,
            y: center.y + CGFloat(sin(angle)) * radius
        )

        var path = Path()
        path.move(to: center)
        path.addLine(to: end)
        return path
    }
}

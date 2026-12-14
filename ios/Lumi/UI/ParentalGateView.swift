import SwiftUI

/// Full-screen arithmetic gate shown before the paywall.
///
/// The copy comes from the content pack (`UIStrings`); nothing here is
/// hardcoded app chrome. A correct answer calls `onPass`; a wrong answer shakes
/// (unless Reduce Motion is on) and shows a new sum.
struct ParentalGateView: View {
    let strings: UIStrings
    let onPass: () -> Void
    let onCancel: () -> Void

    @State private var model = GateModel()
    @State private var shake: CGFloat = 0
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            CreamBackground()
                .ignoresSafeArea()

            VStack(spacing: 26) {
                Spacer(minLength: 20)

                VStack(spacing: 10) {
                    Text(strings["grownUpsTitle"])
                        .font(Theme.font(34, weight: .heavy))
                        .foregroundStyle(Theme.ink)
                        .multilineTextAlignment(.center)
                        .accessibilityIdentifier("gate.title")
                        .accessibilityAddTraits(.isHeader)

                    Text(strings["grownUpsPrompt"])
                        .font(Theme.font(20, weight: .regular))
                        .foregroundStyle(Theme.inkSoft)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                }

                expression

                choices

                Button(action: onCancel) {
                    Text(strings["cancel"])
                        .font(Theme.font(20, weight: .semibold))
                        .foregroundStyle(Theme.inkSoft)
                        .frame(minWidth: 168, minHeight: Metrics.tapTarget)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("gate.cancel")

                Spacer(minLength: 20)
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 16)
            .frame(maxWidth: 620)
        }
    }

    private var expression: some View {
        Text(model.problem.expression)
            .font(Theme.font(58, weight: .heavy))
            .monospacedDigit()
            .foregroundStyle(Theme.ink)
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .padding(.horizontal, 36)
            .frame(height: 108)
            .background {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .fill(Theme.card)
            }
            .overlay {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .stroke(Theme.line, lineWidth: 2)
            }
            .modifier(ShakeEffect(animatableData: shake))
            .accessibilityIdentifier("gate.expression")
            .accessibilityLabel(model.problem.expression)
    }

    private var choices: some View {
        HStack(spacing: 14) {
            ForEach(model.problem.choices, id: \.self) { value in
                Button {
                    submit(value)
                } label: {
                    Text("\(value)")
                        .font(Theme.font(32, weight: .heavy))
                        .monospacedDigit()
                        .foregroundStyle(Theme.ink)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: Metrics.tapTarget + 8)
                        .background {
                            RoundedRectangle(cornerRadius: Metrics.radius * 0.75, style: .continuous)
                                .fill(Theme.card)
                        }
                        .overlay {
                            RoundedRectangle(cornerRadius: Metrics.radius * 0.75, style: .continuous)
                                .stroke(Theme.line, lineWidth: 2)
                        }
                        .contentShape(
                            RoundedRectangle(cornerRadius: Metrics.radius * 0.75, style: .continuous)
                        )
                }
                .buttonStyle(GateAnswerStyle())
                .accessibilityIdentifier("gate.answer.\(value)")
                .accessibilityLabel("\(value)")
            }
        }
        .frame(maxWidth: 430)
    }

    private func submit(_ value: Int) {
        if model.submit(value) {
            onPass()
        } else if !reduceMotion {
            withAnimation(.easeInOut(duration: 0.35)) {
                shake += 1
            }
        }
    }
}

/// A small press response for the three number buttons.
private struct GateAnswerStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.96 : 1)
            .brightness(configuration.isPressed ? -0.03 : 0)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

/// A horizontal shake used only for a wrong answer. The caller checks Reduce
/// Motion before animating `animatableData`.
private struct ShakeEffect: GeometryEffect {
    var animatableData: CGFloat

    func effectValue(size: CGSize) -> ProjectionTransform {
        let translation = 12 * CGFloat(sin(Double(animatableData * .pi * 3)))
        return ProjectionTransform(CGAffineTransform(translationX: translation, y: 0))
    }
}

#if DEBUG
#Preview {
    ParentalGateView(
        strings: UIStrings(values: [
            "grownUpsTitle": "For grown-ups",
            "grownUpsPrompt": "Solve the sum to continue.",
            "cancel": "Cancel"
        ]),
        onPass: {},
        onCancel: {}
    )
}
#endif

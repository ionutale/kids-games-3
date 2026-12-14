import SwiftUI

/// The choice engine's option board.
///
/// It renders the payload's own `optionLayout` (row, grid or column) and the
/// content's art or text. The view only reports the tapped id: correctness,
/// hints and advancing belong to `GameSession` behind `GameShellModel`.
///
/// At hint stage two the correct option gets a honey highlight and the
/// accessibility value `hint`, which is how UI tests (and VoiceOver) can name it
/// without depending on localized labels.
struct ChoiceGameView: View {
    let payload: ChoicePayload
    let phase: GameSession.Phase
    let hintStage: Int
    let hintAnswer: String?
    let shakeTrigger: Int
    let onSelect: (String) -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var shakes: CGFloat = 0

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    var body: some View {
        options
            .modifier(ShakeEffect(animatableData: shakes))
            .onChange(of: shakeTrigger) { _, _ in
                guard !reduceMotion else { return }
                withAnimation(.linear(duration: 0.4)) {
                    shakes += 1
                }
            }
    }

    @ViewBuilder
    private var options: some View {
        switch payload.optionLayout {
        case .row:
            HStack(alignment: .top, spacing: 12) {
                ForEach(payload.options) { option in
                    optionButton(option)
                }
            }
        case .grid:
            LazyVGrid(
                columns: [GridItem(.adaptive(minimum: isRegular ? 160 : 104), spacing: 12)],
                spacing: 12
            ) {
                ForEach(payload.options) { option in
                    optionButton(option)
                }
            }
        case .column:
            VStack(spacing: 12) {
                ForEach(payload.options) { option in
                    optionButton(option)
                }
            }
        }
    }

    private func optionButton(_ option: ChoiceOption) -> some View {
        let content = OptionArtContent(option: option)
        let isHint = hintStage >= HintRules.maximumStage && hintAnswer == option.id
        let isDisabled = phase == .correct || phase == .levelComplete

        return Button {
            onSelect(option.id)
        } label: {
            OptionArtView(option: option)
                .padding(12)
                .frame(maxWidth: .infinity)
                .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
                .background {
                    RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                        .fill(isHint ? Theme.honey.opacity(0.26) : Theme.card)
                }
                .overlay {
                    RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                        .stroke(isHint ? Theme.honey : Theme.line, lineWidth: isHint ? 3 : 2)
                }
                .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .disabled(isDisabled)
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("option.\(option.id)")
        .accessibilityLabel(content.accessibilityLabel)
        .accessibilityValue(isHint ? "hint" : "")
        .accessibilityAddTraits(.isButton)
    }
}

/// A short horizontal shake for wrong answers. Reduce Motion never starts it.
private struct ShakeEffect: GeometryEffect {
    var travel: CGFloat = 10
    var animatableData: CGFloat

    func effectValue(size: CGSize) -> ProjectionTransform {
        ProjectionTransform(
            CGAffineTransform(translationX: travel * sin(animatableData * .pi * 6), y: 0)
        )
    }
}

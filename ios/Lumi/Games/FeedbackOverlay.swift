import SwiftUI

/// A small floating badge that says "Yes!" or "Try again!" after an answer.
///
/// It never covers the options and never accepts touches, so a child can keep
/// tapping while the feedback shows. The view is feedback only: the shell owns
/// the phase and the 0.9 s advance.
struct FeedbackOverlay: View {
    let feedback: GameFeedback
    let strings: UIStrings

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var appeared = false

    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: icon)
                .font(.system(size: 24, weight: .heavy))

            Text(title)
                .font(Theme.font(22, weight: .heavy))
                .lineLimit(1)
        }
        .foregroundStyle(Theme.ink)
        .padding(.horizontal, 22)
        .padding(.vertical, 12)
        .background {
            Capsule().fill(tint.opacity(0.24))
        }
        .overlay {
            Capsule().stroke(tint, lineWidth: 3)
        }
        .shadow(color: Theme.ink.opacity(0.10), radius: 10, y: 4)
        .scaleEffect(appeared || reduceMotion ? 1 : 0.82)
        .opacity(appeared || reduceMotion ? 1 : 0)
        .animation(reduceMotion ? nil : .spring(response: 0.28, dampingFraction: 0.7), value: appeared)
        .onAppear { appeared = true }
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier(identifier)
        .accessibilityLabel(title)
        .allowsHitTesting(false)
    }

    private var isPositive: Bool {
        feedback == .correct || feedback == .win
    }

    private var icon: String {
        isPositive ? "checkmark.circle.fill" : "heart.circle.fill"
    }

    private var title: String {
        switch feedback {
        case .correct:
            strings["correctTap"]
        case .wrong:
            strings["tryAgain"]
        case .win:
            strings["levelComplete"]
        }
    }

    private var tint: Color {
        isPositive ? Theme.leaf : Theme.coral
    }

    private var identifier: String {
        switch feedback {
        case .correct:
            "feedback.correct"
        case .wrong:
            "feedback.wrong"
        case .win:
            "feedback.win"
        }
    }
}

#if DEBUG
#Preview {
    VStack(spacing: 20) {
        FeedbackOverlay(feedback: .correct, strings: UIStrings(values: [:]))
        FeedbackOverlay(feedback: .wrong, strings: UIStrings(values: [:]))
    }
    .padding()
    .background(Theme.cream)
}
#endif

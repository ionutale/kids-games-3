import SwiftUI

/// The round pips: filled for answered rounds, a honey ring on the current
/// round, soft dots for the rounds still ahead.
///
/// One accessibility element exposes the zero-based round index as its value so
/// UI tests can follow play without reading localized text.
struct ProgressPips: View {
    let pips: [Bool]
    let roundIndex: Int
    var identifier: String = "game.pips"

    var body: some View {
        HStack(spacing: 6) {
            ForEach(pips.indices, id: \.self) { index in
                Circle()
                    .fill(fill(at: index))
                    .frame(width: diameter(at: index), height: diameter(at: index))
                    .overlay {
                        if index == roundIndex, !pips[index] {
                            Circle()
                                .stroke(Theme.honey, lineWidth: 2)
                        }
                    }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier(identifier)
        .accessibilityLabel(label)
        .accessibilityValue("\(roundIndex)")
    }

    private func fill(at index: Int) -> Color {
        if pips[index] {
            return Theme.leaf
        }
        if index == roundIndex {
            return Theme.honey.opacity(0.35)
        }
        return Theme.line
    }

    private func diameter(at index: Int) -> CGFloat {
        index == roundIndex ? 14 : 10
    }

    private var label: String {
        guard !pips.isEmpty else { return "0 / 0" }
        let current = min(max(roundIndex + 1, 1), pips.count)
        return "\(current) / \(pips.count)"
    }
}

#if DEBUG
#Preview {
    ProgressPips(pips: [true, false, false], roundIndex: 1)
        .padding()
        .background(Theme.cream)
}
#endif

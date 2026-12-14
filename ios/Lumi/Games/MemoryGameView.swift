import SwiftUI
import UIKit

/// The memory engine's card board.
///
/// A card is face down (the Lumi sun, never a spoiler) until it is tapped. Two
/// face-up cards either match and stay up or mismatch and remain visible for a
/// 900 ms look. `MemorySession` owns the flip/match rules; the view owns only
/// the delay `Task`.
///
/// At hint stage two the first unmatched pair carries the accessibility value
/// `hint`, which is how the UI tests and VoiceOver can name it without seeing
/// the card's word.
struct MemoryGameView: View {
    let phase: GameSession.Phase
    let hintStage: Int
    let shakeTrigger: Int
    let feedback: GameFeedback?
    let onInteraction: () -> Void
    let onPlace: () -> Void
    let onAnswer: (Bool) -> Void
    let onMismatch: () -> Void
    let onTransientClear: () -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var session: MemorySession
    @State private var shakes: CGFloat = 0
    /// Drives the 900 ms mismatch look through `.task(id:)`, which SwiftUI
    /// cancels if the board disappears or a replay recreates the view.
    @State private var isWaitingForFlipBack = false

    init(
        round: RoundContent,
        phase: GameSession.Phase,
        hintStage: Int,
        shakeTrigger: Int,
        feedback: GameFeedback?,
        onInteraction: @escaping () -> Void,
        onPlace: @escaping () -> Void,
        onAnswer: @escaping (Bool) -> Void,
        onMismatch: @escaping () -> Void,
        onTransientClear: @escaping () -> Void
    ) {
        self.phase = phase
        self.hintStage = hintStage
        self.shakeTrigger = shakeTrigger
        self.feedback = feedback
        self.onInteraction = onInteraction
        self.onPlace = onPlace
        self.onAnswer = onAnswer
        self.onMismatch = onMismatch
        self.onTransientClear = onTransientClear
        _session = State(initialValue: MemorySession(round: round))
    }

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var isAnswerable: Bool {
        phase == .playing || phase == .wrong
    }

    private var isHintStage: Bool {
        hintStage >= HintRules.maximumStage
    }

    private var hintCardIDs: Set<String> {
        isHintStage ? Set(session.hintCardIDs) : []
    }

    private var columns: [GridItem] {
        Array(
            repeating: GridItem(.flexible(), spacing: isRegular ? 14 : 10, alignment: .center),
            count: session.columns
        )
    }

    /// Wrong answers and mismatch feedback both shake the board.
    private var wrongPulse: Int {
        shakeTrigger + (feedback == .wrong ? 1 : 0)
    }

    var body: some View {
        LazyVGrid(columns: columns, spacing: isRegular ? 14 : 10) {
            ForEach(session.cards) { card in
                cardButton(card)
            }
        }
        .frame(maxWidth: isRegular ? 560 : .infinity)
        .frame(maxWidth: .infinity)
        .modifier(AnswerShake(animatableData: shakes))
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("memory.board")
        .onChange(of: wrongPulse) { _, _ in
            guard feedback == .wrong, !reduceMotion else { return }
            withAnimation(.linear(duration: 0.4)) {
                shakes += 1
            }
        }
        .task(id: isWaitingForFlipBack) {
            guard isWaitingForFlipBack else { return }
            do {
                try await Task.sleep(for: .seconds(0.9))
            } catch {
                return
            }
            isWaitingForFlipBack = false
            session.flipBack()
            onTransientClear()
        }
    }

    // MARK: - Cards

    private func cardButton(_ card: MemoryCard) -> some View {
        let isMatched = session.isMatched(card.id)
        let isFaceUp = session.isFaceUp(card.id)
        let isHint = hintCardIDs.contains(card.id) && !isMatched
        let value = isHint ? "hint" : (isMatched ? "matched" : (isFaceUp ? "faceUp" : "hidden"))
        let corner = session.columns >= 4 ? 14.0 : 20.0

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            handle(session.tapCard(id: card.id))
        } label: {
            cardFace(card, isFaceUp: isFaceUp, isMatched: isMatched, corner: corner)
                .aspectRatio(1, contentMode: .fit)
                .frame(maxWidth: .infinity)
                .background {
                    RoundedRectangle(cornerRadius: corner, style: .continuous)
                        .fill(Theme.card)
                }
                .overlay {
                    RoundedRectangle(cornerRadius: corner, style: .continuous)
                        .stroke(
                            isHint
                                ? Theme.honey
                                : (isMatched ? Theme.leaf : (isFaceUp ? Theme.sky : Theme.line)),
                            lineWidth: isHint || isMatched ? 3 : 2
                        )
                }
                .contentShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .disabled(!isAnswerable || isMatched)
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("memory.card.\(card.id)")
        .accessibilityLabel(cardLabel(card, isFaceUp: isFaceUp))
        .accessibilityValue(value)
        .accessibilityAddTraits(.isButton)
    }

    @ViewBuilder
    private func cardFace(
        _ card: MemoryCard,
        isFaceUp: Bool,
        isMatched: Bool,
        corner: CGFloat
    ) -> some View {
        ZStack {
            if isFaceUp {
                RoundedRectangle(cornerRadius: corner, style: .continuous)
                    .fill(isMatched ? Theme.leaf.opacity(0.16) : Theme.card)

                if let key = card.art?.key, let image = ArtCatalog.image(for: key) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFit()
                        .padding(10)
                } else if let label = card.label, !label.isEmpty {
                    Text(label)
                        .font(Theme.font(20, weight: .bold))
                        .foregroundStyle(Theme.ink)
                        .minimumScaleFactor(0.5)
                        .lineLimit(2)
                        .multilineTextAlignment(.center)
                        .padding(8)
                }

                if isMatched {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: 22, weight: .bold))
                        .foregroundStyle(Theme.leaf)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                        .padding(6)
                }
            } else {
                Image(systemName: "sun.max.fill")
                    .font(.system(size: 34, weight: .bold))
                    .foregroundStyle(Theme.honey)
            }
        }
        .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
        .padding(4)
    }

    /// Face-down cards must never announce their word.
    private func cardLabel(_ card: MemoryCard, isFaceUp: Bool) -> String {
        guard isFaceUp else { return "Hidden card" }
        if let label = card.label, !label.isEmpty { return label }
        if let key = card.art?.key { return SceneModel.humanizedArtName(key) }
        return "Card"
    }

    // MARK: - Interaction

    private func handle(_ outcome: MemorySession.Outcome) {
        switch outcome {
        case .first:
            break
        case .match:
            onPlace()
        case .mismatch:
            onMismatch()
            isWaitingForFlipBack = true
        case .solved:
            onPlace()
            onAnswer(true)
        case .ignored:
            break
        }
    }
}

import SwiftUI
import UIKit

/// The spell engine's word slots and letter tray.
///
/// The word fills left to right. The tray may be longer than the word (decoy
/// letters) and may repeat a letter, so `SpellSession` gives every tray position
/// its own tile id. Only the next word letter is accepted; a wrong tile stays in
/// the tray and shakes the board.
///
/// At hint stage two every unused tile carrying the next letter gets a honey
/// outline and the accessibility value `hint`.
struct SpellGameView: View {
    let phase: GameSession.Phase
    let hintStage: Int
    let shakeTrigger: Int
    let feedback: GameFeedback?
    let onInteraction: () -> Void
    let onPlace: () -> Void
    let onAnswer: (Bool) -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var session: SpellSession
    @State private var shakes: CGFloat = 0

    private let picture: String?

    init(
        round: RoundContent,
        phase: GameSession.Phase,
        hintStage: Int,
        shakeTrigger: Int,
        feedback: GameFeedback?,
        onInteraction: @escaping () -> Void,
        onPlace: @escaping () -> Void,
        onAnswer: @escaping (Bool) -> Void
    ) {
        self.phase = phase
        self.hintStage = hintStage
        self.shakeTrigger = shakeTrigger
        self.feedback = feedback
        self.onInteraction = onInteraction
        self.onPlace = onPlace
        self.onAnswer = onAnswer
        _session = State(initialValue: SpellSession(round: round))
        picture = round.scene.items.first { $0.id == "picture" }?.label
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

    private var hintTileIDs: Set<String> {
        isHintStage ? Set(session.hintTileIDs) : []
    }

    /// Wrong letters and other wrong feedback both shake the board.
    private var wrongPulse: Int {
        shakeTrigger + (feedback == .wrong ? 1 : 0)
    }

    var body: some View {
        VStack(spacing: isRegular ? 18 : 14) {
            if let picture, !picture.isEmpty {
                Text(picture)
                    .font(.system(size: isRegular ? 84 : 68))
                    .frame(minWidth: Metrics.tapTarget, minHeight: Metrics.tapTarget)
                    .accessibilityIdentifier("spell.picture")
                    .accessibilityLabel("Word picture")
            }

            wordSlots
            tray
        }
        .modifier(AnswerShake(animatableData: shakes))
        .onChange(of: wrongPulse) { _, _ in
            guard feedback == .wrong, !reduceMotion else { return }
            withAnimation(.linear(duration: 0.4)) {
                shakes += 1
            }
        }
    }

    // MARK: - Word

    private var wordSlots: some View {
        GeometryReader { proxy in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: isRegular ? 12 : 8) {
                    ForEach(session.letters.indices, id: \.self) { index in
                        slotTile(index: index)
                    }
                }
                .frame(minWidth: proxy.size.width)
                .padding(.vertical, 2)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .frame(height: slotSide + 6)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("spell.word")
    }

    private var slotSide: CGFloat {
        isRegular ? 78 : 58
    }

    private func slotTile(index: Int) -> some View {
        let placed = session.placedLetters
        let letter = index < placed.count ? placed[index] : nil
        let isNext = letter == nil && index == placed.count && isHintStage
        let side = slotSide

        return Text(letter ?? "")
            .font(Theme.font(isRegular ? 46 : 36, weight: .heavy))
            .foregroundStyle(Theme.ink)
            .frame(width: side, height: side)
            .background {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(letter == nil ? Theme.card.opacity(0.6) : Theme.leaf.opacity(0.18))
            }
            .overlay {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(
                        isNext ? Theme.honey : Theme.line,
                        style: StrokeStyle(
                            lineWidth: isNext ? 3 : 2,
                            dash: letter == nil ? [6, 4] : []
                        )
                    )
            }
            .accessibilityElement(children: .ignore)
            .accessibilityIdentifier("spell.slot.\(index)")
            .accessibilityLabel(letter ?? "Empty slot")
            .accessibilityValue(letter == nil ? "" : "filled")
    }

    // MARK: - Tray

    private var tray: some View {
        LazyVGrid(
            columns: [GridItem(.adaptive(minimum: isRegular ? 86 : 66), spacing: 10)],
            spacing: 10
        ) {
            ForEach(session.tiles) { tile in
                tileButton(tile)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("spell.tray")
    }

    private func tileButton(_ tile: SpellSession.Tile) -> some View {
        let isUsed = session.isTileUsed(tile.id)
        let isHint = hintTileIDs.contains(tile.id)
        let value = isHint ? "hint" : (isUsed ? "used" : "")
        let side: CGFloat = isRegular ? 76 : Metrics.tapTarget

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            handle(session.tapTile(id: tile.id))
        } label: {
            Text(tile.letter)
                .font(Theme.font(isRegular ? 40 : 32, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .frame(width: side, height: side)
                .background {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .fill(
                            isUsed
                                ? Theme.cream.opacity(0.7)
                                : (isHint ? Theme.honey.opacity(0.24) : Theme.card)
                        )
                }
                .overlay {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(isHint ? Theme.honey : Theme.line, lineWidth: isHint ? 3 : 2)
                }
                .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .disabled(!isAnswerable || isUsed)
        .opacity(isUsed ? 0.4 : 1)
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("spell.tile.\(tile.id)")
        .accessibilityLabel(tile.letter)
        .accessibilityValue(value)
        .accessibilityAddTraits(.isButton)
    }

    // MARK: - Interaction

    private func handle(_ outcome: SpellSession.Outcome) {
        switch outcome {
        case .placed:
            onPlace()
        case .wrong:
            onAnswer(false)
        case .solved:
            onPlace()
            onAnswer(true)
        case .ignored:
            break
        }
    }
}

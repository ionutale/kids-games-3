import SwiftUI
import UIKit

/// The jigsaw engine's square board and tray.
///
/// The board reuses `JigsawBoardGeometry`: a square canvas whose cell width is
/// `boardSide / columns` and cell height is `boardSide / rows`. The exporter's
/// fragments have exactly that aspect for every board shape, so a placed piece
/// fills its cell without crop or stretch.
///
/// The child taps a piece and then a slot, or drags a piece 8 pt+ onto a slot.
/// Only a piece's own payload `slotID` accepts it. At hint stage two the next
/// piece and its slot get a honey outline and the accessibility value `hint`.
struct JigsawGameView: View {
    let phase: GameSession.Phase
    let hintStage: Int
    let shakeTrigger: Int
    let feedback: GameFeedback?
    let onInteraction: () -> Void
    let onPlace: () -> Void
    let onAnswer: (Bool) -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var session: JigsawSession
    @State private var shakes: CGFloat = 0
    @State private var slotFrames: [String: CGRect] = [:]
    @State private var draggingPieceID: String?
    @State private var dropTargetSlotID: String?

    private let model: JigsawSceneModel
    private static let coordinateSpace = "jigsaw.board"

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

        let session = JigsawSession(round: round)
        _session = State(initialValue: session)
        model = JigsawSceneModel(payload: session.payload)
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

    private var hintPieceID: String? {
        isHintStage ? session.hintPieceID : nil
    }

    private var hintSlotID: String? {
        isHintStage ? session.hintSlotID : nil
    }

    /// Wrong answers and other wrong feedback both shake the board.
    private var wrongPulse: Int {
        shakeTrigger + (feedback == .wrong ? 1 : 0)
    }

    var body: some View {
        VStack(spacing: isRegular ? 16 : 12) {
            board
            tray
        }
        .coordinateSpace(name: Self.coordinateSpace)
        .modifier(AnswerShake(animatableData: shakes))
        .onChange(of: wrongPulse) { _, _ in
            guard feedback == .wrong, !reduceMotion else { return }
            withAnimation(.linear(duration: 0.4)) {
                shakes += 1
            }
        }
        .onPreferenceChange(JigsawSlotFramesKey.self) { frames in
            slotFrames = frames
        }
    }

    // MARK: - Board

    private var board: some View {
        Color.clear
            .aspectRatio(1, contentMode: .fit)
            .frame(maxWidth: isRegular ? 480 : .infinity)
            .frame(maxWidth: .infinity)
            .overlay {
                GeometryReader { proxy in
                    let geometry = JigsawBoardGeometry(
                        columns: session.board.columns,
                        rows: session.board.rows,
                        in: proxy.size
                    )

                    ZStack {
                        if let geometry {
                            RoundedRectangle(cornerRadius: 18, style: .continuous)
                                .fill(Theme.card.opacity(0.55))
                                .frame(width: geometry.boardSide, height: geometry.boardSide)
                                .position(
                                    x: proxy.size.width / 2,
                                    y: proxy.size.height / 2
                                )

                            ForEach(
                                Array(session.board.slotIDs.enumerated()),
                                id: \.element
                            ) { index, slotID in
                                let position = model.coordinate(forSlot: slotID, at: index)
                                let frame = geometry.frame(
                                    row: position.row,
                                    column: position.column
                                )

                                slotButton(slotID, frame: frame)
                                    .position(x: frame.midX, y: frame.midY)
                            }
                        }
                    }
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("jigsaw.board")
    }

    private func slotButton(_ slotID: String, frame: CGRect) -> some View {
        let pieceID = session.placedPieceID(forSlot: slotID)
        let isFilled = pieceID != nil
        let isHint = hintSlotID == slotID && !isFilled
        let isDropTarget = dropTargetSlotID == slotID
        let corner = max(4, min(frame.width, frame.height) * 0.08)

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            handle(session.tapSlot(slotID: slotID))
        } label: {
            ZStack {
                RoundedRectangle(cornerRadius: corner, style: .continuous)
                    .fill(isFilled ? Theme.card : Theme.cream.opacity(0.5))

                RoundedRectangle(cornerRadius: corner, style: .continuous)
                    .stroke(
                        isDropTarget ? Theme.coral : (isHint ? Theme.honey : Theme.line),
                        style: StrokeStyle(
                            lineWidth: isDropTarget || isHint ? 3 : 1.5,
                            dash: isFilled ? [] : [5, 4]
                        )
                    )

                if let pieceID,
                   let piece = session.pieces.first(where: { $0.id == pieceID }) {
                    fragment(piece, width: frame.width, height: frame.height)
                }
            }
            .frame(width: frame.width, height: frame.height)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!isAnswerable || isFilled)
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("jigsaw.slot.\(slotID)")
        .accessibilityLabel(isFilled ? "Placed piece" : "Empty spot")
        .accessibilityValue(isHint ? "hint" : (isFilled ? "filled" : ""))
        .accessibilityAddTraits(.isButton)
        .background {
            GeometryReader { proxy in
                Color.clear.preference(
                    key: JigsawSlotFramesKey.self,
                    value: [slotID: proxy.frame(in: .named(Self.coordinateSpace))]
                )
            }
        }
    }

    // MARK: - Tray

    private var tray: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                ForEach(session.pieces.filter { !session.isPiecePlaced($0.id) }) { piece in
                    pieceButton(piece)
                }
            }
            .padding(.vertical, 4)
        }
        .scrollBounceBehavior(.basedOnSize)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("jigsaw.tray")
    }

    private func pieceButton(_ piece: JigsawPiece) -> some View {
        let isSelected = session.selectedPieceID == piece.id
        let isHint = hintPieceID == piece.id
        let value = isSelected ? "selected" : (isHint ? "hint" : "")
        let side: CGFloat = isRegular ? 84 : 72

        return Button {
            guard isAnswerable else { return }
            onInteraction()
            session.selectPiece(id: piece.id)
        } label: {
            fragment(piece, width: side, height: side)
                .padding(6)
                .frame(width: side + 12, height: side + 12)
                .background {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .fill(
                            isSelected
                                ? Theme.sky.opacity(0.22)
                                : (isHint ? Theme.honey.opacity(0.24) : Theme.card)
                        )
                }
                .overlay {
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(
                            isSelected ? Theme.sky : (isHint ? Theme.honey : Theme.line),
                            lineWidth: isSelected || isHint ? 3 : 2
                        )
                }
                .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .disabled(!isAnswerable)
        .opacity(draggingPieceID == piece.id ? 0.55 : 1)
        .accessibilityElement(children: .ignore)
        .accessibilityIdentifier("jigsaw.piece.\(piece.id)")
        .accessibilityLabel("Puzzle piece")
        .accessibilityValue(value)
        .accessibilityAddTraits(.isButton)
        .simultaneousGesture(dragGesture(for: piece.id))
    }

    /// One exported fragment. The frame on the board is exactly its cell, so
    /// `scaledToFill` cannot crop; in the tray the dark square is a container
    /// and `scaledToFit` preserves the fragment's own aspect.
    @ViewBuilder
    private func fragment(_ piece: JigsawPiece, width: CGFloat, height: CGFloat) -> some View {
        if let key = piece.art?.key, let image = ArtCatalog.image(for: key) {
            Image(uiImage: image)
                .resizable()
                .scaledToFit()
                .frame(width: width, height: height)
                .clipped()
        } else {
            RoundedRectangle(cornerRadius: 6, style: .continuous)
                .fill(Theme.cream)
                .overlay {
                    Image(systemName: "puzzlepiece.fill")
                        .font(.system(size: min(width, height) * 0.4, weight: .bold))
                        .foregroundStyle(Theme.inkSoft)
                }
                .frame(width: width, height: height)
        }
    }

    // MARK: - Interaction

    private func handle(_ outcome: JigsawSession.Outcome) {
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

    private func dragGesture(for pieceID: String) -> some Gesture {
        DragGesture(minimumDistance: 8, coordinateSpace: .named(Self.coordinateSpace))
            .onChanged { value in
                guard isAnswerable else { return }
                draggingPieceID = pieceID
                dropTargetSlotID = slotID(at: value.location)
            }
            .onEnded { value in
                defer {
                    draggingPieceID = nil
                    dropTargetSlotID = nil
                }
                guard isAnswerable else { return }
                onInteraction()
                guard let slotID = slotID(at: value.location) else { return }
                handle(session.drop(pieceID: pieceID, onSlot: slotID))
            }
    }

    private func slotID(at point: CGPoint) -> String? {
        slotFrames
            .filter { session.placedPieceID(forSlot: $0.key) == nil }
            .first { $0.value.contains(point) }?
            .key
    }
}

private struct JigsawSlotFramesKey: PreferenceKey {
    nonisolated(unsafe) static var defaultValue: [String: CGRect] = [:]

    static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) {
        value.merge(nextValue()) { _, new in new }
    }
}

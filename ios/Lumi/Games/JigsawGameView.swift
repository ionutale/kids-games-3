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
    /// The board canvas's global frame. One preference, not one per slot: the
    /// pure geometry derives every slot frame from it, so scrolling cannot leave
    /// a stale per-cell preference behind.
    @State private var canvasFrame: CGRect = .zero
    @State private var draggingPieceID: String?
    @State private var dropTargetSlotID: String?
    /// The width the board may use. Measured once by the background reader so a
    /// dense board can grow taller than the viewport and scroll horizontally.
    @State private var boardViewportWidth: CGFloat = 0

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
        .onPreferenceChange(JigsawBoardFrameKey.self) { frame in
            canvasFrame = frame
        }
    }

    // MARK: - Board

    private var boardLayout: JigsawBoardLayout? {
        JigsawBoardLayout(
            columns: session.board.columns,
            rows: session.board.rows,
            availableWidth: boardViewportWidth,
            maximumWidth: isRegular ? 480 : boardViewportWidth,
            minimumCell: Metrics.tapTarget
        )
    }

    private var board: some View {
        Group {
            if let layout = boardLayout {
                ScrollView(.horizontal, showsIndicators: false) {
                    boardCanvas(layout)
                        .frame(width: layout.canvasSide, height: layout.canvasSide)
                        .background {
                            GeometryReader { proxy in
                                Color.clear.preference(
                                    key: JigsawBoardFrameKey.self,
                                    value: proxy.frame(in: .named(Self.coordinateSpace))
                                )
                            }
                        }
                        .frame(minWidth: boardViewportWidth)
                }
                .scrollBounceBehavior(.basedOnSize)
                .frame(height: layout.canvasSide)
                .accessibilityElement(children: .contain)
                .accessibilityIdentifier("jigsaw.board")
            } else {
                Color.clear.frame(height: 1)
            }
        }
        .frame(maxWidth: .infinity)
        .background {
            GeometryReader { proxy in
                Color.clear
                    .onAppear {
                        boardViewportWidth = proxy.size.width
                    }
                    .onChange(of: proxy.size.width) { _, width in
                        boardViewportWidth = width
                    }
            }
        }
    }

    private func boardCanvas(_ layout: JigsawBoardLayout) -> some View {
        let geometry = layout.geometry
        let boardFrame = geometry.boardFrame

        return ZStack {
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .fill(Theme.card.opacity(0.55))
                .frame(width: geometry.boardSide, height: geometry.boardSide)
                .position(x: boardFrame.midX, y: boardFrame.midY)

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
        guard let layout = boardLayout,
              canvasFrame != .zero
        else { return nil }

        for (index, slotID) in session.board.slotIDs.enumerated()
        where session.placedPieceID(forSlot: slotID) == nil {
            let position = model.coordinate(forSlot: slotID, at: index)
            let local = layout.geometry.frame(row: position.row, column: position.column)
            let global = local.offsetBy(dx: canvasFrame.minX, dy: canvasFrame.minY)
            if global.contains(point) {
                return slotID
            }
        }
        return nil
    }
}

private struct JigsawBoardFrameKey: PreferenceKey {
    nonisolated(unsafe) static var defaultValue: CGRect = .zero

    static func reduce(value: inout CGRect, nextValue: () -> CGRect) {
        let next = nextValue()
        if next != .zero {
            value = next
        }
    }
}

/// The square canvas the jigsaw engine draws its board in.
///
/// The canvas follows the available width, capped at 480 pt on regular-width
/// layouts. When the fitted board would shrink a cell below `minimumCell`, the
/// canvas grows to `minimumCell * max(columns, rows)` so every slot hit frame
/// keeps the full tap target; the view then scrolls horizontally. The board is
/// centred inside the canvas, so a board that still fits has the same 3% margin
/// as the static scene.
struct JigsawBoardLayout: Equatable {
    let canvasSide: CGFloat
    let geometry: JigsawBoardGeometry

    init?(
        columns: Int,
        rows: Int,
        availableWidth: CGFloat,
        maximumWidth: CGFloat,
        minimumCell: CGFloat
    ) {
        guard columns > 0, rows > 0, availableWidth > 0, maximumWidth > 0 else {
            return nil
        }

        let fittedWidth = min(availableWidth, maximumWidth)
        let tappableSide = max(minimumCell, 0) * CGFloat(max(columns, rows))
        let canvas = max(fittedWidth, tappableSide)

        guard let geometry = JigsawBoardGeometry(
            columns: columns,
            rows: rows,
            in: CGSize(width: canvas, height: canvas),
            minimumCell: minimumCell
        ) else { return nil }

        canvasSide = canvas
        self.geometry = geometry
    }

    /// True when the canvas is wider than the viewport and the board scrolls.
    func isScrollable(in viewportWidth: CGFloat) -> Bool {
        canvasSide > viewportWidth + 0.5
    }
}

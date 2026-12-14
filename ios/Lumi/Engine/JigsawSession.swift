import Foundation
import Observation

/// The pure round model for the jigsaw engine.
///
/// One session plays exactly one jigsaw round. It owns the tray selection and
/// the slot → piece placements; it never owns audio or SwiftUI. The board's
/// square geometry and exact fragment frames live in `JigsawBoardGeometry`,
/// which `JigsawGameView` reuses.
///
/// A piece snaps only into its own payload `slotID`. A wrong slot returns
/// `.wrong` and changes nothing; placing the last piece returns `.solved`.
@MainActor
@Observable
final class JigsawSession {
    /// What a tap or a drop did.
    enum Outcome: Equatable {
        /// A correct placement that did not finish the round.
        case placed
        /// A wrong slot; nothing was placed.
        case wrong
        /// The correct placement finished the round.
        case solved
        /// The event could not change anything (no selection, placed piece, ...).
        case ignored
    }

    let round: RoundContent
    let payload: JigsawPayload
    let pieces: [JigsawPiece]
    let board: JigsawBoard

    /// The tray piece the child selected to place next.
    private(set) var selectedPieceID: String?
    /// Slot id → the piece that fills it.
    private(set) var placements: [String: String] = [:]

    private let piecesByID: [String: JigsawPiece]
    private let slotIDs: Set<String>

    init(round: RoundContent) {
        guard case .jigsaw(let payload) = round.payload else {
            preconditionFailure(
                "JigsawSession requires a jigsaw round; \(round.id) is \(round.payload.kind)."
            )
        }

        self.round = round
        self.payload = payload
        self.pieces = payload.pieces
        self.board = payload.board
        self.piecesByID = Dictionary(
            payload.pieces.map { ($0.id, $0) },
            uniquingKeysWith: { first, _ in first }
        )
        self.slotIDs = Set(payload.board.slotIDs)
    }

    // MARK: - State

    /// True once every payload piece fills a slot.
    var isSolved: Bool {
        !pieces.isEmpty && pieces.allSatisfy { isPiecePlaced($0.id) }
    }

    /// The first unplaced piece, for the stage-two hint.
    var hintPieceID: String? {
        pieces.first { !isPiecePlaced($0.id) }?.id
    }

    /// The slot that first unplaced piece belongs in.
    var hintSlotID: String? {
        guard let hintPieceID, let piece = piecesByID[hintPieceID] else { return nil }
        return piece.slotID
    }

    func isPiecePlaced(_ pieceID: String) -> Bool {
        placements.values.contains(pieceID)
    }

    func placedPieceID(forSlot slotID: String) -> String? {
        placements[slotID]
    }

    // MARK: - Playing

    /// Selects or deselects an unplaced tray piece.
    func selectPiece(id: String) {
        guard !isSolved, piecesByID[id] != nil, !isPiecePlaced(id) else { return }
        selectedPieceID = selectedPieceID == id ? nil : id
    }

    /// Places the selected piece on a slot. A wrong slot returns `.wrong` and
    /// keeps the selection so the child can try another slot.
    func tapSlot(slotID: String) -> Outcome {
        guard !isSolved, slotIDs.contains(slotID), placements[slotID] == nil else {
            return .ignored
        }
        guard let selectedPieceID else { return .ignored }
        return place(pieceID: selectedPieceID, onSlot: slotID)
    }

    /// The drag path: drops a piece on a slot and returns the same outcomes as
    /// `tapSlot`.
    func drop(pieceID: String, onSlot slotID: String) -> Outcome {
        guard !isSolved,
              piecesByID[pieceID] != nil,
              slotIDs.contains(slotID),
              placements[slotID] == nil,
              !isPiecePlaced(pieceID)
        else { return .ignored }

        return place(pieceID: pieceID, onSlot: slotID)
    }

    func reset() {
        selectedPieceID = nil
        placements = [:]
    }

    // MARK: - Private

    private func place(pieceID: String, onSlot slotID: String) -> Outcome {
        guard piecesByID[pieceID]?.slotID == slotID else { return .wrong }

        placements[slotID] = pieceID
        if selectedPieceID == pieceID {
            selectedPieceID = nil
        }
        return isSolved ? .solved : .placed
    }
}

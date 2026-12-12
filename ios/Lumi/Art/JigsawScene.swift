import Foundation
import SwiftUI
import UIKit

/// The jigsaw board resolved from a `jigsaw` payload.
///
/// Pieces are keyed by their board `slotID`, matching the `<row>-<col>` slots
/// the content generator emits. Each piece's art is a proportional crop of the
/// scene (`jigsaw.<scene>.<rows>x<cols>.<row>-<col>`), so tiling the resolved
/// images reconstructs the whole picture. The future jigsaw engine owns the
/// tray, dragging, snapping and native tab outlines.
struct JigsawSceneModel: Equatable {
    struct Piece: Identifiable, Equatable {
        let id: String
        let slotID: String
        let artKey: String?
    }

    let rows: Int
    let columns: Int
    let slotIDs: [String]
    let pieces: [Piece]
    private let piecesBySlot: [String: Piece]

    init(payload: JigsawPayload) {
        rows = max(payload.board.rows, 1)
        columns = max(payload.board.columns, 1)
        slotIDs = payload.board.slotIDs
        let resolved = payload.pieces.map { piece in
            Piece(id: piece.id, slotID: piece.slotID, artKey: piece.art?.key)
        }
        pieces = resolved

        // A corrupt payload must fail validation, not trap in the initializer.
        var bySlot: [String: Piece] = [:]
        for piece in resolved {
            bySlot[piece.slotID] = piece
        }
        piecesBySlot = bySlot
    }

    func piece(forSlot slotID: String) -> Piece? {
        piecesBySlot[slotID]
    }

    /// The board position for a slot. Slots use `<row>-<col>`; if a payload
    /// ever uses another id shape, fall back to the row-major board order.
    func coordinate(forSlot slotID: String, at index: Int) -> (row: Int, column: Int) {
        let parts = slotID.split(separator: "-").compactMap { Int($0) }
        if parts.count == 2, parts[0] >= 0, parts[1] >= 0 {
            return (parts[0], parts[1])
        }
        guard columns > 0 else { return (0, 0) }
        return (index / columns, index % columns)
    }
}

/// A `jigsaw` scene: the solved board assembled from its payload fragments.
///
/// The static scene shows the finished picture so the layout can be reviewed
/// without the drag engine. Tabs, tray and snapping are interaction-only and
/// live in the future engine; the payload fragments already carry the image.
struct JigsawScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size

            if let jigsaw = model.jigsaw {
                let gap = min(size.width, size.height) * 0.012
                let cell = max(
                    min(
                        (size.width - gap * CGFloat(jigsaw.columns - 1)) / CGFloat(jigsaw.columns),
                        (size.height - gap * CGFloat(jigsaw.rows - 1)) / CGFloat(jigsaw.rows)
                    ) * 0.94,
                    0
                )
                let boardWidth = cell * CGFloat(jigsaw.columns) + gap * CGFloat(jigsaw.columns - 1)
                let boardHeight = cell * CGFloat(jigsaw.rows) + gap * CGFloat(jigsaw.rows - 1)
                let originX = (size.width - boardWidth) / 2
                let originY = (size.height - boardHeight) / 2

                ZStack {
                    ForEach(Array(jigsaw.slotIDs.enumerated()), id: \.element) { index, slotID in
                        let position = jigsaw.coordinate(forSlot: slotID, at: index)

                        JigsawPieceView(
                            piece: jigsaw.piece(forSlot: slotID),
                            side: cell
                        )
                        .position(
                            x: originX + CGFloat(position.column) * (cell + gap) + cell / 2,
                            y: originY + CGFloat(position.row) * (cell + gap) + cell / 2
                        )
                    }
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Jigsaw puzzle")
    }
}

private struct JigsawPieceView: View {
    let piece: JigsawSceneModel.Piece?
    let side: CGFloat

    var body: some View {
        ZStack {
            if let key = piece?.artKey, let image = ArtCatalog.image(for: key) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFill()
                    .frame(width: side, height: side)
                    .clipped()
            } else {
                RoundedRectangle(cornerRadius: side * 0.08, style: .continuous)
                    .fill(Theme.card)
                    .overlay {
                        RoundedRectangle(cornerRadius: side * 0.08, style: .continuous)
                            .stroke(Theme.line, lineWidth: max(1.5, side * 0.04))
                    }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: side * 0.08, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: side * 0.08, style: .continuous)
                .stroke(Theme.card, lineWidth: max(1, side * 0.025))
        }
        .frame(width: side, height: side)
    }
}

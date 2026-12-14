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

/// The square geometry of a jigsaw board.
///
/// The exporter renders every scene into a **480 × 480** square and crops one
/// proportional fragment per cell (`cellWidth = 480 / columns`,
/// `cellHeight = 480 / rows`). A 2×3 board therefore has portrait 160 × 240
/// pieces, not square ones. The board itself stays square inside the available
/// canvas; deriving both cell dimensions from `boardSide` preserves each
/// fragment's aspect exactly, so the resolved images assemble without crop or
/// stretch.
///
/// This is deliberately a pure value type: `JigsawScene` renders through it, and
/// the non-square regression test asserts the aspect without a snapshot.
struct JigsawBoardGeometry: Equatable {
    /// The square board's side in points.
    let boardSide: CGFloat
    let cellWidth: CGFloat
    let cellHeight: CGFloat
    /// The board's top-left corner in the scene canvas.
    let origin: CGPoint

    /// - Parameters:
    ///   - columns: The board's column count.
    ///   - rows: The board's row count.
    ///   - size: The canvas the board is centred in.
    ///   - minimumCell: The smallest allowed cell side. The static scene passes
    ///     zero; the engine passes the 64 pt tap target so dense boards keep
    ///     tappable cells instead of shrinking the hit frames.
    init?(columns: Int, rows: Int, in size: CGSize, minimumCell: CGFloat = 0) {
        guard columns > 0, rows > 0, size.width > 0, size.height > 0 else {
            return nil
        }

        let fittedSide = min(size.width, size.height) * 0.94
        let tappableSide = max(minimumCell, 0) * CGFloat(max(columns, rows))
        boardSide = max(fittedSide, tappableSide)
        cellWidth = boardSide / CGFloat(columns)
        cellHeight = boardSide / CGFloat(rows)
        origin = CGPoint(
            x: (size.width - boardSide) / 2,
            y: (size.height - boardSide) / 2
        )
    }

    var boardFrame: CGRect {
        CGRect(
            origin: origin,
            size: CGSize(width: boardSide, height: boardSide)
        )
    }

    /// The exact-aspect frame for one board slot.
    func frame(row: Int, column: Int) -> CGRect {
        CGRect(
            x: origin.x + CGFloat(column) * cellWidth,
            y: origin.y + CGFloat(row) * cellHeight,
            width: cellWidth,
            height: cellHeight
        )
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

            if let jigsaw = model.jigsaw,
               let geometry = JigsawBoardGeometry(
                   columns: jigsaw.columns,
                   rows: jigsaw.rows,
                   in: size
               ) {
                ZStack {
                    ForEach(Array(jigsaw.slotIDs.enumerated()), id: \.element) { index, slotID in
                        let position = jigsaw.coordinate(forSlot: slotID, at: index)
                        let frame = geometry.frame(row: position.row, column: position.column)

                        JigsawPieceView(
                            piece: jigsaw.piece(forSlot: slotID),
                            width: frame.width,
                            height: frame.height
                        )
                        .position(x: frame.midX, y: frame.midY)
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
    let width: CGFloat
    let height: CGFloat

    var body: some View {
        // The frame matches the exported fragment aspect exactly
        // (`boardSide / columns × boardSide / rows`), so fill cannot crop.
        Group {
            if let key = piece?.artKey, let image = ArtCatalog.image(for: key) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFill()
                    .frame(width: width, height: height)
                    .clipped()
            } else {
                Rectangle()
                    .fill(Theme.card)
                    .overlay {
                        Rectangle()
                            .stroke(Theme.line, lineWidth: max(1.5, min(width, height) * 0.04))
                    }
                    .frame(width: width, height: height)
            }
        }
    }
}

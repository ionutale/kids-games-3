import Foundation
import SwiftUI
import UIKit

/// An `itemRow` scene: a horizontal row of pictures and labels.
///
/// Zero items is valid: `sentence-order`, `odd-one`, `sort-color` and
/// `sort-kind` show their cards as choice options only, so the scene stays
/// empty rather than inventing content. Picture rows (`same-pair`,
/// `shadow-match`, `complete-set`) use their x/y hints; word rows
/// (`days-week`, `months`) become wrapped chips so seven to twelve long labels
/// stay readable.
struct ItemRowScene: View {
    let model: SceneModel

    var body: some View {
        if model.nodes.isEmpty {
            EmptyView()
        } else if model.textNodes.isEmpty {
            PositionedArtScene(nodes: model.nodes)
        } else {
            ItemRowChips(nodes: model.nodes)
        }
    }
}

/// Label chips, one row for up to five items and a wrapped grid beyond that.
private struct ItemRowChips: View {
    let nodes: [SceneModel.Node]

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let count = nodes.count
            let singleRow = count <= 5
            let rows = singleRow ? 1 : Int(ceil(Double(count) / 5))
            let columns = singleRow ? count : Int(ceil(Double(count) / Double(rows)))
            let gap = min(size.width, size.height) * 0.025
            let cellWidth = min(
                (size.width - gap * CGFloat(columns - 1)) / CGFloat(columns),
                140
            )
            let cellHeight = min(
                (size.height - gap * CGFloat(rows - 1)) / CGFloat(rows),
                max(cellWidth * 0.9, 72),
                120
            )
            let boardHeight = cellHeight * CGFloat(rows) + gap * CGFloat(rows - 1)
            let originY = (size.height - boardHeight) / 2

            // One size for the whole row, fitted to the longest real label, so
            // every day/month chip reads at the same size. The "?" blank is
            // drawn larger, like the web's missing-chip.
            let longestLabel = CGFloat(
                max(
                    nodes.compactMap(\.text).filter { $0 != "?" }.map(\.count).max() ?? 1,
                    1
                )
            )
            let fontSize = min(cellHeight * 0.42, cellWidth / longestLabel * 1.6)

            ZStack {
                ForEach(Array(nodes.enumerated()), id: \.element.id) { index, node in
                    let point = singleRow
                        ? SceneGeometry.position(node, in: size)
                        : wrappedPoint(
                            index: index,
                            count: nodes.count,
                            columns: columns,
                            cellWidth: cellWidth,
                            cellHeight: cellHeight,
                            gap: gap,
                            originY: originY,
                            in: size
                        )
                    let label = node.text ?? ""

                    ItemChip(
                        label: label,
                        artKey: node.artKey,
                        width: cellWidth,
                        height: cellHeight,
                        fontSize: fontSize,
                        isBlank: label == "?"
                    )
                    .position(point)
                    .accessibilityLabel(
                        node.accessibilityLabel
                            ?? node.artKey.map(SceneModel.humanizedArtName)
                            ?? label
                    )
                }
            }
        }
    }

    /// Center each wrapped row on its own width, so a 7-item row (4 + 3)
    /// leaves equal margins instead of a ragged left-aligned last row.
    private func wrappedPoint(
        index: Int,
        count: Int,
        columns: Int,
        cellWidth: CGFloat,
        cellHeight: CGFloat,
        gap: CGFloat,
        originY: CGFloat,
        in size: CGSize
    ) -> CGPoint {
        let row = index / columns
        let firstInRow = row * columns
        let itemsInRow = min(columns, count - firstInRow)
        let rowWidth = cellWidth * CGFloat(itemsInRow) + gap * CGFloat(itemsInRow - 1)
        let startX = (size.width - rowWidth) / 2
        let column = index - firstInRow

        return CGPoint(
            x: startX + CGFloat(column) * (cellWidth + gap) + cellWidth / 2,
            y: originY + CGFloat(row) * (cellHeight + gap) + cellHeight / 2
        )
    }
}

private struct ItemChip: View {
    let label: String
    let artKey: String?
    let width: CGFloat
    let height: CGFloat
    let fontSize: CGFloat
    let isBlank: Bool

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: min(width, height) * 0.18, style: .continuous)
                .fill(isBlank ? Theme.cream : Theme.card)
            RoundedRectangle(cornerRadius: min(width, height) * 0.18, style: .continuous)
                .stroke(
                    isBlank ? Theme.honey.opacity(0.65) : Theme.line,
                    style: StrokeStyle(
                        lineWidth: max(2, min(width, height) * 0.04),
                        dash: isBlank ? [5, 4] : []
                    )
                )

            if let artKey, let image = ArtCatalog.image(for: artKey) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .padding(min(width, height) * 0.12)
            } else if !label.isEmpty {
                Text(label)
                    .font(Theme.font(isBlank ? fontSize * 1.55 : fontSize, weight: .bold))
                    .foregroundStyle(isBlank ? Theme.inkSoft : Theme.ink)
                    .minimumScaleFactor(0.5)
                    .lineLimit(1)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, width * 0.05)
            }
        }
        .frame(width: width, height: height)
    }
}

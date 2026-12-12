import Foundation
import SwiftUI

/// The memory board resolved from a `memory` payload.
///
/// The scene itself has no items: the cards (and their art) live in the round
/// payload. The future memory engine drives flips by passing the flipped card
/// ids to `SceneView`; this model exposes the board either way.
struct MemorySceneModel: Equatable {
    struct Card: Identifiable, Equatable {
        let id: String
        /// The stable pair key (`fruit:apple`, `shape:red:circle`).
        let pairID: String
        /// The picture's word. It is never printed on a face-down card.
        let label: String?
        let artKey: String?
    }

    let columns: Int
    let cards: [Card]

    init(payload: MemoryPayload) {
        columns = max(payload.columns, 1)
        cards = payload.cards.map { card in
            Card(
                id: card.id,
                pairID: card.pairID,
                label: card.label,
                artKey: card.art?.key
            )
        }
    }

    var rows: Int {
        let columns = CGFloat(max(columns, 1))
        return Int(ceil(CGFloat(cards.count) / columns))
    }
}

/// A `memoryGrid` scene: a face-down card grid built from the payload.
///
/// Face-down cards show only the Lumi sun mark and announce a neutral label, so
/// the board never spoils a pair. Flipped cards show their art (or word) and
/// announce the card label; the engine owns the flipping and matching.
struct MemoryScene: View {
    let model: SceneModel
    var flippedCardIDs: Set<String> = []

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let columns = max(model.memory?.columns ?? 1, 1)
            let count = model.memory?.cards.count ?? 0
            let rows = max(Int(ceil(Double(count) / Double(columns))), 1)
            let gap = min(size.width, size.height) * 0.03
            let cell = max(
                min(
                    (size.width - gap * CGFloat(columns - 1)) / CGFloat(columns),
                    (size.height - gap * CGFloat(rows - 1)) / CGFloat(rows)
                ) * 0.94,
                0
            )
            let boardWidth = cell * CGFloat(columns) + gap * CGFloat(columns - 1)
            let boardHeight = cell * CGFloat(rows) + gap * CGFloat(rows - 1)
            let originX = (size.width - boardWidth) / 2
            let originY = (size.height - boardHeight) / 2

            ZStack {
                if let cards = model.memory?.cards {
                    ForEach(Array(cards.enumerated()), id: \.element.id) { index, card in
                        let column = index % columns
                        let row = index / columns
                        MemoryCardView(
                            card: card,
                            side: cell,
                            isFlipped: flippedCardIDs.contains(card.id)
                        )
                        .position(
                            x: originX + CGFloat(column) * (cell + gap) + cell / 2,
                            y: originY + CGFloat(row) * (cell + gap) + cell / 2
                        )
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Memory cards")
    }
}

private struct MemoryCardView: View {
    let card: MemorySceneModel.Card
    let side: CGFloat
    let isFlipped: Bool

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: side * 0.16, style: .continuous)
                .fill(isFlipped ? Theme.card : Theme.cream)
            RoundedRectangle(cornerRadius: side * 0.16, style: .continuous)
                .stroke(isFlipped ? Theme.line : Theme.honey.opacity(0.55), lineWidth: max(2, side * 0.035))

            if isFlipped {
                if let key = card.artKey, let image = ArtCatalog.image(for: key) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFit()
                        .padding(side * 0.11)
                } else if let label = card.label {
                    Text(label)
                        .font(Theme.font(side * 0.24, weight: .bold))
                        .foregroundStyle(Theme.ink)
                        .minimumScaleFactor(0.5)
                        .lineLimit(2)
                        .padding(side * 0.08)
                }
            } else {
                Image(systemName: "sun.max.fill")
                    .font(.system(size: side * 0.34, weight: .bold))
                    .foregroundStyle(Theme.honey)
            }
        }
        .frame(width: side, height: side)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityLabel)
    }

    private var accessibilityLabel: String {
        guard isFlipped else {
            // Never announce the card's word while it is face down.
            return "Hidden card"
        }
        if let label = card.label, !label.isEmpty { return label }
        if let key = card.artKey { return SceneModel.humanizedArtName(key) }
        return "Card"
    }
}

import SwiftUI
import UIKit

/// The number and money layouts: `numberRow`, `numberCard`, `placeValue` and
/// `coin`.
struct NumberScene: View {
    let model: SceneModel

    var body: some View {
        switch model.layout {
        case .coin:
            CoinScene(model: model)
        default:
            NumberLabelScene(model: model)
        }
    }
}

/// Renders the digits, question marks and place-value labels at their hinted
/// positions with the rounded display type.
private struct NumberLabelScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size

            ZStack {
                ForEach(model.nodes.indices, id: \.self) { index in
                    let node = model.nodes[index]
                    if let label = node.text {
                        let metrics = metrics(in: size)
                        Text(label)
                            .font(Theme.font(metrics.fontSize, weight: .bold))
                            .foregroundStyle(label == "?" ? Theme.inkSoft : Theme.ink)
                            .minimumScaleFactor(0.25)
                            .lineLimit(1)
                            .frame(width: metrics.width)
                            .position(SceneGeometry.position(node, in: size))
                            .accessibilityLabel(label)
                    }
                }
            }
        }
    }

    private func metrics(in size: CGSize) -> (fontSize: CGFloat, width: CGFloat) {
        let count = CGFloat(max(model.nodes.count, 1))
        let slot = size.width / count

        switch model.layout {
        case .numberRow:
            return (min(size.height * 0.38, slot * 1.1), slot * 0.92)
        case .numberCard:
            // compare-numbers shows two big digits, while double-number and
            // make-ten add an operator/answer, so size from the item count and
            // let the fixed slot shrink longer labels.
            return (min(size.height * 0.46, slot * 1.1), slot * 0.92)
        case .placeValue:
            // Up to fourteen tens/ones sit on a tight two-row grid.
            let placeSlot = size.width * 0.065
            return (min(size.width * 0.085, size.height * 0.13), placeSlot)
        default:
            return (min(size.width * 0.1, size.height * 0.2), size.width * 0.1)
        }
    }
}

/// `money-coins` alternates between a coin picture and a bare value. The value
/// fallback is a native coin so both variants look like money.
private struct CoinScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let minSide = min(size.width, size.height)

            ZStack {
                ForEach(model.nodes.indices, id: \.self) { index in
                    let node = model.nodes[index]
                    let diameter = minSide * 0.34 * node.scale

                    if let key = node.artKey, let image = ArtCatalog.image(for: key) {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(width: diameter, height: diameter)
                            .position(SceneGeometry.position(node, in: size))
                            .modifier(GentleFloat(index: index))
                            .accessibilityLabel(
                                node.accessibilityLabel ?? SceneModel.humanizedArtName(key)
                            )
                    } else if let label = node.text {
                        coin(value: label, diameter: diameter)
                            .position(SceneGeometry.position(node, in: size))
                            .accessibilityLabel(label)
                    }
                }
            }
        }
    }

    private func coin(value: String, diameter: CGFloat) -> some View {
        ZStack {
            Circle().fill(Theme.sun)
            Circle().stroke(Theme.honey, lineWidth: max(2, diameter * 0.06))
            Text(value)
                .font(Theme.font(diameter * 0.42, weight: .bold))
                .foregroundStyle(Theme.ink)
                .minimumScaleFactor(0.6)
                .lineLimit(1)
        }
        .frame(width: diameter, height: diameter)
    }
}

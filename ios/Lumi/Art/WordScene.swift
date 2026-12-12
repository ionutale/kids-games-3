import SwiftUI
import UIKit

/// The word and letter layouts: `word`, `wordParts`, `letterCard`, `wordPair`,
/// `wordOrPicture` and `letterRow`.
///
/// Labels come from the content pack. `word` is not always one word: spell-word
/// uses it for a picture plus letter slots, so sizes and slots follow each
/// node's id.
struct WordScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size

            ZStack {
                ForEach(model.nodes.indices, id: \.self) { index in
                    nodeView(model.nodes[index], index: index, in: size)
                }
            }
        }
    }

    @ViewBuilder
    private func nodeView(_ node: SceneModel.Node, index: Int, in size: CGSize) -> some View {
        if let key = node.artKey, let image = ArtCatalog.image(for: key) {
            let side = min(size.width, size.height) * 0.32 * node.scale
            Image(uiImage: image)
                .resizable()
                .scaledToFit()
                .frame(width: side, height: side)
                .position(SceneGeometry.position(node, in: size))
                .modifier(GentleFloat(index: index))
                .accessibilityLabel(node.accessibilityLabel ?? SceneModel.humanizedArtName(key))
        } else if let label = node.text {
            labelView(label, node: node, in: size)
        }
    }

    @ViewBuilder
    private func labelView(_ label: String, node: SceneModel.Node, in size: CGSize) -> some View {
        let metrics = metrics(for: node, label: label, in: size)
        let point = SceneGeometry.position(node, in: size)

        if model.layout == .letterCard {
            letterCard(label, fontSize: metrics.fontSize, at: point, in: size)
        } else if node.id == "picture" {
            Text(label)
                .font(.system(size: metrics.fontSize))
                .frame(width: metrics.width)
                .position(point)
                .accessibilityLabel(label)
        } else if node.id.hasPrefix("chunk") {
            Text(label)
                .font(Theme.font(metrics.fontSize, weight: .bold))
                .foregroundStyle(Theme.ink)
                .minimumScaleFactor(0.25)
                .lineLimit(1)
                .frame(width: metrics.width)
                .padding(.horizontal, metrics.fontSize * 0.3)
                .padding(.vertical, metrics.fontSize * 0.12)
                .background(Capsule().fill(Theme.card))
                .overlay(Capsule().stroke(Theme.line, lineWidth: max(1.5, metrics.fontSize * 0.05)))
                .position(point)
                .accessibilityLabel(label)
        } else {
            Text(label)
                .font(Theme.font(metrics.fontSize, weight: .bold))
                .foregroundStyle(label == "?" ? Theme.inkSoft : Theme.ink)
                .minimumScaleFactor(0.25)
                .lineLimit(1)
                .frame(width: metrics.width)
                .position(point)
                .accessibilityLabel(label)
        }
    }

    private func letterCard(
        _ label: String,
        fontSize: CGFloat,
        at point: CGPoint,
        in size: CGSize
    ) -> some View {
        let side = min(size.width, size.height) * 0.58

        return ZStack {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .fill(Theme.card)
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .stroke(Theme.line, lineWidth: 3)
            Text(label)
                .font(Theme.font(fontSize, weight: .bold))
                .foregroundStyle(Theme.ink)
                .minimumScaleFactor(0.5)
        }
        .frame(width: side, height: side)
        .position(point)
        .accessibilityLabel(label)
    }

    /// The size and slot width for a label. A fixed slot plus
    /// `minimumScaleFactor` keeps long localized words inside their card while
    /// the shortest labels (letters, digits, `?`) stay large.
    private func metrics(
        for node: SceneModel.Node,
        label: String,
        in size: CGSize
    ) -> (fontSize: CGFloat, width: CGFloat) {
        let count = CGFloat(max(model.nodes.count, 1))
        let characters = CGFloat(max(label.count, 1))
        let minSide = min(size.width, size.height)

        switch model.layout {
        case .letterCard:
            return (minSide * 0.5 * node.scale, minSide * 0.46)
        case .letterRow:
            let slot = size.width / count
            return (min(size.height * 0.42, slot * 1.1) * node.scale, slot * 0.85)
        case .word:
            if node.id == "picture" {
                return (minSide * 0.30 * node.scale, minSide * 0.42)
            }
            if node.id.hasPrefix("slot") {
                let slot = size.width / count
                return (min(size.height * 0.32, slot * 1.1) * node.scale, slot * 0.85)
            }
            return (
                min(size.height * 0.4, size.width * 0.8 / characters * 1.6) * node.scale,
                size.width * 0.86
            )
        case .wordPair:
            return (
                min(size.height * 0.42, size.width * 0.34 / characters * 1.6) * node.scale,
                size.width * 0.36
            )
        case .wordOrPicture:
            return (
                min(size.height * 0.4, size.width * 0.6 / characters * 1.6) * node.scale,
                size.width * 0.72
            )
        case .wordParts:
            if node.id == "picture" {
                return (minSide * 0.30 * node.scale, minSide * 0.42)
            }
            if node.id.hasPrefix("chunk") {
                return (
                    min(size.height * 0.2, size.width * 0.28 / characters * 1.6) * node.scale,
                    size.width * 0.30
                )
            }
            return (
                min(size.height * 0.22, size.width * 0.45 / characters * 1.6) * node.scale,
                size.width * 0.5
            )
        default:
            return (min(size.width * 0.1, size.height * 0.2) * node.scale, size.width * 0.1)
        }
    }
}

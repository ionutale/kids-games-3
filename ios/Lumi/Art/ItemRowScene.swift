import SwiftUI
import UIKit

/// An `itemRow` scene: a horizontally hinted row of pictures and labels.
///
/// Zero items is valid: `sentence-order` shows its cards as choice options
/// only, so the scene stays empty rather than inventing content.
struct ItemRowScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let count = CGFloat(max(model.nodes.count, 1))
            let slot = size.width / count
            let artSide = min(slot * 0.82, size.height * 0.42)
            let maxCharacters = CGFloat(
                model.textNodes.compactMap(\.text).map(\.count).max() ?? 1
            )
            let fontSize = min(size.height * 0.34, slot * 0.9, slot / max(maxCharacters, 1) * 1.7)

            ZStack {
                ForEach(model.nodes.indices, id: \.self) { index in
                    let node = model.nodes[index]
                    let point = SceneGeometry.position(node, in: size)

                    if let key = node.artKey, let image = ArtCatalog.image(for: key) {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(
                                width: artSide * node.scale,
                                height: artSide * node.scale
                            )
                            .position(point)
                            .modifier(GentleFloat(index: index))
                            .accessibilityLabel(
                                node.accessibilityLabel ?? SceneModel.humanizedArtName(key)
                            )
                    } else if let label = node.text {
                        Text(label)
                            .font(Theme.font(fontSize * node.scale, weight: .bold))
                            .foregroundStyle(label == "?" ? Theme.inkSoft : Theme.ink)
                            .minimumScaleFactor(0.25)
                            .lineLimit(1)
                            .frame(width: slot * 0.88)
                            .position(point)
                            .accessibilityLabel(label)
                    }
                }
            }
        }
    }
}

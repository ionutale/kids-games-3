import SwiftUI
import UIKit

/// An `itemColumn` scene: a vertical stack of pictures (above-below).
///
/// The content supplies y hints; a column uses the full canvas height instead
/// of the horizontal slot sizing the row uses.
struct ItemColumnScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let count = CGFloat(max(model.nodes.count, 1))
            let slot = size.height / count
            let artSide = min(size.width * 0.56, slot * 0.82)
            let fontSize = min(slot * 0.64, size.width * 0.34)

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
                            .minimumScaleFactor(0.3)
                            .lineLimit(2)
                            .frame(width: size.width * 0.86)
                            .position(point)
                            .accessibilityLabel(label)
                    }
                }
            }
        }
    }
}

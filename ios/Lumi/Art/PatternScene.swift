import SwiftUI
import UIKit

/// A `pattern` scene: the shown pieces of a repeating pattern plus the blank
/// "?" the child completes. Both `pattern` and `shape-pattern` use this row.
struct PatternScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let count = CGFloat(max(model.nodes.count, 1))
            let slot = size.width / count
            let artSide = min(slot * 0.84, size.height * 0.58)
            let blankSize = min(slot * 1.05, size.height * 0.46)

            ZStack {
                ForEach(model.nodes.indices, id: \.self) { index in
                    let node = model.nodes[index]
                    let point = SceneGeometry.position(node, in: size)

                    if let key = node.artKey, let image = ArtCatalog.image(for: key) {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(width: artSide * node.scale, height: artSide * node.scale)
                            .position(point)
                            .modifier(GentleFloat(index: index))
                            .accessibilityLabel(
                                node.accessibilityLabel ?? SceneModel.humanizedArtName(key)
                            )
                    } else if let label = node.text {
                        Text(label)
                            .font(Theme.font(blankSize * node.scale, weight: .bold))
                            .foregroundStyle(Theme.inkSoft)
                            .minimumScaleFactor(0.5)
                            .lineLimit(1)
                            .frame(width: slot * 0.9)
                            .position(point)
                            .accessibilityLabel(label == "?" ? "Missing piece" : label)
                    }
                }
            }
        }
    }
}

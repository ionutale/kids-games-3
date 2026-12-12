import SwiftUI
import UIKit

/// A `path` scene: one `PathArt` fork the child follows.
///
/// The fork picture already carries the whole puzzle (start, blocked exit and
/// goal), so the scene only positions and scales the PDF. The direction answers
/// stay on the choice options.
struct PathScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let side = min(size.width, size.height) * 0.60

            ZStack {
                ForEach(model.nodes.indices, id: \.self) { index in
                    let node = model.nodes[index]
                    let point = SceneGeometry.position(node, in: size)

                    if let key = node.artKey, let image = ArtCatalog.image(for: key) {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(width: side * node.scale, height: side * node.scale)
                            .position(point)
                            .modifier(GentleFloat(index: index))
                            .accessibilityLabel(
                                node.accessibilityLabel ?? SceneModel.humanizedArtName(key)
                            )
                    } else if let label = node.text {
                        Text(label)
                            .font(Theme.font(min(size.width, size.height) * 0.18, weight: .bold))
                            .foregroundStyle(Theme.ink)
                            .minimumScaleFactor(0.3)
                            .position(point)
                            .accessibilityLabel(label)
                    }
                }
            }
        }
    }
}

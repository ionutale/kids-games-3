import SwiftUI
import UIKit

/// A `fruitGroup` scene: one picture per fruit item, positioned by the round's
/// normalised x/y/scale hints. Counting rows stay readable; a deliberate pile
/// overlaps like the web.
struct FruitScene: View {
    let model: SceneModel

    var body: some View {
        PositionedArtScene(nodes: model.nodes)
    }
}

/// The shared positioned-art renderer used by `fruitGroup` and `shapeGroup`.
///
/// Art is decorative here: each picture carries the item's word (or a name
/// derived from the art key) as its VoiceOver label, never as printed text.
struct PositionedArtScene: View {
    let nodes: [SceneModel.Node]

    var body: some View {
        GeometryReader { proxy in
            let placements = SceneGeometry.artPlacements(nodes: nodes, in: proxy.size)

            ZStack {
                ForEach(placements.indices, id: \.self) { index in
                    let placement = placements[index]
                    if let key = placement.node.artKey, let image = ArtCatalog.image(for: key) {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(width: placement.size, height: placement.size)
                            .position(placement.point)
                            .modifier(GentleFloat(index: index))
                            .accessibilityLabel(
                                placement.node.accessibilityLabel
                                    ?? SceneModel.humanizedArtName(key)
                            )
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
    }
}

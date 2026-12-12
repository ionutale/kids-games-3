import SwiftUI

/// A `shapeGroup` scene. `sides` draws one shape here; `color-shapes` uses an
/// empty scene and shows its figures on the choice options instead, so zero
/// items is a valid scene.
struct ShapeScene: View {
    let model: SceneModel

    var body: some View {
        PositionedArtScene(nodes: model.nodes)
    }
}

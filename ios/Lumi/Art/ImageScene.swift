import SwiftUI
import UIKit

/// An `image` scene: one whole-scene PDF asset resolved through `ArtCatalog`,
/// fitted without cropping. The item's word stays an accessibility label only,
/// matching the web pages (the first-sound picture does not print its word).
struct ImageScene: View {
    let model: SceneModel

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size

            if let key = model.imageKey, let image = ArtCatalog.image(for: key) {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: size.width * 0.86, maxHeight: size.height * 0.86)
                    .frame(width: size.width, height: size.height)
                    .modifier(GentleFloat())
                    .accessibilityLabel(model.imageLabel ?? SceneModel.humanizedArtName(key))
            }
        }
    }
}

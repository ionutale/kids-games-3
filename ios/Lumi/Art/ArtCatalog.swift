import UIKit

/// Resolves generated content art keys to the PDF imagesets exported from the
/// web components.
///
/// Asset names are derived, not hand-listed: `fruit.apple` becomes
/// `art_fruit_apple`. This mirrors `assetNameForKey` in
/// `src/lib/ios-art/registry.js` and the `art-manifest.json` the exporter
/// writes. The mapping is stable across locales because content art keys are
/// locale-independent.
enum ArtCatalog {
    /// The asset-catalog name for a content art key.
    static func assetName(for key: String) -> String {
        let body = key.map { character -> Character in
            if character.isASCII && (character.isLetter || character.isNumber) {
                return character
            }
            return "_"
        }
        return "art_\(String(body))"
    }

    /// The vector image for a content art key, or `nil` when no imageset was
    /// exported. Callers should treat `nil` as a content/exporter bug, not as a
    /// reason to hide the scene silently.
    static func image(for key: String) -> UIImage? {
        guard !key.isEmpty else { return nil }
        return UIImage(named: assetName(for: key))
    }
}

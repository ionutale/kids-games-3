import Foundation

/// A reference to a bundled vector art asset, keyed by the web's art component name.
struct ArtRef: Codable, Hashable {
    let key: String
}

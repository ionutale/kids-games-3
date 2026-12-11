import Foundation

/// The native layouts a round scene can be composed into.
///
/// Raw values are part of the generated-content contract: the web generator emits
/// these exact strings in `scene.layout`.
enum SceneLayout: String, Codable, CaseIterable {
    case fruitGroup
    case numberRow
    case numberCard
    case shapeGroup
    case pattern
    case memoryGrid
    case jigsaw
    case itemRow
    case itemColumn
    case path
    case clock
    case scale
    case placeValue
    case coin
    case word
    case wordParts
    case letterCard
    case wordPair
    case wordOrPicture
    case letterRow
    case image
}

/// One positioned piece of art (or text) in a scene.
///
/// `x`, `y` and `scale` are optional hints in the scene's normalised coordinate
/// space; layouts that arrange items themselves may omit them.
struct SceneItem: Codable, Identifiable, Equatable {
    let id: String
    let art: ArtRef?
    let label: String?
    let x: Double?
    let y: Double?
    let scale: Double?
}

/// The visual half of a round: a layout, optional whole-scene asset and the items
/// the native scene composes inside it.
struct SceneSpec: Codable, Equatable {
    let layout: SceneLayout
    let assetKey: String?
    let items: [SceneItem]
    let background: String?
}

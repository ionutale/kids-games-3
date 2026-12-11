import Foundation

/// Optional spoken and written hint shown when a child waits.
struct HintContent: Codable, Equatable {
    let text: String
    let voiceKey: String?
}

/// One playable round: the prompt, the scene the native player composes and the
/// payload that carries the answer.
struct RoundContent: Codable, Identifiable, Equatable {
    let id: String
    let prompt: String
    let voiceKey: String
    let hint: HintContent?
    let scene: SceneSpec
    let payload: RoundPayload
}

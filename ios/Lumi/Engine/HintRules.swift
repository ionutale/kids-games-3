/// The web's three-step hint ladder, shared by every native game engine.
///
/// Stage 0 is nothing, stage 1 is the round's written hint, and stage 2 also
/// reveals the answer. The thresholds match `src/lib/count-fruit.ts`:
/// `misses >= 4 || manualHints >= 2` wins, then
/// `misses >= 2 || manualHints >= 1 || idle`.
enum HintRules {
    static let maximumStage = 2

    static func stage(misses: Int, manualHints: Int, idle: Bool) -> Int {
        if misses >= 4 || manualHints >= 2 { return 2 }
        if misses >= 2 || manualHints >= 1 || idle { return 1 }
        return 0
    }
}

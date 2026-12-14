import Foundation
import Observation

/// The arithmetic parental gate behind every purchase surface.
///
/// A problem is two operands in `5...9`, so the answer is 10...18. Three unique
/// choices are shown and exactly one of them is correct. A wrong answer resets
/// the model and produces a fresh problem; a correct answer unlocks it.
///
/// `problem.id` is the generation counter, so a test (or a view) can prove that
/// a reset really replaced the problem instead of repainting the same one.
@MainActor
@Observable
final class GateModel {
    struct Problem: Identifiable, Equatable, Sendable {
        let id: Int
        let left: Int
        let right: Int
        let choices: [Int]

        var answer: Int { left + right }

        /// The expression the gate shows, for example `7 + 8`.
        var expression: String { "\(left) + \(right)" }
    }

    private(set) var problem: Problem
    private(set) var isUnlocked = false

    private var generation: Int

    init() {
        let generation = 1
        self.generation = generation
        problem = Self.makeProblem(id: generation)
    }

    /// Submits one choice.
    ///
    /// - Returns: `true` when the answer is correct (and the gate is unlocked).
    ///   A wrong value returns `false`, stays locked and generates a new
    ///   problem so a child cannot retry the same sum.
    @discardableResult
    func submit(_ answer: Int) -> Bool {
        if isUnlocked { return true }

        guard answer == problem.answer else {
            reset()
            return false
        }

        isUnlocked = true
        return true
    }

    /// Locks the gate and generates a new problem. This is also the session
    /// reset a flow calls when its paywall closes.
    func reset() {
        generation += 1
        isUnlocked = false
        problem = Self.makeProblem(id: generation)
    }

    private static func makeProblem(id: Int) -> Problem {
        let left = Int.random(in: 5...9)
        let right = Int.random(in: 5...9)
        let answer = left + right

        // Decoys are sampled asymmetrically and over a wider band than the
        // answer. The placement is evenly split between below/below,
        // above/above and one on each side, so the correct answer is equally
        // often the smallest, median or largest value. No value-picking
        // strategy (including "tap the middle") is better than a one-in-three
        // guess. Offsets are distinct, so all three choices stay unique.
        let offsets: [Int]
        switch Int.random(in: 0..<3) {
        case 0:
            offsets = Array(-8...(-1)).shuffled().prefix(2).map { $0 }
        case 1:
            offsets = Array(1...8).shuffled().prefix(2).map { $0 }
        default:
            offsets = [Int.random(in: -8...(-1)), Int.random(in: 1...8)]
        }
        let decoys = offsets.map { answer + $0 }
        let choices = ([answer] + decoys).shuffled()

        return Problem(id: id, left: left, right: right, choices: choices)
    }
}

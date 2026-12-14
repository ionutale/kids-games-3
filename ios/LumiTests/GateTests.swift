import Testing
@testable import Lumi

/// The arithmetic parental gate is the only route to the paywall. These tests
/// prove the generated problem is always solvable, that a wrong answer stays
/// locked and regenerates, and that a correct answer unlocks.
@MainActor
@Suite struct GateTests {
    @Test func everyGeneratedProblemHasTwoOperandsAndOneCorrectChoice() {
        let model = GateModel()

        for _ in 0..<1_000 {
            let problem = model.problem

            #expect((5...9).contains(problem.left), "left operand \(problem.left) is outside 5...9")
            #expect((5...9).contains(problem.right), "right operand \(problem.right) is outside 5...9")
            #expect(problem.answer == problem.left + problem.right)
            #expect(problem.choices.count == 3, "exactly three choices")
            #expect(Set(problem.choices).count == 3, "choices are unique: \(problem.choices)")
            #expect(
                problem.choices.filter { $0 == problem.answer }.count == 1,
                "exactly one choice is correct: \(problem.choices) for \(problem.expression)"
            )

            model.reset()
        }
    }

    @Test func resetKeepsTheProblemSolvableAndGeneratesANewId() {
        let model = GateModel()
        var seenIds: Set<Int> = [model.problem.id]

        for _ in 0..<100 {
            let previous = model.problem
            model.reset()
            let next = model.problem

            #expect(next.id != previous.id, "reset must expose a new generation")
            #expect(seenIds.insert(next.id).inserted, "problem ids stay unique")
            #expect(next.choices.contains(next.answer))
        }
    }

    @Test func decoyPlacementDefeatsValuePickingStrategies() {
        let model = GateModel()
        let trials = 1_000
        var answerWasSmallest = 0
        var answerWasMedian = 0
        var answerWasLargest = 0
        var sawNonAdjacentDecoys = false

        for _ in 0..<trials {
            let problem = model.problem
            let sorted = problem.choices.sorted()

            switch sorted.firstIndex(of: problem.answer) {
            case 0: answerWasSmallest += 1
            case 1: answerWasMedian += 1
            case 2: answerWasLargest += 1
            default: Issue.record("answer is missing from the choices")
            }

            let distances = problem.choices
                .filter { $0 != problem.answer }
                .map { abs($0 - problem.answer) }
            if distances.allSatisfy({ $0 > 1 }) {
                sawNonAdjacentDecoys = true
            }

            model.reset()
        }

        let share: (Int) -> Double = { Double($0) / Double(trials) }
        // The placement is balanced across min / median / max. A strategy that
        // always taps the middle (or smallest, or largest) value is no better
        // than the one-in-three guess a shuffled choice list already gives.
        #expect(share(answerWasSmallest) > 0.20 && share(answerWasSmallest) < 0.45)
        #expect(share(answerWasMedian) > 0.20 && share(answerWasMedian) < 0.45)
        #expect(share(answerWasLargest) > 0.20 && share(answerWasLargest) < 0.45)
        #expect(sawNonAdjacentDecoys, "decoys must not always sit next to the answer")
    }

    @Test func wrongAnswerStaysLockedAndGeneratesANewProblem() {
        let model = GateModel()

        for _ in 0..<100 {
            let previous = model.problem
            let wrong = previous.answer + 1

            #expect(model.submit(wrong) == false)
            #expect(!model.isUnlocked, "a wrong answer must not unlock the gate")
            #expect(model.problem.id != previous.id, "a wrong answer regenerates the problem")
            #expect(model.problem.choices.contains(model.problem.answer))
        }
    }

    @Test func correctAnswerUnlocksTheGate() {
        let model = GateModel()
        let problem = model.problem

        #expect(model.submit(problem.answer) == true)
        #expect(model.isUnlocked)
    }

    @Test func resetLocksAnUnlockedGateAndGeneratesANewProblem() {
        let model = GateModel()
        #expect(model.submit(model.problem.answer) == true)
        #expect(model.isUnlocked)

        let unlockedProblem = model.problem
        model.reset()

        #expect(!model.isUnlocked)
        #expect(model.problem.id != unlockedProblem.id)
        #expect(model.problem.choices.contains(model.problem.answer))
    }

    @Test func repeatedCorrectSubmissionsStayUnlocked() {
        let model = GateModel()
        #expect(model.submit(model.problem.answer) == true)

        let unlockedProblem = model.problem
        #expect(model.submit(unlockedProblem.answer) == true)
        #expect(model.isUnlocked)
        #expect(model.problem.id == unlockedProblem.id, "a correct answer does not regenerate the problem")
    }
}

import SwiftUI

/// The shared game shell for one level of one game.
///
/// The shell draws the chrome (back, title, level, pips, help, mute), the
/// prompt, the round scene and the payload's engine. It dispatches all six
/// shipped payload kinds; a genuinely unknown payload renders the friendly
/// `game.unavailable` card.
///
/// All rules live in `GameShellModel`/`GameSession` and the per-engine session
/// models. This view only schedules the 0.9 s feedback delay, the 20 s idle hint
/// and the audio lifecycle.
struct GameScreen: View {
    let model: AppModel

    private let game: GameContent
    private let level: LevelContent

    @State private var shell: GameShellModel
    @State private var voice: VoicePlayer
    @State private var isMuted: Bool
    /// Bumps on every interaction so the 20 s idle timer restarts, not only on
    /// a round change.
    @State private var interactionTick = 0
    /// Bumps on Replay so a one-round sequence level gets a fresh board even
    /// though the round id does not change.
    @State private var replayGeneration = 0

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dismiss) private var dismiss

    init(model: AppModel, game: GameContent, level: LevelContent) {
        self.model = model
        self.game = game
        self.level = level

        let voice = VoicePlayer(locale: model.locale)
        let audio = AudioEngine.shared

        _voice = State(initialValue: voice)
        _isMuted = State(initialValue: model.isMuted)
        _shell = State(initialValue: GameShellModel(
            game: game,
            level: level,
            progress: model.progress,
            onFeedback: { feedback in
                switch feedback {
                case .correct:
                    audio.playSfx(.correct)
                case .wrong:
                    audio.playSfx(.wrong)
                case .win:
                    audio.playSfx(.win)
                }
            },
            onVoice: { key in
                voice.play(key: Self.manifestVoiceKey(key))
            },
            onLevelComplete: { completedLevel in
                model.completeLevel(gameID: game.id, level: completedLevel)
            }
        ))
    }

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    var body: some View {
        ZStack {
            CreamBackground()

            ScrollView {
                VStack(alignment: .leading, spacing: isRegular ? 22 : 16) {
                    topBar
                    roundBody
                }
                .padding(.horizontal, isRegular ? 40 : 20)
                .padding(.top, 8)
                .padding(.bottom, 40)
                .frame(maxWidth: isRegular ? 920 : 720)
                .frame(maxWidth: .infinity)
            }
            .scrollBounceBehavior(.basedOnSize)

            if shell.feedback == .correct {
                ConfettiView(count: 20)
                    .ignoresSafeArea()
                    .zIndex(1)
            }

            if let feedback = shell.feedback, shell.phase != .levelComplete {
                VStack {
                    Spacer().frame(height: isRegular ? 150 : 130)
                    FeedbackOverlay(feedback: feedback, strings: strings)
                    Spacer()
                }
                .padding(.horizontal, 20)
                .transition(.opacity)
                .zIndex(2)
            }

            if shell.phase == .levelComplete {
                completionOverlay
                    .transition(.opacity)
                    .zIndex(3)
            }
        }
        .navigationBarBackButtonHidden(true)
        .toolbar(.hidden, for: .navigationBar)
        .task(id: IdleKey(round: shell.roundIndex, tick: interactionTick)) {
            do {
                try await Task.sleep(for: .seconds(20))
            } catch {
                return
            }
            shell.markIdle()
        }
        .task(id: shell.phase) {
            guard shell.phase == .correct else { return }
            do {
                try await Task.sleep(for: .seconds(0.9))
            } catch {
                return
            }
            shell.advance()
        }
        .onAppear(perform: startAudio)
        .onDisappear(perform: stopAudio)
    }

    // MARK: - Top bar

    @ViewBuilder
    private var topBar: some View {
        if isRegular {
            HStack(spacing: 12) {
                backButton
                titleBlock
                Spacer(minLength: 8)
                pips
                helpButton
                muteButton
            }
        } else {
            VStack(spacing: 6) {
                HStack(spacing: 8) {
                    backButton
                    titleBlock
                    Spacer(minLength: 4)
                    muteButton
                }

                HStack(spacing: 8) {
                    pips
                    Spacer(minLength: 0)
                    helpButton
                }
            }
        }
    }

    private var backButton: some View {
        toolbarButton(
            systemName: "chevron.backward",
            label: strings["back"],
            identifier: "game.back"
        ) {
            dismiss()
        }
    }

    private var titleBlock: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(game.title)
                .font(Theme.font(isRegular ? 24 : 19, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .accessibilityIdentifier("game.title")
                .accessibilityAddTraits(.isHeader)

            Text(strings.level(shell.level))
                .font(Theme.font(isRegular ? 16 : 14, weight: .semibold))
                .foregroundStyle(Theme.inkSoft)
                .lineLimit(1)
                .accessibilityIdentifier("game.levelNumber")
                .accessibilityValue("\(shell.level)")
        }
    }

    private var pips: some View {
        ProgressPips(pips: shell.pips, roundIndex: shell.roundIndex)
    }

    private var helpButton: some View {
        toolbarButton(
            systemName: "questionmark.circle.fill",
            label: strings["help"],
            identifier: "game.help"
        ) {
            registerInteraction()
            shell.requestHint()
        }
    }

    private var muteButton: some View {
        toolbarButton(
            systemName: isMuted ? "speaker.slash.fill" : "speaker.wave.2.fill",
            label: isMuted ? strings["unmute"] : strings["mute"],
            identifier: "game.mute"
        ) {
            toggleMute()
        }
    }

    private func toolbarButton(
        systemName: String,
        label: String,
        identifier: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Image(systemName: systemName)
                .font(.system(size: isRegular ? 24 : 21, weight: .bold))
                .foregroundStyle(Theme.ink)
                .frame(width: Metrics.tapTarget, height: Metrics.tapTarget)
                .background {
                    Circle().fill(Theme.card)
                }
                .overlay {
                    Circle().stroke(Theme.line, lineWidth: 2)
                }
                .contentShape(Circle())
        }
        .buttonStyle(CardPressStyle())
        .accessibilityIdentifier(identifier)
        .accessibilityLabel(label)
    }

    // MARK: - Round

    @ViewBuilder
    private var roundBody: some View {
        if let round = shell.currentRound {
            promptRow(round: round)
            helperPill

            // Fill boards and small-big piles are the interactive scene; only
            // a choice round or an image-backed sequence round still needs the
            // shared static renderer. The special engines draw their own board
            // from the payload.
            if shell.choicePayload != nil
                || (shell.sequencePayload != nil && round.scene.layout == .image) {
                sceneCard(round: round)
            }

            engine

            hints
        } else {
            unavailable
        }
    }

    private func sceneCard(round: RoundContent) -> some View {
        SceneView(spec: round.scene, payload: round.payload)
            .frame(maxWidth: .infinity)
            .frame(height: isRegular ? 300 : 210)
            .background {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .fill(Theme.card.opacity(0.55))
            }
            .clipShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .accessibilityIdentifier("game.scene")
    }

    private func promptRow(round: RoundContent) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Text(round.prompt)
                .font(Theme.font(isRegular ? 32 : 26, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("game.prompt")
                .accessibilityAddTraits(.isHeader)

            Spacer(minLength: 8)

            Button {
                registerInteraction()
                shell.replayPrompt()
            } label: {
                Image(systemName: "speaker.wave.2.fill")
                    .font(.system(size: 22, weight: .bold))
                    .foregroundStyle(Theme.ink)
                    .frame(width: Metrics.tapTarget, height: Metrics.tapTarget)
                    .background {
                        Circle().fill(Theme.honey.opacity(0.28))
                    }
                    .overlay {
                        Circle().stroke(Theme.honey, lineWidth: 2)
                    }
                    .contentShape(Circle())
            }
            .buttonStyle(CardPressStyle())
            .accessibilityIdentifier("game.speaker")
            .accessibilityLabel(strings["play"])
        }
    }

    /// The redesigned games' persistent helper line, shown under the prompt
    /// exactly like the web page's helper pill. Older games have no helper and
    /// render nothing here.
    @ViewBuilder
    private var helperPill: some View {
        if let helper = game.helper, !helper.isEmpty {
            Text(helper)
                .font(Theme.font(isRegular ? 17 : 15, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .frame(maxWidth: .infinity)
                .background {
                    RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .fill(Theme.honey.opacity(0.16))
                }
                .overlay {
                    RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .stroke(Theme.honey.opacity(0.45), lineWidth: 2)
                }
                .accessibilityIdentifier("game.helper")
        }
    }

    @ViewBuilder
    private var engine: some View {
        if let payload = shell.choicePayload, let round = shell.currentRound {
            ChoiceGameView(
                payload: payload,
                phase: shell.phase,
                hintStage: shell.hintStage,
                hintAnswer: shell.hintAnswer,
                shakeTrigger: shell.wrongAttempts,
                onSelect: { optionID in
                    registerInteraction()
                    shell.select(optionID: optionID)
                }
            )
            .id("\(round.id)-\(replayGeneration)")
        } else if let round = shell.currentRound, shell.sequencePayload != nil {
            SequenceGameView(
                round: round,
                phase: shell.phase,
                hintStage: shell.hintStage,
                shakeTrigger: shell.wrongAttempts,
                onInteraction: registerInteraction,
                onPlace: {
                    shell.acknowledgeSequencePlacement()
                    AudioEngine.shared.playSfx(.place)
                },
                onAnswer: { isCorrect in
                    shell.answerSequence(isCorrect: isCorrect)
                }
            )
            // Every round starts from an empty board. The replay generation
            // covers one-round levels, where the round id stays the same.
            .id("\(round.id)-\(replayGeneration)")
        } else if let round = shell.currentRound, shell.sortPayload != nil {
            SortGameView(
                round: round,
                phase: shell.phase,
                hintStage: shell.hintStage,
                shakeTrigger: shell.wrongAttempts,
                feedback: shell.feedback,
                onInteraction: registerInteraction,
                onPlace: placeFeedback,
                onAnswer: { isCorrect in
                    shell.answerSpecial(isCorrect: isCorrect)
                }
            )
            .id("\(round.id)-\(replayGeneration)")
        } else if let round = shell.currentRound, shell.memoryPayload != nil {
            MemoryGameView(
                round: round,
                phase: shell.phase,
                hintStage: shell.hintStage,
                shakeTrigger: shell.wrongAttempts,
                feedback: shell.feedback,
                onInteraction: registerInteraction,
                onPlace: placeFeedback,
                onAnswer: { isCorrect in
                    shell.answerSpecial(isCorrect: isCorrect)
                },
                onMismatch: {
                    registerInteraction()
                    shell.recordMismatch()
                },
                onTransientClear: {
                    shell.clearTransientFeedback()
                }
            )
            .id("\(round.id)-\(replayGeneration)")
        } else if let round = shell.currentRound, shell.jigsawPayload != nil {
            JigsawGameView(
                round: round,
                phase: shell.phase,
                hintStage: shell.hintStage,
                shakeTrigger: shell.wrongAttempts,
                feedback: shell.feedback,
                onInteraction: registerInteraction,
                onPlace: placeFeedback,
                onAnswer: { isCorrect in
                    shell.answerSpecial(isCorrect: isCorrect)
                }
            )
            .id("\(round.id)-\(replayGeneration)")
        } else if let round = shell.currentRound, shell.spellPayload != nil {
            SpellGameView(
                round: round,
                phase: shell.phase,
                hintStage: shell.hintStage,
                shakeTrigger: shell.wrongAttempts,
                feedback: shell.feedback,
                onInteraction: registerInteraction,
                onPlace: placeFeedback,
                onAnswer: { isCorrect in
                    shell.answerSpecial(isCorrect: isCorrect)
                }
            )
            .id("\(round.id)-\(replayGeneration)")
        } else {
            unavailable
        }
    }

    /// A correct partial placement hides the previous "try again" overlay and
    /// plays the soft placement sound. The round only answers on `.solved`.
    private func placeFeedback() {
        shell.acknowledgePlacement()
        AudioEngine.shared.playSfx(.place)
    }

    /// Restarts the idle timer for a fresh interaction.
    private func registerInteraction() {
        interactionTick &+= 1
    }

    private var unavailable: some View {
        VStack(spacing: 12) {
            Image(systemName: "sparkles")
                .font(.system(size: 34, weight: .bold))
                .foregroundStyle(Theme.honey)

            Text(strings["gameUnavailable"])
                .font(Theme.font(22, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity)
        .padding(24)
        .background {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .fill(Theme.card)
        }
        .overlay {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .stroke(Theme.line, lineWidth: 2)
        }
        .accessibilityIdentifier("game.unavailable")
    }

    @ViewBuilder
    private var hints: some View {
        if let hint = shell.hintText {
            Text(hint)
                .font(Theme.font(18, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(14)
                .background {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .fill(Theme.honey.opacity(0.18))
                }
                .overlay {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(Theme.honey.opacity(0.6), lineWidth: 2)
                }
                .accessibilityIdentifier("hint.banner")
        }

        if let answer = shell.hintAnswerLabel {
            HStack(spacing: 10) {
                Image(systemName: "lightbulb.fill")
                    .foregroundStyle(Theme.honey)

                Text(answer)
                    .font(Theme.font(24, weight: .heavy))
                    .foregroundStyle(Theme.ink)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("hint.answer")
            .accessibilityLabel(answer)
        }
    }

    // MARK: - Completion

    private var completionOverlay: some View {
        ZStack {
            Theme.ink.opacity(0.26)
                .ignoresSafeArea()

            ConfettiView()
                .ignoresSafeArea()

            VStack(spacing: 16) {
                completionArt

                Text(strings["levelComplete"])
                    .font(Theme.font(isRegular ? 40 : 32, weight: .heavy))
                    .foregroundStyle(Theme.ink)
                    .multilineTextAlignment(.center)
                    .accessibilityIdentifier("complete.title")

                Text(strings["cheer"])
                    .font(Theme.font(19, weight: .semibold))
                    .foregroundStyle(Theme.inkSoft)
                    .multilineTextAlignment(.center)

                completionStars

                ProgressPips(
                    pips: shell.pips,
                    roundIndex: max(shell.pips.count - 1, 0),
                    identifier: "complete.pips"
                )
                .padding(.vertical, 4)

                VStack(spacing: 10) {
                    if shell.nextLevel != nil {
                        PrimaryButton(title: strings["nextLevel"]) {
                            model.advanceToNextLevel(gameID: game.id, from: shell.level)
                        }
                        .accessibilityIdentifier("complete.next")
                    }

                    completionButton(
                        title: strings["replay"],
                        identifier: "complete.replay"
                    ) {
                        registerInteraction()
                        replayGeneration &+= 1
                        shell.replay()
                    }

                    completionButton(
                        title: strings["allLevels"],
                        identifier: "complete.allLevels"
                    ) {
                        dismiss()
                    }
                }
                .frame(maxWidth: 420)
            }
            .padding(isRegular ? 32 : 24)
            .frame(maxWidth: isRegular ? 560 : 420)
            .background {
                RoundedRectangle(cornerRadius: Metrics.radius + 6, style: .continuous)
                    .fill(Theme.card)
            }
            .overlay {
                RoundedRectangle(cornerRadius: Metrics.radius + 6, style: .continuous)
                    .stroke(Theme.honey, lineWidth: 3)
            }
            .shadow(color: Theme.ink.opacity(0.18), radius: 24, y: 10)
            .padding(24)
        }
    }

    /// The redesigned win card's dashed fruit frame: the realistic apple and
    /// watermelon stickers (exported as `fruit.apple` / `fruit.watermelon`
    /// art keys) inside a honey dashed border.
    private var completionArt: some View {
        let side: CGFloat = isRegular ? 62 : 52
        return HStack(spacing: 16) {
            if let apple = ArtCatalog.image(for: "fruit.apple") {
                Image(uiImage: apple)
                    .resizable()
                    .scaledToFit()
                    .frame(width: side, height: side)
            }
            if let melon = ArtCatalog.image(for: "fruit.watermelon") {
                Image(uiImage: melon)
                    .resizable()
                    .scaledToFit()
                    .frame(width: side, height: side)
            }
        }
        .padding(.horizontal, 22)
        .padding(.vertical, 10)
        .background {
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .fill(Theme.cream.opacity(0.75))
        }
        .overlay {
            RoundedRectangle(cornerRadius: 22, style: .continuous)
                .strokeBorder(
                    Theme.honey.opacity(0.8),
                    style: StrokeStyle(lineWidth: 2.5, dash: [7, 5])
                )
        }
        .accessibilityHidden(true)
    }

    /// The win card's three honey stars, matching every redesign's win card.
    private var completionStars: some View {
        HStack(spacing: 8) {
            ForEach(0..<3, id: \.self) { _ in
                Image(systemName: "star.fill")
                    .font(.system(size: isRegular ? 30 : 26, weight: .bold))
                    .foregroundStyle(Theme.honey)
            }
        }
        .accessibilityHidden(true)
    }

    private func completionButton(
        title: String,
        identifier: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Text(title)
                .font(Theme.font(20, weight: .bold))
                .foregroundStyle(Theme.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity)
                .frame(height: Metrics.tapTarget)
                .background {
                    Capsule().fill(Theme.cream)
                }
                .overlay {
                    Capsule().stroke(Theme.line, lineWidth: 2)
                }
                .contentShape(Capsule())
        }
        .buttonStyle(CardPressStyle())
        .accessibilityIdentifier(identifier)
        .accessibilityLabel(title)
    }

    // MARK: - Audio

    /// Applies the persisted mute before anything can make a sound, starts the
    /// shared engine, swaps to the game loop and speaks the first prompt.
    private func startAudio() {
        isMuted = model.isMuted
        AudioEngine.shared.setMuted(isMuted)
        AudioEngine.shared.start()
        AudioEngine.shared.switchTrack(.game)
        voice.locale = model.locale
        shell.announcePrompt()
    }

    private func stopAudio() {
        AudioEngine.shared.switchTrack(.home)
        voice.stop()
    }

    private func toggleMute() {
        registerInteraction()
        model.toggleMuted()
        isMuted = model.isMuted
        AudioEngine.shared.setMuted(isMuted)
        if isMuted {
            voice.stop()
        }
    }

    /// The shell reports logical feedback keys (`correctTap`), while the voice
    /// manifest names every feedback clip `ui.<key>`. Round prompts and hints
    /// already carry their manifest key unchanged.
    static func manifestVoiceKey(_ key: String) -> String {
        let feedbackKeys: Set<String> = [
            "correctTap",
            "tryAgain",
            "cheer",
            "levelComplete",
            "finishGame"
        ]
        return feedbackKeys.contains(key) ? "ui.\(key)" : key
    }
}

/// The idle timer restarts for a new round or any interaction in the same round.
private struct IdleKey: Equatable {
    let round: Int
    let tick: Int
}

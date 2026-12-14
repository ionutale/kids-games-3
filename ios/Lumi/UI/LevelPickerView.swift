import SwiftUI

/// The ten levels of one game.
///
/// Two columns on iPhone and four on iPad. Level 1 is always open, the level
/// after the last cleared one is the New level, cleared levels show a check and
/// everything beyond is locked. Tapping an open tile records the game as played,
/// saves progress and hands the level to Task 20; it deliberately does not open
/// a placeholder game screen.
struct LevelPickerView: View {
    let model: AppModel
    let game: GameContent

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    private var cleared: Int {
        model.clearedCount(for: game)
    }

    private var isFinished: Bool {
        cleared >= Progress.maximumLevel
    }

    private var columns: [GridItem] {
        Array(
            repeating: GridItem(.flexible(), spacing: 14, alignment: .top),
            count: isRegular ? 4 : 2
        )
    }

    var body: some View {
        ZStack {
            CreamBackground()

            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    header

                    LazyVGrid(columns: columns, spacing: 14) {
                        ForEach(game.levels, id: \.level) { level in
                            tile(for: level.level)
                        }
                    }

                    if isFinished {
                        Text(strings["finishGame"])
                            .font(Theme.font(19, weight: .semibold))
                            .foregroundStyle(Theme.ink)
                            .multilineTextAlignment(.center)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: .infinity)
                            .padding(18)
                            .background {
                                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                                    .fill(Theme.card)
                            }
                            .overlay {
                                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                                    .stroke(Theme.line, lineWidth: 2)
                            }
                            .accessibilityIdentifier("levels.finished")
                    }
                }
                .padding(.horizontal, isRegular ? 40 : 20)
                .padding(.top, 12)
                .padding(.bottom, 36)
                .frame(maxWidth: isRegular ? 1000 : 720)
                .frame(maxWidth: .infinity)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("levels.root")
    }

    // MARK: - Header

    private var header: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(game.title)
                .font(Theme.font(isRegular ? 40 : 32, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("levels.title")
                .accessibilityAddTraits(.isHeader)

            Text(strings["chooseLevel"])
                .font(Theme.font(18, weight: .regular))
                .foregroundStyle(Theme.inkSoft)
        }
        .padding(.bottom, 2)
    }

    // MARK: - Tiles

    private func tile(for number: Int) -> some View {
        let isCleared = number <= cleared
        let isNew = number == cleared + 1 && number <= Progress.maximumLevel
        let isOpen = model.isLevelOpen(number, in: game)
        let isLocked = !isOpen

        return ZStack(alignment: .topTrailing) {
            Button {
                model.selectLevel(number, in: game)
            } label: {
                tileBody(
                    number: number,
                    isCleared: isCleared,
                    isNew: isNew,
                    isLocked: isLocked
                )
            }
            .buttonStyle(CardPressStyle())
            .disabled(isLocked)
            .accessibilityIdentifier("level.\(number)")
            .accessibilityLabel(strings.level(number))
            .accessibilityValue(stateLabel(isCleared: isCleared, isNew: isNew, isLocked: isLocked))

            badge(number: number, isCleared: isCleared, isNew: isNew, isLocked: isLocked)
        }
    }

    private func tileBody(
        number: Int,
        isCleared: Bool,
        isNew: Bool,
        isLocked: Bool
    ) -> some View {
        VStack(spacing: 6) {
            Text("\(number)")
                .font(Theme.font(isRegular ? 40 : 36, weight: .heavy))
                .monospacedDigit()
                .foregroundStyle(isLocked ? Theme.inkSoft.opacity(0.5) : Theme.ink)

            Text(strings.level(number))
                .font(Theme.font(12, weight: .semibold))
                .foregroundStyle(Theme.inkSoft.opacity(isLocked ? 0.6 : 1))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity)
        .frame(minHeight: Metrics.tapTarget + 38)
        .background {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .fill(fill(isCleared: isCleared, isNew: isNew, isLocked: isLocked))
        }
        .overlay {
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .stroke(
                    isNew ? Theme.honey : Theme.line,
                    lineWidth: isNew ? 3 : 2
                )
        }
        .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
    }

    private func fill(isCleared: Bool, isNew: Bool, isLocked: Bool) -> Color {
        if isCleared {
            return Theme.leaf.opacity(0.14)
        }
        if isNew {
            return Theme.honey.opacity(0.20)
        }
        if isLocked {
            return Theme.card.opacity(0.55)
        }
        return Theme.card
    }

    @ViewBuilder
    private func badge(number: Int, isCleared: Bool, isNew: Bool, isLocked: Bool) -> some View {
        if isCleared {
            Image(systemName: "checkmark.circle.fill")
                .font(.system(size: 21, weight: .bold))
                .foregroundStyle(Theme.leaf)
                .padding(9)
                .allowsHitTesting(false)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(strings["levelComplete"])
                .accessibilityIdentifier("level.\(number).cleared")
        } else if isNew {
            Text(strings["newLevel"])
                .font(Theme.font(12, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .lineLimit(1)
                .padding(.horizontal, 9)
                .padding(.vertical, 5)
                .background {
                    Capsule().fill(Theme.honey)
                }
                .padding(8)
                .allowsHitTesting(false)
                .accessibilityIdentifier("level.\(number).new")
        } else if isLocked {
            Image(systemName: "lock.fill")
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(Theme.coralDeep)
                .padding(10)
                .allowsHitTesting(false)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(strings["locked"])
                .accessibilityIdentifier("level.\(number).locked")
        }
    }

    private func stateLabel(isCleared: Bool, isNew: Bool, isLocked: Bool) -> String {
        if isLocked {
            return strings["locked"]
        }
        if isNew {
            return strings["newLevel"]
        }
        if isCleared {
            return strings["levelComplete"]
        }
        return strings["play"]
    }
}

#if DEBUG
#Preview {
    let model = AppModel()
    model.load()
    if let game = model.allGames.first(where: { $0.id == "count-fruit" }) {
        return NavigationStack {
            LevelPickerView(model: model, game: game)
        }
    } else {
        return Text("No content")
    }
}
#endif

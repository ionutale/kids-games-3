import SwiftUI

/// The app's home: the Lumi header, an optional Continue row, the five area
/// rows and the All games entry.
///
/// Every label comes from the loaded content pack; while the pack is loading
/// the header stands alone with a spinner, and a failed load shows the pack's
/// content-unavailable copy (or an English stand-in that can only appear when no
/// pack at all was readable).
struct HomeView: View {
    let model: AppModel

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    private var areaColumns: [GridItem] {
        Array(
            repeating: GridItem(.flexible(), spacing: 16, alignment: .top),
            count: 4
        )
    }

    var body: some View {
        ZStack {
            CreamBackground()

            ScrollView {
                // A plain VStack, not LazyVStack: on iOS 18.5 the lazy stack
                // underestimates its height when its rows contain horizontal
                // scroll views, capping the page scroll after the first rows
                // and hiding All games. Home has only five rows, so laying it
                // out eagerly costs nothing.
                VStack(alignment: .leading, spacing: isRegular ? 30 : 24) {
                    header

                    if model.pack != nil {
                        if !model.continueGames.isEmpty {
                            continueRow
                        }

                        ForEach(Area.allCases, id: \.self) { area in
                            AreaRow(model: model, area: area)
                        }

                        allGamesEntry
                    } else if model.loadError != nil {
                        contentError
                    } else {
                        loading
                    }
                }
                .padding(.horizontal, isRegular ? 40 : 20)
                .padding(.top, 12)
                .padding(.bottom, 36)
                .frame(maxWidth: isRegular ? 1180 : 720)
                .frame(maxWidth: .infinity)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .toolbar(.hidden, for: .navigationBar)
        .accessibilityIdentifier("home.root")
    }

    // MARK: - Header

    private var header: some View {
        HStack(spacing: 14) {
            LumiSun(size: isRegular ? 66 : 50)

            Text("Lumi")
                .font(Theme.font(isRegular ? 56 : 44, weight: .heavy))
                .foregroundStyle(Theme.ink)

            Spacer(minLength: 0)

            Button {
                model.requestSettings()
            } label: {
                Image(systemName: "gearshape.fill")
                    .font(.system(size: isRegular ? 28 : 24, weight: .bold))
                    .foregroundStyle(Theme.inkSoft)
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
            .accessibilityIdentifier("home.grownUps")
            .accessibilityLabel(strings["grownUpsTitle"])
        }
        .padding(.bottom, isRegular ? 4 : 8)
    }

    // MARK: - Continue

    private var continueRow: some View {
        VStack(alignment: .leading, spacing: 12) {
            sectionTitle(strings["continuePlaying"], identifier: "home.continueTitle")

            if isRegular {
                LazyVGrid(columns: areaColumns, alignment: .leading, spacing: 16) {
                    ForEach(model.continueGames) { game in
                        GameCard(
                            model: model,
                            game: game,
                            identifierPrefix: "home.continue"
                        )
                    }
                }
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(alignment: .top, spacing: 12) {
                        ForEach(model.continueGames) { game in
                            GameCard(
                                model: model,
                                game: game,
                                identifierPrefix: "home.continue"
                            )
                            .frame(width: 160)
                        }
                    }
                    .padding(.vertical, 4)
                }
                .accessibilityIdentifier("home.continueRow")
            }
        }
    }

    // MARK: - All games

    private var allGamesEntry: some View {
        Button {
            model.path.append(.allGames)
        } label: {
            HStack(spacing: 16) {
                Image(systemName: "square.grid.2x2.fill")
                    .font(.system(size: isRegular ? 28 : 24, weight: .bold))
                    .foregroundStyle(Theme.honey)

                Text(strings["allGames"])
                    .font(Theme.font(isRegular ? 24 : 21, weight: .heavy))
                    .foregroundStyle(Theme.ink)

                Spacer(minLength: 8)

                Image(systemName: "chevron.forward")
                    .font(.system(size: 18, weight: .bold))
                    .foregroundStyle(Theme.inkSoft)
            }
            .padding(.horizontal, 20)
            .frame(minHeight: Metrics.tapTarget)
            .background {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .fill(Theme.card)
            }
            .overlay {
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .stroke(Theme.line, lineWidth: 2)
            }
            .contentShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        }
        .buttonStyle(CardPressStyle())
        .accessibilityIdentifier("home.allGames")
        .accessibilityLabel(strings["allGames"])
        .padding(.top, 4)
    }

    // MARK: - Loading and failure

    private var loading: some View {
        VStack(spacing: 16) {
            ProgressView()
                .controlSize(.large)
                .tint(Theme.honey)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 48)
        .accessibilityIdentifier("home.loading")
        .accessibilityLabel("Lumi")
    }

    private var contentError: some View {
        VStack(spacing: 14) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 38, weight: .bold))
                .foregroundStyle(Theme.coralDeep)

            Text(model.strings?["contentError"] ?? "Content unavailable")
                .font(Theme.font(22, weight: .semibold))
                .foregroundStyle(Theme.ink)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("home.contentError")
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 40)
    }

    // MARK: - Shared

    private func sectionTitle(_ title: String, identifier: String) -> some View {
        Text(title)
            .font(Theme.font(isRegular ? 28 : 22, weight: .heavy))
            .foregroundStyle(Theme.ink)
            .accessibilityIdentifier(identifier)
            .accessibilityAddTraits(.isHeader)
    }
}

#if DEBUG
#Preview {
    let model = AppModel()
    model.load()
    return HomeView(model: model)
}
#endif

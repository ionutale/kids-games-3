import SwiftUI

/// The full catalogue, grouped by area, with a visual filter.
///
/// Home's five area rows are the primary browsing surface; All games is the
/// complete grid for a grown-up or a child who wants to see everything at once.
/// The filter chips are large buttons (`allGames.filter.all` and
/// `allGames.filter.<area>`), and every card keeps the `allGames.game.<id>`
/// identifier so UI tests can prove a filter really changed the grid.
struct AllGamesView: View {
    let model: AppModel

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var filter: Area?

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    private var visibleAreas: [Area] {
        if let filter {
            return [filter]
        }
        return Area.allCases
    }

    private var columns: [GridItem] {
        [GridItem(.adaptive(minimum: isRegular ? 200 : 154), spacing: 16, alignment: .top)]
    }

    var body: some View {
        ZStack {
            CreamBackground()

            ScrollView {
                LazyVStack(alignment: .leading, spacing: 22) {
                    Text(strings["allGames"])
                        .font(Theme.font(isRegular ? 40 : 32, weight: .heavy))
                        .foregroundStyle(Theme.ink)
                        .accessibilityIdentifier("allGames.title")
                        .accessibilityAddTraits(.isHeader)

                    filterChips

                    ForEach(visibleAreas, id: \.self) { area in
                        areaSection(area)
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
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("allGames.root")
    }

    // MARK: - Filter

    private var filterChips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                chip(
                    title: strings["allAreas"],
                    area: nil,
                    identifier: "allGames.filter.all"
                )

                ForEach(Area.allCases, id: \.self) { area in
                    chip(
                        title: strings[area.titleKey],
                        area: area,
                        identifier: "allGames.filter.\(area.rawValue)"
                    )
                }
            }
            .padding(.vertical, 4)
        }
        .accessibilityIdentifier("allGames.filters")
    }

    private func chip(title: String, area: Area?, identifier: String) -> some View {
        let isSelected = filter == area

        return Button {
            select(area)
        } label: {
            Text(title)
                .font(Theme.font(17, weight: .bold))
                .foregroundStyle(isSelected ? .white : Theme.ink)
                .lineLimit(1)
                .padding(.horizontal, 20)
                .frame(minHeight: Metrics.tapTarget)
                .background {
                    Capsule().fill(isSelected ? Theme.coral : Theme.card)
                }
                .overlay {
                    Capsule().stroke(isSelected ? Theme.coralDeep : Theme.line, lineWidth: 2)
                }
                .contentShape(Capsule())
        }
        .buttonStyle(CardPressStyle())
        .accessibilityIdentifier(identifier)
        .accessibilityLabel(title)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func select(_ area: Area?) {
        if reduceMotion {
            filter = area
        } else {
            withAnimation(.easeInOut(duration: 0.18)) {
                filter = area
            }
        }
    }

    // MARK: - Groups

    private func areaSection(_ area: Area) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(strings[area.titleKey])
                .font(Theme.font(isRegular ? 28 : 22, weight: .heavy))
                .foregroundStyle(Theme.ink)
                .accessibilityAddTraits(.isHeader)

            LazyVGrid(columns: columns, alignment: .leading, spacing: 16) {
                ForEach(model.games(in: area)) { game in
                    GameCard(
                        model: model,
                        game: game,
                        identifierPrefix: "allGames.game"
                    )
                }
            }
        }
    }
}

#if DEBUG
#Preview {
    let model = AppModel()
    model.load()
    return NavigationStack {
        AllGamesView(model: model)
    }
}
#endif

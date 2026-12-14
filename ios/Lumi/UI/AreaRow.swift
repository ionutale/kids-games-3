import SwiftUI

extension Area {
    /// The content-pack key for this area's Home title.
    var titleKey: String {
        switch self {
        case .numbers: "areaNumbers"
        case .letters: "areaLetters"
        case .logic: "areaLogic"
        case .world: "areaWorld"
        case .daily: "areaDaily"
        }
    }
}

/// One of Home's five area rows.
///
/// iPhone (compact) scrolls horizontally so a child sees one big card at a
/// time; iPad (regular) lays the same games out in a four-column grid. Both
/// surfaces use the same `GameCard`, so identifiers, art, progress and lock
/// state never diverge.
struct AreaRow: View {
    let model: AppModel
    let area: Area

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    private var isRegular: Bool {
        horizontalSizeClass == .regular
    }

    private var strings: UIStrings {
        model.strings ?? UIStrings(values: [:])
    }

    private var games: [GameContent] {
        model.games(in: area)
    }

    private var columns: [GridItem] {
        Array(
            repeating: GridItem(.flexible(), spacing: 16, alignment: .top),
            count: 4
        )
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            title

            if isRegular {
                LazyVGrid(columns: columns, alignment: .leading, spacing: 16) {
                    ForEach(games) { game in
                        GameCard(model: model, game: game)
                    }
                }
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(alignment: .top, spacing: 12) {
                        ForEach(games) { game in
                            GameCard(model: model, game: game)
                                .frame(width: 160)
                        }
                    }
                    .padding(.vertical, 4)
                }
                .accessibilityIdentifier("home.areaRow.\(area.rawValue)")
            }
        }
    }

    private var title: some View {
        Text(strings[area.titleKey])
            .font(Theme.font(isRegular ? 28 : 22, weight: .heavy))
            .foregroundStyle(Theme.ink)
            .accessibilityIdentifier("home.area.\(area.rawValue)")
            .accessibilityAddTraits(.isHeader)
    }
}

#if DEBUG
#Preview {
    let model = AppModel()
    model.load()
    return ZStack(alignment: .topLeading) {
        CreamBackground()
        AreaRow(model: model, area: .numbers)
            .padding()
    }
}
#endif

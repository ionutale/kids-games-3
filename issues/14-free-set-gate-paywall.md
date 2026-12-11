# 14: Free set, parental gate, paywall, StoreKit

**What to build:** The complete catalog is monetized honestly: fifteen games are fully free, the other eighty-six are locked, and a grown-up can pass an arithmetic gate, see the real StoreKit price and unlock everything once.

**Blocked by:** 04–13 — all ten area slices.

**Status:** ready-for-agent

- [ ] The fifteen games from the spec are fully playable without purchase; the other eighty-six show a lock.
- [ ] Tapping a locked game opens the arithmetic gate; no price, purchase button or external link is visible before a correct answer.
- [ ] A correct gate answer opens the paywall with StoreKit `displayPrice`; purchase unlocks all eighty-six, restore works, Family Sharing is enabled.
- [ ] Cancelled, offline and already-owned purchases keep the free set playable and the entitlement consistent; there is no purchase loop.
- [ ] StoreKit and UI tests cover the gate, purchase, restore and cancel paths.

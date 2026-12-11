# 21: Archive, TestFlight, release

**What to build:** The app is archived, uploaded to TestFlight, verified on a physical iPhone and iPad, and ready for App Store submission by the owner.

**Blocked by:** 20 — App Store packet and screenshots.

**Status:** ready-for-agent

- [ ] The archive/export dry-run prints the resolved commands, bundle id, team, version and build number; the metadata validator passes.
- [ ] A signed archive uploads to TestFlight with the owner's account; internal testers can install it.
- [ ] The physical-device gate passes: silent switch, call interruption, headphone unplug, background/foreground, VoiceOver, ten-minute play, iPad.
- [ ] The full unit/UI/content/StoreKit suite is green; ADRs and README are written; the release tag is created.
- [ ] No destructive or publishing action is performed by the agent; the owner performs the final upload and submission.

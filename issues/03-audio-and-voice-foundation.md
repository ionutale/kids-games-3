# 03: Audio and voice foundation

**What to build:** The count-fruit slice has the Lumi soundscape: soft music, correct/wrong/win/place/tap effects, a working mute, and a spoken title, prompt and feedback in all four languages.

**Blocked by:** 02 — Tracer bullet: count-fruit.

**Status:** ready-for-agent

- [ ] Music and SFX start after the first tap; mute silences both; the silent switch and background/foreground transitions are respected.
- [ ] Every count-fruit title, prompt and feedback phrase has a bundled voice clip in IT, RO, EN and DE; changing language changes the voice.
- [ ] A missing clip falls back to silence; there is no runtime speech synthesis or audio download.
- [ ] Tests cover mute, locale selection, missing clips and the audio session.

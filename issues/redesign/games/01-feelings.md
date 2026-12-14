# Game: Feelings faces (`feelings`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None — done.
**Status:** closed (resolved 2026-12-15)
**Order:** 01 of 101 — pilot
**Mechanic chosen:** **B — Face builder** (build the named feeling from eyes + mouth stickers), picked by the user from the round-1 prototype `prototype/feelings/round-1` (commit `3df8703`, pushed). Story faces (A) and Feelings pairs (C) were also prototyped and not chosen.
**Iteration chosen:** **A — Sticker tray**, picked by the user from the round-2 prototype `prototype/feelings/round-2` (latest `167e8f4`, pushed). The user declined another iteration round.

**Area:** Daily life · **Access:** Free
**Current shape (before):** kind `choice`; image via `BunnyFace`; web `src/routes/play/feelings/`; iOS builder `scripts/ios/builders/daily.mjs`.
**Learning goal:** Look at the bunny and tap how it feels.
**Pilot notes:** see [Catalog audit of the 101 games](../01-catalog-audit.md) — old weaknesses: prompt-only label matching with no emotional context or perspective-taking, all hints reuse the counting hint “Count slowly, one by one.”, and a flat repeated 3-face row with 6 SVG faces and no scene.

## Question

Redesign **Feelings faces** (`feelings`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `feelings` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/feelings/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanic (done):** prototyped A Story faces, B Face builder, C Feelings pairs on `prototype/feelings/round-1` (`3df8703`, pushed). The user first asked to rework all three, then said they really liked **Face builder** — chosen as **B — Face builder**.
- **Round 2 — iteration (done):** 3 interaction + sticker/UI iterations of Face builder in the locked Realistic 3D film style, on `prototype/feelings/round-2` (`167e8f4`, pushed): **A Sticker tray**, **B Tap the face**, **C Feelings album**. The first overlay attempt (separate part generations) misaligned and the user rejected it; fixed by generating the eye sets + mouths in FLUX **edit mode on the same blank bunny head** and compositing them on one shared 519×667 pixel grid (`base-head` + full-grid `face-*` overlays + white-bordered capsule `sticker-*` tray thumbs). The user chose **A — Sticker tray** and asked to fold it into the real game rather than iterate again.
- **Fold into the real game (done):** implemented Face builder + Sticker tray in the SvelteKit `feelings` game with all 6 emotions, 10 levels, four locales, calm retry, hints and tests (details below).

## Resolution

**Verdict:** Redesigned **Feelings faces** from “Who is {emotion}? tap one of three faces” into **Face builder — Sticker tray**: each round names a feeling (“Make Bunny feel happy.”) and the child builds it on the blank bunny head by placing one eye sticker and one mouth sticker from a realistic die-cut sticker sheet. The face is solved only when both stickers match the target feeling; wrong pairs stay on the face with a calm “Not quite — change the eyes or the mouth.” prompt. The title (`feelings_name`), learning goal (recognise how Bunny feels) and calm/no-fail design are preserved.

**Gameplay as implemented**

- 10 levels (`FEELINGS_LEVELS`) and 3 rounds per level (`pickEmotions`) kept; all 6 emotions (`happy`, `sad`, `angry`, `scared`, `surprised`, `tired`) have realistic eye + mouth stickers.
- Each round `makeBuilderTray` builds a sticker sheet of 3 eye stickers + 3 mouth stickers: the target plus 2 distractors from the level’s set, using the existing closely-confused preference on tight levels (`sad/tired/scared`, `angry/surprised/scared`, …). The two rows are shuffled independently (rotated if identical) so the answer is never “pick the same column twice”.
- Selecting a sticker plays a soft place sound; picking the second sticker evaluates `evaluateBuilderFace(target, eyes, mouth)`. Correct: green glow on the face mat and chosen stickers, “Yes — Bunny is {emotion}!”, progress pip fills, “Next face” (last round: “Finish”) button; after the third face the existing win screen shows with confetti and the happy sticker face, and progress is saved/unlocks the next level. Wrong: calm message plus a short shake on the last-tapped sticker, both parts stay placed so the child changes one; no fail state, no timer.
- Hints no longer reuse the counting hint: `? Help`/idle/misses drive `hintStage`; stage 1 shows “Look at Bunny’s eyes and mouth.”; stage 2 reuses `shapes_hint_this` (“This one!”) and pulses the matching eye sticker and mouth sticker in the tray.
- Empty slots show dashed localised `Eyes` / `Mouth` labels on the blank bunny head; the level overview (`/play/feelings`) now shows assembled sticker faces on open tiles.

**Files changed**

- `src/lib/feelings.ts`: added `makeBuilderTray`, `evaluateBuilderFace`, `BuilderSlot`, `BuilderResult`, `BuilderTray`; kept `FEELINGS_LEVELS`, `pickEmotions`, `makeEmotionOptions`, `CLOSE_FEELINGS` etc. unchanged because the iOS content builder still imports them until the batch port.
- `src/lib/feelings-stickers.ts`: web sticker paths (`/stickers/feelings/base-head.webp`, `face-<slot>-<emotion>.webp`, `sticker-<slot>-<emotion>.webp`).
- `src/lib/components/StickerFace.svelte`: blank head + pixel-aligned overlay component with optional localised slot hints.
- `src/routes/play/feelings/[level]/+page.svelte`: rebuilt as the Face builder / Sticker tray game (loader, locked/invalid states, win screen, hints, timers, sounds, progress unchanged).
- `src/routes/play/feelings/+page.svelte`: sticker face thumbnails on open level tiles.
- `messages/{it,ro,en,de}.json`: added `feelings_build_prompt`, `feelings_sheet`, `feelings_eyes`, `feelings_mouth`, `feelings_pick_both`, `feelings_pick_eyes`, `feelings_pick_mouth`, `feelings_not_quite`, `feelings_correct`, `feelings_hint_look`, `feelings_next_face`, `feelings_finish`; updated `feelings_desc` for the new mechanic (existing keys kept, including `feelings_prompt` for iOS).
- `src/lib/feelings.test.ts`: kept legacy tests and added Face builder tray tests (3+3 stickers incl. target, no identical rows, tight distractors), `evaluateBuilderFace` tests and a sticker-asset existence test for all 6 emotions.
- Sticker sources/tools: `art/stickers/feelings/` (`README.md`, `sources.json`, `masters/` with 13 PNG masters, `review/contact-sheet.png`), `scripts/stickers/feelings/` (`generate_masters.py` FLUX txt2img head + 12 edit-mode faces, `prepare_face_edits.py` cut-outs/overlays/capsule tray stickers/contact sheet/manifest, `cutout.py`), and web assets `static/stickers/feelings/` (25 WebP files, ~456 KB total).

**Stickers generated / approved**

- Style: **A — Realistic 3D film** (locked in [Sticker style pilot](../03-sticker-style-pilot.md)).
- Approach: one blank bunny head master (`art/stickers/feelings/masters/head.png`, seed 11101) + 12 FLUX.2 Klein edit-mode faces generated on that same head — `edit-eyes-<emotion>.png` and `edit-mouth-<emotion>.png` for `happy`, `sad`, `angry`, `scared`, `surprised`, `tired` (seeds 12101–12103, 12201–12203, 12301–12306). Because every edit shares the head, nose and framing, overlays align pixel-perfectly on one 519×667 grid (no manual positioning; no seams or doubled noses).
- Web assets (all approved, `sources.json` records status): `base-head.webp` (519×667); `face-eyes-<emotion>.webp` and `face-mouth-<emotion>.webp` (full-grid RGBA overlays with feathered fur masks); `sticker-eyes-<emotion>.webp` and `sticker-mouth-<emotion>.webp` (white-bordered capsule sticker thumbnails cut from the assembled edit faces; scared/angry eye capsules trimmed to avoid the edit’s shadow rim). Review sheet: `art/stickers/feelings/review/contact-sheet.png` (all 6 assembled faces).
- Art keys: **kept** the existing `face.<emotion>` keys and SVG `BunnyFace` for other games/iOS; **added** `face.eyes.<emotion>` and `face.mouth.<emotion>` for the 12 Face builder parts. No existing keys removed or renamed; `src/lib/ios-art/registry.js` was not touched (no iOS content uses the new keys yet).

**Prototype branches (throwaway, never merged)**

- `prototype/feelings/round-1` — `3df8703` (Story faces / Face builder / Feelings pairs).
- `prototype/feelings/round-2` — `167e8f4` (Sticker tray / Tap the face / Feelings album with aligned edit-mode faces).
- Style pilot: `prototype/sticker-style/round-1` (`9487fae`, rejected glossy), `prototype/sticker-style/round-2` (`46cd966`, locked Realistic 3D film).

**Verification**

- `pnpm test`: 103 test files / 220 tests pass (includes new Face builder + sticker asset tests).
- `node --test scripts/ios/builders/daily.test.mjs`: 30 tests pass — the iOS builder still builds the legacy choice rounds from the kept exports.
- `pnpm check`: 0 errors/warnings in the changed feelings files (5 pre-existing errors + 3 warnings remain in unrelated `OppositeArt.svelte`, `SinkFloatTank.svelte`, `num-before-after/[level]/+page.svelte`).
- `pnpm build`: production build + prerender succeeds for all 10 level pages; the service worker precaches all 25 sticker WebPs for offline play.
- Playwright smoke (dev server): all 10 levels solved end-to-end (3 rounds each, all 6 emotions seen, every tray 3 eyes + 3 mouths incl. target, wrong-answer retry message, hint highlight after Help ×2, win screen + progress/unlock, overview tiles); `it`/`ro`/`de` render the new strings with no missing keys; no console errors or broken images.

**iOS impact note (for the later batch port; no iOS code changed here)**

- New payload/kind: `choice` is replaced by a **face-builder** round — target emotion, 3 eye option IDs, 3 mouth option IDs, and the solution is the pair `(eyes = target, mouth = target)`; evaluation is `incomplete` / `wrong` / `correct` with calm retry, explicit Next/Finish, and hint stage 2 highlighting the matching eye + mouth parts. Needs a new SwiftUI builder/scene (blank head + layered parts, sticker sheet tray) and payload struct/kind.
- New art keys: `face.eyes.<emotion>` and `face.mouth.<emotion>` (6 emotions each; 12 overlay PNGs derived from the 519×667 full-grid masters; `base-head` shared; optional tray thumbnails). Existing `face.<emotion>` keys stay for other games.
- Voice/localization: 12 new message keys plus updated `feelings_desc` need iOS voice clips in it/ro/en/de and the new `face-builder` prompt/feedback/hint/button strings; `feelings_prompt` remains for the legacy builder until the batch port switches `scripts/ios/builders/daily.mjs` (`buildFeelings`).
- Sticker pipeline: this game is the pilot case for `art/stickers/` + `static/stickers/` (see [Sticker pipeline implementation](../05-sticker-pipeline.md)); generalize the layout/resolver/exporter, including `sources.json` and the contact-sheet approval.

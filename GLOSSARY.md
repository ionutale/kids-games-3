# Lumi

Lumi is a collection of calm learning mini-games for young children, shipped as a SvelteKit web app and a native SwiftUI iOS app from the same content.

## Language

### Catalog

**Game**:
One of the 101 independent learning activities in the catalog, each with its own rules, art, and ten levels.
_Avoid_: mini-game, exercise, screen

**Level**:
One of the ten stages inside a game. A level usually has three rounds; the web's per-game counts win: `abc-order` has 3–5, while `memory` and the three hygiene games have one. Clearing the level unlocks the next one.
_Avoid_: stage, step, difficulty

**Round**:
One question or task inside a level. Three rounds clear a level.
_Avoid_: question, turn, try

**Area**:
One of the five home sections that group games by learning focus: Numbers, Letters, Logic, World, Daily life.
_Avoid_: category, subject, section

### Progress and access

**Profile**:
One child's save slot on the device. The 1.0 app has exactly one profile.
_Avoid_: account, user, player, save

**Progress**:
The set of cleared levels per game, stored only on the device. There is no account and no sync.
_Avoid_: score, save

**Free set**:
The 15 complete games, all ten levels each, available without the Unlock.
_Avoid_: trial, demo, lite version

**Unlock**:
The one-time non-consumable purchase that opens all 101 games.
_Avoid_: subscription, premium, full version

**Parental gate**:
The arithmetic challenge shown before any purchase, restore, privacy link, or adult setting.
_Avoid_: PIN, age gate, password

**Grown-ups**:
The adult-facing settings area behind the parental gate: language, sound, privacy, support, and restore.
_Avoid_: parents, adults, settings

### Voice

**Voice line**:
A bundled audio clip in all four languages for a prompt, feedback, or game title. There is no runtime speech synthesis.
_Avoid_: TTS, narration, audio prompt

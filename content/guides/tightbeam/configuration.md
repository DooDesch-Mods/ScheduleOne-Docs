---
title: "Configuration"
description: "Look up every TightBeam setting, its default and what it does."
sidebar:
  order: 3
---
Look up TightBeam settings. They are in `UserData/MelonPreferences.cfg` under `[TightBeam]`.

| Setting | Default | What it does |
|---|---|---|
| `Enabled` | `true` | Master switch for the mod. |
| `FocusModifierKey` | `LeftAlt` | Hold it and scroll the mouse wheel to change focus. |
| `DefaultFocus` | `0.5` | Starting focus. `1` is a wide flood, `0` is a tight throw. |
| `DefaultIntensity` | `7` | Base brightness, clamped to Min/Max. |
| `MinIntensity` / `MaxIntensity` | `1` / `20` | Floor and ceiling for brightness. |
| `RangeWide` / `RangeNarrow` | `8` / `34` | Beam range in metres at each focus extreme. |
| `AngleWide` / `AngleNarrow` | `66` / `16` | Cone angle in degrees at each focus extreme. |
| `ColorHex` | `#E6F2FF` | Beam colour (cool white). |
| `CastShadows` | `true` | Walls block the beam. Turn off on weak machines. |
| `FocusSensitivity` | `0.08` | Focus change per wheel notch. |
| `FocusEaseTau` | `0.05` | How smoothly the beam follows a scroll. Higher is smoother. |
| `InvertFocusScroll` | `false` | Flip the scroll direction. |

## Look and sound

| Setting | Default | What it does |
|---|---|---|
| `PhoneInHand` | `true` | Hold the phone up while its light is on and your hands are free. |
| `TorchItem` | `true` | Give the Flashlight item its own beam. |
| `LensPattern` | `true` | Lens pattern in the light. |
| `BeamSway` | `true` | The beam trails your view and bobs while you walk. |
| `AirQuality` | `2` | Visible beam in the air: `0` off, `1` light on the graphics card, `2` full. |
| `AirStrength` | `1` | How visible the beam and the dust are, from `0` to `3`. |
| `Dust` | `true` | Dust drifting through the beam. |
| `Sounds` | `true` | Clicks, crackles and hits. They follow the game's effects volume. |
| `HitToFix` | `true` | Your flashlight key hits the light while another mod makes it fail. |

## Co-op

| Setting | Default | What it does |
|---|---|---|
| `RemoteBeams` | `true` | Draw other players' flashlights as TightBeam cones. |
| `MaxRemoteBeams` | `4` | Most other beams drawn at once, nearest first. `0` turns them off. |
| `RemoteBeamMaxDistance` | `70` | Metres past which a beam is not drawn. |
| `RemoteShadowNearest` | `0` | How many of the nearest remote beams cast shadows. |
| `RemoteSmoothingTau` | `0.08` | Smoothing of another player's aim. The game sends their camera about 10 times per second. |
| `RemoteBeamsForUnmoddedPlayers` | `true` | Also draw a cone for players without TightBeam, with your defaults. |
| `SuppressRemoteVanillaLights` | `true` | Hide their vanilla light while their cone shows. |
| `SyncMyBeam` | `true` | Share your beam's shape, colour and effects. |

## Notes

- There is no TightBeam toggle key. The beam follows the game's `FlashlightOn` state, so use your normal flashlight key.
- Brightness is not a player control. It stays at `DefaultIntensity`. Only mods change it, through the [API](/mods/tightbeam/guides/modder-api/).

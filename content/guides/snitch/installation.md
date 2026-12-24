---
title: Install Snitch
description: Install the Snitch profiler and start sampling from the Schedule I developer console.
sidebar:
  order: 5
---

Install Snitch, then start sampling from the developer console.

**You need:** the IL2CPP build of Schedule I, MelonLoader 0.7.3, S1API and [Sideload](https://www.nexusmods.com/schedule1/mods/2360) 1.36.1+, which draws the overlay. See [Install](/install/) for MelonLoader.

## Steps

1. Download **Snitch** from [Nexus Mods](https://www.nexusmods.com/schedule1/mods/2222) and install it with Vortex. Or use a mod manager (r2modman or the Thunderstore app), which installs the other mods as dependencies.
2. Without a manager, install MelonLoader, S1API and Sideload, then put `Snitch.dll` in the game's `Mods/` folder.
3. Start the game and open the developer console.
4. Run `snitch start`.
5. Press **F6**.

## Check it works

- The MelonLoader console shows `Snitch v... - profiler.` at startup.
- `snitch status` prints a one-line summary.
- **F6** opens the overlay with the slowest mods.

## Use the overlay

F6 switches between hidden, compact and expanded. It works in the main menu and in a save.

- **Compact** shows the standings and the last stutter. Hold **Alt** to drag it.
- **Expanded** frees the cursor and adds one window per mod, with its counters, buttons and sliders. Reopen a closed window from the Windows list. **Reset layout** puts all windows back.
- **Create report** measures for 30 seconds and copies a report file. Paste it in Discord with Ctrl+V when a mod's author asks for it.

If you also use Hotline, which has the same default key, set `OverlayKey` to another key.

## Settings

Settings are in `UserData/MelonPreferences.cfg` under `Snitch_01_Main`, or in the in-game Mod Manager UI.

| Setting | Default | What it does |
|---|---|---|
| `Enabled` | `true` | Master switch. |
| `EnableInMultiplayer` | `true` | Measure in co-op too. Ablation stays host-only. |
| `AutoStart` | `false` | Start sampling in the main menu and on every load. |
| `OverlayKey` | `F6` | The overlay key. Any `UnityEngine.KeyCode` name. |
| `AutoInstrument` | `true` | Time every mod's `OnUpdate` and similar methods. |
| `TimeModPatches` | `true` | Also time other mods' Harmony patches. |
| `SpikeFactor` | `1.5` | How many times slower than the median a frame must be to count as bad. |
| `PollHz` | `4` | How often states and counters are read per second. |
| `ServerEnabled` / `ServerPort` | `true` / `6140` | The data server for the web dashboard, on your own machine only. |
| `ServerToken` | empty | Optional secret the dashboard must send. |
| `AllowedOrigins` | `https://snitch.doodesch.de` | Websites that may connect. Localhost always may. |
| `LanAccess` / `LanPort` | `false` / `6141` | The phone remote on your network. |

## Next

- [Console commands](/mods/snitch/guides/console-commands/)
- [Open the web dashboard](/mods/snitch/guides/web-dashboard/)
- [Troubleshooting](/mods/snitch/guides/troubleshooting/)

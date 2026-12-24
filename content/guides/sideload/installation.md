---
title: Install Sideload
description: Install Sideload for players, or add its one-file API to your own mod project.
sidebar:
  order: 2
---

Install Sideload when another mod asks for it.

**You need:** Schedule I (IL2CPP, current Steam build) and MelonLoader 0.7.3 or newer. See [Install](/install/).

## Steps for players

1. Download Sideload from [Nexus Mods](https://www.nexusmods.com/schedule1/mods/2360) and install it with Vortex. Or use r2modman or Gale to install it from Thunderstore. Dependencies are placed for you.
2. By hand: install MelonLoader 0.7.3, then put `Sideload.dll` in `Schedule I/Mods/`.

Nothing else is needed. Sideload works without S1API; apps that show game data may ask for it.

Leftover `AngleSharp.dll`, `Jint.dll` or `Esprima.dll` files from Sideload 1.10 and older are no longer needed. Sideload 1.38+ moves the ones in `UserLibs/` to `UserLibs/_sideload-old` on its own.

## Steps for mod authors

1. Add `Sideload.cs` to your project as source. Do not reference Sideload.

   ```xml
   <Compile Include="path\to\Sideload.cs" Link="Sideload.Api.cs" />
   ```

2. Get the file from [`Sideload.Api/Sideload.cs`](https://github.com/DooDesch-Mods/ScheduleOne-Sideload/blob/main/Sideload.Api/Sideload.cs).

The file has no references. It finds the host by reflection. Your mod ships as one DLL and works with or without Sideload. Referencing `Sideload.Api.dll` behaves the same but adds a second assembly for players to install.

Two optional npm packages (MIT):

| Package | Use |
|---|---|
| [`@doodesch/create-sideload-app`](https://www.npmjs.com/package/@doodesch/create-sideload-app) | `npx @doodesch/create-sideload-app my-app` creates the bundle, C# mod, Vite build and types |
| [`@doodesch/sideload-vite`](https://www.npmjs.com/package/@doodesch/sideload-vite) | The Vite plugin alone, for an existing project |

## Settings

Settings are in `UserData/MelonPreferences.cfg` under `Sideload_01_Main`.

- `AppKeys` is on by default. It lets an app open from a key it asked for while the phone is in the pocket. Sideload ignores the key while you type, while paused, and in a station, shop or the console. Set it off and no app gets a key.
- All other settings are developer tools and are off by default.

## Check it works

Start the game. `MelonLoader/Latest.log` lists Sideload under the loaded mods.

## Next

- [Build your first app](/mods/sideload/guides/your-first-app/)
- [Hot reload and test your app](/mods/sideload/guides/dev-loop-and-testing/)
- [Troubleshooting Sideload apps](/mods/sideload/guides/troubleshooting/)

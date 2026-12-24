---
title: "Hot reload and test your app"
description: "Edit a page live in the game, inspect it and preview it in Chrome."
sidebar:
  order: 14
---
Edit your page while the game runs, and find out why something does not draw.

**You need:** the debug build of Sideload for hot reload, the F9 overlay and the console commands. It is the `_debug.zip` on the [releases page](https://github.com/DooDesch-Mods/ScheduleOne-Sideload/releases). The log report and Chrome DevTools work in the normal build too.

## Hot reload

1. Create the folder `Mods/<appId>/` before the page first builds.
2. Put your web files in it:

   ```
   Mods/mystash/index.html
   Mods/mystash/app.css
   Mods/mystash/app.js
   ```

3. Save a file. The page rebuilds about 250 ms after the last write.

- **The folder must exist at first build.** If the F9 overlay says "not watching - create Mods/<appId>/ to edit live", quit, create the folder and start again.
- **The folder wins over your DLL.** A leftover folder hides every new build of your mod. Delete it when you are done.
- **A reload starts the script over.** JS state and listeners are gone.
- C# changes need a rebuild and a game restart.

`npm run dev` in a project from `@doodesch/create-sideload-app` writes the files into that folder on every save. See [Build your first app](/mods/sideload/guides/your-first-app/).

## Check it works

Press **F9**. The overlay shows, for each page: size and scale, box count, render count with the last render time, the last script error, and whether the folder is watched.

The render count should rise once per change. If it climbs every frame, something rebuilds the page every frame. See [Repaint or rebuild](/mods/sideload/guides/javascript-dom-and-events/#repaint-or-rebuild).

**Ctrl+F10** outlines every box in magenta and every text in cyan. After every build, the log also has the position and size of every box as `[Sideload/layout]` lines.

## Read the log first

Sideload names everything in your page that it cannot use, once per app:

```
[Sideload] my-app: 3 thing(s) in this page do nothing here - a browser obeys them, this engine does not:
    the CSS property 'backdrop-filter' is not implemented - every rule using it is ignored.
    'position: sticky' is read and then ignored - nothing happens.
    a listener on 'keyup' - Sideload never delivers that event, so the handler never runs.
```

The whole stylesheet is checked on the first load. A style your script writes later is reported the first time it happens.

## Chrome DevTools

Set the `DevTools` preference in `UserData/MelonPreferences.cfg` to inspect a page in the running game with Chrome: console, element tree, computed styles, and a reload that reads your files again.

| Setting | Default | What it does |
|---|---|---|
| `DevTools` | `false` | Turns it on. Anything that reaches the port can run code in your pages, so leave it off unless you build an app. |
| `DevToolsPort` | `9333` | The port on `127.0.0.1`. Change it only on a clash. |
| `DevToolsAutoOpen` | `true` | Opens Chrome or Edge once the first page is up. Off writes the address to the log. |
| `DevToolsFetchFrontend` | `true` | Downloads the DevTools frontend once (about 4.5 MB) for offline use. |
| `DevToolsFrontend` | empty | Path to your own DevTools frontend. |

Two more settings help while you build: `LogPageBuilds` logs a line for every page build, and `AutoOpenAppInDebug` opens an app by itself in a debug build. Both are off by default.

## Browser preview

Run the same `app.js` and `app.css` in Chrome against a stand-in for `s1`, to work on structure, text and flow without starting the game.

1. Copy `sideload-preview.css`, `sideload-preview.js`, `dom-surface.js` and `s1-mock.js` from the [WhatsDab app folder](https://github.com/DooDesch-Mods/ScheduleOne-WhatsDab/tree/main/Assets/whatsdab) into your bundle folder.
2. Replace the answers in `s1-mock.js` with your own `s1.call` names.
3. Write `preview.html` next to your `index.html`:

   ```html
   <link rel="stylesheet" href="sideload-preview.css">
   <script type="module">
   import { mount } from './sideload-preview.js';
   import { call, ready, scenarios } from './s1-mock.js';

   mount({ title: 'My app', appId: 'my-app', call, ready, scenarios });
   </script>
   ```

4. Serve the folder with any local web server and open `preview.html`.

The preview names calls that work in Chrome and not in the game, such as `el.append(child)`. Chrome uses its own layout engine, so check sizes and positions in the game.

## Console commands

Debug build only, typed into the game's console. The console must be enabled in the game's settings.

| Command | What it does |
|---|---|
| `sideloadkeys` | lists every key claim in offer order, and whether keys are read right now |
| `sideloadkey <key>` | delivers that press the way a real one arrives - `sideloadkey Enter` |
| `sideloadwheel [notches] [appId]` | turns the wheel over the newest page and names what took the notch. Negative scrolls down |
| `sideloadsurface [off\|<width> <height>\|resize <width> <height>]` | shows a test page in a panel at the middle of the screen, at the size you pick |
| `sideloadgamma [hex]` | shows what a color turns into on each mounted page's canvas - `sideloadgamma #3a3d42` |
| `sideloaddrag <appId> <fromX,fromY> <toX,toY> <steps> <selector>` | drags across the element in that many frames. Points are fractions of its box - `sideloaddrag sideload-selftest 0,0.5 1,0.5 12 #vol` |
| `sideloadgesture <appId> <hoverFrames> <holdFrames> <selector>` | rests on the element, then presses, holds and releases - `sideloadgesture sideload-selftest 30 6 #go` |
| `sideloadpopup <appId> <key>` | sends ArrowDown, ArrowUp, Home, End, Enter or Escape to an open option list |
| `sideloadhome` | presses the phone's home button and says what closed |
| `sideloadesc` | presses Escape and logs PASS when the app on screen closed |
| `sideloadpad [open\|close\|dump\|off\|select <n>\|up\|down\|left\|right\|a [n]]` | drives the phone home screen with a virtual gamepad. `dump` (the default) logs the icon grid, `off` removes the pad |

## Next

- [Troubleshooting Sideload apps](/mods/sideload/guides/troubleshooting/)
- [CSS and layout reference](/mods/sideload/guides/css-and-layout/)

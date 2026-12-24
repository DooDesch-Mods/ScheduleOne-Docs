---
title: "Troubleshooting Sideload apps"
description: "Match what you see in your Sideload app to its cause and fix."
sidebar:
  order: 15
---
Read `MelonLoader/Latest.log` first. Then find your symptom below.

## The app does not show up

### No icon on the phone

The log should say `app registered: <id>`. If it does not, `Apps.Register` never ran, usually because your mod threw earlier. If it does, look for `spawned on the phone`.

### The page is blank and the log says `index.html not found in bundle or override`

The `LogicalName` in your csproj does not match the `bundlePrefix` you passed to `Apps.Register`. The two must agree exactly.

### No page builds and the log says `runtime dependency not found in UserLibs or next to the mod`

Sideload 1.10.0 or older needs separate library DLLs, and one is missing. [Update Sideload](/mods/sideload/guides/installation/).

### `app.Open()` does nothing and the log says `open: '<id>' is not on a phone`

The phone is built when the save loads. `Open()` from the main menu or from mod init has nothing to open.

### An iconless app cannot be reached

`NoIcon()` removes the only way in that Sideload provides. Call `Show()` or `Open()` from your own code.

### A page refuses to render and says it is too large

The page has over 20000 elements or 200 nesting levels. Usually a loop builds nodes without clearing the old ones.

### The game freezes when the app opens

Sideload 1.37 and older freeze on `await fetch(...)`. Update to 1.38 or newer, or use `.then()` and `.catch()`.

### Editing a file changes nothing

Hot reload needs the debug build, and the `Mods/<appId>/` folder must exist before the game starts. If you rebuilt your DLL and still see the old page, delete a leftover `Mods/<appId>/` folder. See [Hot reload](/mods/sideload/guides/dev-loop-and-testing/#hot-reload).

## The layout is wrong

### Everything stacks vertically

Every box is a flex column. Add `flex-direction: row`.

### A list will not scroll and pushes everything off screen

Add `min-height: 0` next to its `flex: 1`.

### A rule does nothing

Search the log for your app id. Sideload lists every property, value, selector and event listener it cannot use. Then check the [CSS and layout reference](/mods/sideload/guides/css-and-layout/).

### A `:hover` rule that changes size does nothing

State rules can change colors, not sizes.

### A child's square corner draws over its parent's rounded one

`overflow: hidden` cuts a rectangle, not the radius. Give the child the same radius, or inset it.

### Nothing scrolls sideways

There is no horizontal scrolling. Move the strip with a `transform` inside an `overflow: hidden` box.

### A character renders as an empty box

The game's fonts carry Latin text only. Write the word, use three full stops instead of `…`, or [ship a font](/mods/sideload/guides/css-and-layout/#fonts) that has the character.

### The list jumps to the bottom while the player reads further up

`scrollToEnd()` runs on every render. Call it only when the content grew.

### Turning the phone lands on the wrong pane

`@media` cannot decide which pane to show. Listen for `orientationchange` and pick it in your script.

### A page in my own panel is cut off after the panel moved

Move an element inside the page instead of the panel. See [Follow a world object](/mods/sideload/guides/surfaces/#follow-a-world-object).

## Clicks, drags and keys

### A click never arrives

Check three things. A `position: fixed` box may lie on top. An element with `pointer-events: none` takes no clicks. In your own panel, the canvas needs a `GraphicRaycaster` and the cursor must be free.

### A map does not pan, the list underneath scrolls instead

Call `e.preventDefault()` in the `drag` or `wheel` handler. Without it the list keeps the gesture.

### The pan hitches

The page rebuilds every frame. Write `transform` instead of `left` and `top`. See [Repaint or rebuild](/mods/sideload/guides/javascript-dom-and-events/#repaint-or-rebuild).

### The app cannot be closed with right-click

Your `back` handler takes the event every time. Call `preventDefault()` only when there is something to go back to.

### Typing in the app moves the player

No field has the caret, so every letter is a game key. Put `data-typing` on the input. If it is there, the field is not visible in the current layout.

### The caret will not stay in the box

The player clicked another control, or a game screen is open. `data-typing` never takes the caret from either.

### A key claimed with `OnKey` never fires

- The key was refused. The log says `[Sideload] '<app>' asked for the key ...`.
- The app on screen owns that key.
- The player is at a station, in a shop or in the console. No app gets keys there.
- Sideload is older than 1.10. `AppHandle.CanClaimKeys` tells you.

### Escape needs two presses

Update to Sideload 1.10 or newer.

## Data

### `s1.call` returns an empty string

No handler is registered under that name (the log has a warning), or the handler threw (the log has the exception).

### `fetch` fails

Your mod did not allow the host. The error names the `AllowHost` call that is missing.

## Getting help

Attach `MelonLoader/Latest.log` to your report at [support.doodesch.de/sideload](https://support.doodesch.de/sideload). For a layout problem add a screenshot.

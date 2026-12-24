---
title: Render a page in your own panel
description: Mount an HTML page outside the phone, in a menu, on a machine panel or above a world object.
sidebar:
  order: 5
---

Draw an HTML page anywhere outside the phone: a menu column, a machine panel, a label above an object. `Surfaces.Mount` takes a `RectTransform` and renders your page into it. CSS, JavaScript and `s1.call` / `s1.on` work as in a phone app.

**You need:** Sideload 1.13+, a bundle with `LogicalName` resources (see [Build your first app](/mods/sideload/guides/your-first-app/)), and references to `UnityEngine.CoreModule`, `UnityEngine.UIModule` and `UnityEngine.UI`.

A surface has no icon, badge, notification or rotation. For those, register an app.

## Steps

1. Create a canvas with a panel, and mount the page into the panel.

   ```csharp
   using Sideload.Api;
   using UnityEngine;
   using UnityEngine.UI;

   internal static class MachinePanel
   {
       private const string Id = "mymod-machine";
       private static GameObject _root;
       private static SurfaceHandle _page;

       internal static void Show()
       {
           if (Surfaces.IsMounted(Id)) return;
           Hide();

           _root = new GameObject("MyMod_MachinePanel");

           var canvas = _root.AddComponent<Canvas>();
           canvas.renderMode = RenderMode.ScreenSpaceOverlay;
           canvas.sortingOrder = 100;
           _root.AddComponent<CanvasScaler>();
           _root.AddComponent<GraphicRaycaster>();   // only for pages the player clicks

           var panel = new GameObject("panel").AddComponent<RectTransform>();
           panel.SetParent(_root.transform, false);
           panel.sizeDelta = new Vector2(600f, 400f);   // centered, 600 x 400

           _page = Surfaces.Mount(panel, Id, "MyMod.Assets.machine")
               .OnCall("machine.state", _ => "running");
       }

       internal static void Hide()
       {
           Surfaces.Unmount(Id);
           if (_root != null) UnityEngine.Object.Destroy(_root);
           _root = null;
       }
   }
   ```

   | Argument | Meaning |
   |---|---|
   | `hostRect` | Your `RectTransform`. Its type is `object` so that the shim needs no Unity reference. |
   | `id` | Unique across apps and surfaces. Mounting the same id again replaces the old surface. |
   | `bundlePrefix` | The `LogicalName` prefix of your web files. |
   | `designShortSide` | Default 0. See step 2. |
   | `hostAssembly` | The assembly with the bundle. Defaults to the caller's. |

   `Mount` returns a `SurfaceHandle` with `OnCall`, `Emit`, `AllowHost`, `Image` (1.32+) and `Unmount`.

2. Choose `designShortSide`.
   - `0`: one CSS pixel is one canvas unit. Use it for a panel with a fixed size.
   - A number such as `400`: the panel's short side is always that many CSS pixels, and the page scales with the panel. Use `400` to reuse a phone app's stylesheet.

3. Mount again after a scene load. A surface ends when its `RectTransform` is destroyed. `Surfaces.IsMounted(id)` is false from then on, so the check in `Show` is enough.

4. Handle a missing or old Sideload. `Surfaces.Available` is false there, and `Mount` returns a handle whose calls do nothing. Unlike `Apps.Register`, a mount is not queued, so do not mount in `OnInitializeMelon`.

A panel the player clicks also needs a free cursor. Sideload does not unlock the cursor or stop the player from moving; your mod does.

## Follow a world object

To pin UI to an object in the world, cover the whole screen with one surface and move an element inside the page.

Do not move the mounted `RectTransform` itself. The page is clipped to where the panel was when it was last laid out, and moving the panel does not lay it out again. The contents get cut off as soon as the panel leaves that spot.

1. Mount one transparent page over the full screen. Leave out the `GraphicRaycaster` if nobody clicks it.

   ```csharp
   using System.Globalization;
   using Sideload.Api;
   using UnityEngine;

   internal static class WorldLabel
   {
       private const string Id = "mymod-label";
       private static GameObject _root;
       private static SurfaceHandle _page;
       private static string _last;

       internal static void Show()
       {
           if (Surfaces.IsMounted(Id)) return;
           if (_root != null) UnityEngine.Object.Destroy(_root);

           _root = new GameObject("MyMod_WorldLabel");
           var canvas = _root.AddComponent<Canvas>();
           canvas.renderMode = RenderMode.ScreenSpaceOverlay;

           var screen = new GameObject("screen").AddComponent<RectTransform>();
           screen.SetParent(_root.transform, false);
           screen.anchorMin = Vector2.zero;
           screen.anchorMax = Vector2.one;
           screen.offsetMin = Vector2.zero;
           screen.offsetMax = Vector2.zero;

           _last = null;
           _page = Surfaces.Mount(screen, Id, "MyMod.Assets.label");
       }

       // Call from OnLateUpdate, after the camera has moved.
       internal static void Follow(Transform target)
       {
           Camera camera = Camera.main;
           if (_page == null || camera == null || target == null) return;

           Vector3 p = camera.WorldToScreenPoint(target.position + Vector3.up * 0.5f);

           // z < 0 is behind the camera. Unity counts y from the bottom, the page from the top.
           string at = p.z < 0f
               ? "hide"
               : string.Format(CultureInfo.InvariantCulture, "{0:0.0},{1:0.0}", p.x, Screen.height - p.y);

           if (at == _last) return;
           _last = at;
           _page.Emit("label.at", at);
       }
   }
   ```

2. Give the label a fixed width in the page, and start it off screen.

   ```html
   <link rel="stylesheet" href="app.css">
   <div class="label" id="label">Mixing station</div>
   <script src="app.js"></script>
   ```

   ```css
   body { height: 100%; font-family: game-ui; color: #ECEDF1; }

   .label {
     position: absolute; left: 0; top: 0;
     width: 200px; height: 36px;
     justify-content: center;
     text-align: center;
     border-radius: 8px;
     background: #14161C;
     transform: translate(-1000px, 0px);
   }
   ```

3. Move it with `transform`. That repaints one box and never lays the page out again.

   ```js
   const label = document.getElementById('label');

   s1.on('label.at', (at) => {
     if (at === 'hide') { label.style.transform = 'translate(-1000px, 0px)'; return; }
     const [x, y] = at.split(',').map(Number);
     label.style.transform = 'translate(' + (x - 100) + 'px, ' + (y - 36) + 'px)';
   });
   ```

   `100` is half the label's width and `36` its height, so the label sits centered above the point. Percentages do not work in `translate`.

`designShortSide` stays 0 here, so one CSS pixel is one screen pixel and the numbers from `WorldToScreenPoint` fit without scaling. For several objects, send one string with all positions and keep one element per object.

## Check it works

`MelonLoader/Latest.log` says `surface mounted: <id> from <your mod>`, and `Surfaces.IsMounted(id)` returns true.

| What you see | Cause |
|---|---|
| `the mount target is not a live RectTransform` in the log | You passed a `Transform` or a `GameObject`, or the panel is already destroyed. |
| Nothing draws and there is no log line | Sideload is missing or older than 1.13. Check `Surfaces.Available`. |
| The page draws but ignores clicks | The canvas has no `GraphicRaycaster`, or the cursor is locked. |
| Contents are cut off after the panel moved | See [Follow a world object](#follow-a-world-object). |

![A Sideload page mounted on a 600x400 panel over the game, drawn by the sideloadsurface 600 400 command](/img/guides/sideload/surface-panel.webp)

## Next

- [Call C# from the page and back](/mods/sideload/guides/the-bridge/)
- [CSS and layout reference](/mods/sideload/guides/css-and-layout/)
- [API reference](/mods/sideload/api/)

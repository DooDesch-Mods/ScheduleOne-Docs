---
title: "Clip and scroll content"
description: "Cut a box's contents at its edge, pan a map inside a window, and scroll a list."
sidebar:
  order: 12
---
Use `overflow: hidden` to cut a box's contents off at its edge. Use `overflow-y: auto` to scroll a list.

| Value | What it does |
|---|---|
| `visible` | The default. Clips nothing. |
| `hidden`, `clip` | Cuts the contents at the box's edge. |
| `auto` | Cuts, and scrolls vertically once the content is taller than the box. |
| `scroll` on `overflow-y` | Like `auto`, with a scroll bar that is always visible. |

Either axis clips both: `overflow-x: hidden` also cuts at the bottom edge.

## Scroll a list

```css
.list { flex: 1; min-height: 0; overflow-y: auto; }
```

`min-height: 0` is required in a column. Without it the list grows to fit all its rows and never scrolls.

- A page taller than the screen scrolls on its own.
- `scrollbar-width: none` hides the bar, `thin` makes it narrower, and `scrollbar-color` colors it.
- A wheel notch glides to its target. For a map or anything that follows the pointer, turn that off:

  ```css
  .map { overflow: auto; -s1-scroll: instant; }
  ```

## Pan a map inside a window

1. Make the viewport clip and the inner box absolute:

   ```css
   .viewport { flex: 1; min-height: 0; overflow: hidden; position: relative; }
   .world    { position: absolute; width: 2000px; height: 2000px; }
   ```

2. Move the inner box with `transform`:

   ```js
   world.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + zoom + ')';
   ```

`transform` repaints one box. `left` and `top` rebuild the whole page - see [Repaint or rebuild](/mods/sideload/guides/javascript-dom-and-events/#repaint-or-rebuild).

## Limits

- **No horizontal scroll area.** `overflow-x: auto` and `scroll` do not scroll. Move a sideways strip with a `transform` inside an `overflow: hidden` box.
- **The clip is a rectangle.** A rounded box does not cut its children to the radius. Give the child the same radius, or inset it.
- **Keep scrolling lists out of panned or zoomed boxes.** A scroll area clips where the layout put it, not where a `transform` moved it.
- **You cannot read or set the scroll offset.** `el.scrollToEnd()` is the only scroll method. Sideload keeps the offset when the page rebuilds.
- **`position: fixed` is not clipped by its parents.** A dialog written inside a scrolling list still covers the screen.

## Next

- [CSS and layout reference](/mods/sideload/guides/css-and-layout/)
- [Troubleshooting Sideload apps](/mods/sideload/guides/troubleshooting/)

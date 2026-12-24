---
title: "CSS and layout reference"
description: "Look up which CSS properties, units, selectors and layout rules the Sideload engine supports."
sidebar:
  order: 10
---
Look up what CSS works in a Sideload page. The engine drops a declaration it cannot use and names it in the log, once per app. The rest of the rule still applies.

Design for **733 x 400 CSS pixels in landscape** and **400 x 733 in portrait**. The short side of the phone is always 400 CSS pixels.

## Rules that differ from a browser

1. **Every box is a flex column.** Write `flex-direction: row` for a row. There is no block flow, no text flow between boxes and no margin collapsing.
2. **`width` includes padding and border.** `box-sizing` is always `border-box`.
3. **Children shrink only in a box that says `display: flex`** (or `flex-direction`, `flex-wrap`, `flex-flow`). In any other box they overflow.
4. **There are no browser defaults.** An `<h1>` is not big and a `<p>` has no spacing, unless you [turn them on](#browser-defaults).
5. **`1rem` is 15px**, and so is the default font size.

## A list that will not scroll

Add `min-height: 0` to a `flex: 1` list. Without it the list grows to fit all its rows and never scrolls.

```css
.list {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
```

## Supported

**Box:** `display` (`flex`, `inline-flex`, `block`, `inline-block`, `grid`, `list-item`, `none`), `width`, `height`,
`min-width`, `min-height`, `max-width`, `max-height`, `padding`, `margin` including `auto`, `border`, `border-width`,
`border-color`, `border-radius` and every per-side and per-corner longhand, `position`
(`static`, `relative`, `absolute`, `fixed`), `top`, `right`, `bottom`, `left`, `inset`, `overflow`, `opacity`, `z-index`,
`object-fit` (`contain`, `fill`, `scale-down`).

- `position: fixed` is measured against the whole screen, drawn over everything and takes the pointer. Use it for dialogs.
- `z-index` needs a positioned box and orders siblings inside one parent. It cannot lift a box out of its parent.

**Flex:** `flex`, `flex-grow`, `flex-shrink`, `flex-basis`, `flex-direction`, `flex-wrap`, `flex-flow`,
`justify-content`, `align-items` (including `baseline`), `align-self`, `align-content`, `gap`, `row-gap`, `column-gap`.

**Grid:** `grid-template-columns`, `grid-template-rows`, `grid-auto-columns`, `grid-auto-rows`, `grid-column`, `grid-row`
and their `-start`/`-end` longhands, `justify-items`, `justify-self`, `place-items`, `place-self`. Tracks take `fr`,
`repeat()` with `auto-fill` and `auto-fit`, `minmax()`, `min-content` and `max-content`. Place items by number or `span`.

**Paint:** `background`, `background-color`, `background-image` with `linear-gradient()`, `box-shadow`, `color`, `outline`
with its longhands, `accent-color`.

- `linear-gradient()` takes two color stops and an optional leading angle.
- `box-shadow` draws the first visible outer shadow as `offset-x offset-y blur color`. Spread and `inset` are dropped.
- `dashed` and `dotted` borders draw solid.
- Colors: hex, `rgb()`, `hsl()`, `hwb()`, `oklch()`, `oklab()`, `lab()`, `lch()`, `color-mix()`, `currentColor` and all CSS color names.

**Text:** `font-family`, `font-size`, `font-weight`, `font-style`, `line-height`, `font`, `text-align`, `text-decoration`,
`text-transform`, `white-space` (`nowrap`, `pre`, `pre-wrap`), `text-overflow: ellipsis`, `letter-spacing`, `word-break`,
`overflow-wrap`, `vertical-align`, `tab-size`.

- For columns that line up, use `font-family: monospace` with `white-space: pre`. Add `-s1-mono-advance: 7px` to force every character to the same width.
- `white-space: pre` also keeps a block of colored spans on one line. Without it, a box that holds only spans stacks them.

**Lists:** `list-style-type` takes `disc`, `circle`, `square`, `decimal` and `none`. `start` on an `<ol>` sets the first number.

**Interaction:** `pointer-events: none` lets the pointer through. `touch-action: none` keeps a drag from scrolling the list underneath.

**Text fields:** `caret-color` and `-s1-caret-width` style the cursor. `data-ghost="rest"` on the field shows the rest of a suggestion behind the caret, colored by `-s1-ghost-color`.

**Scrolling:** `scrollbar-width`, `scrollbar-color`, `-s1-scroll: instant`. See [Clip and scroll content](/mods/sideload/guides/clipping-and-scrolling/).

**Motion:** `transform` with `translate`, `scale` and `rotate`, `transform-origin`, `transition`. Transitions run on colors, `opacity` and `transform`, all with the same duration. Percentages in `translate` count as 0.

**Values and rules:** custom properties and `var()`, `!important`, `inherit`, `calc()`, `min()`, `max()`, `clamp()`, nesting, `@media`, `@supports`, `@layer`, `@property`, `@font-face`.

**Units:** `px`, `%`, `em`, `rem`, `lh`, `rlh`, `ch`, `vh`, `vw`, `vmin`, `vmax` (`svh`/`lvh`/`dvh` read as `vh`), `pt`, `pc`, `cm`, `mm`, `in`.

**Media queries** are answered for the real screen, so `(min-width: 640px)` is landscape on the phone. A query that no orientation can match is reported.

## Not supported - say so rather than trying

`float`, `animation`, `visibility`, `background-size`, `background-position`, `background-repeat`,
`background-image: url()`, `filter`, `backdrop-filter`, `text-indent`, `resize`, `font-variant-numeric`, `position: sticky`,
`display: inline`, `display: table`, `grid-auto-flow: column`, `align-content: stretch`, `text-align: justify`.

- `grid-template-areas`, named grid lines and `subgrid` place nothing.
- `@keyframes` and `@import` are skipped.
- `skew`, `matrix` and 3D functions in `transform` do nothing.
- `cursor`, `user-select`, `will-change` and font smoothing hints are accepted, do nothing and are not reported.

For a picture, use `<img>` instead of `background-image: url()`. See [Show images](/mods/sideload/guides/phone-integration/#show-images).

## Selectors

Type, class, id, attribute, descendant, child, sibling, `:not`, `:nth-child` and the rest of the usual CSS selectors work.

- **State pseudo-classes work only on the last part of a selector.** `:hover`, `:active`, `:focus`, `:focus-visible`, `:focus-within` and `:disabled`. In `.card:hover .title` the hover part is ignored and the rule always applies.
- **State rules repaint, they do not lay out.** `:hover` can change colors, but not `width`, `padding` or `display`.
- **Pseudo-elements:** `::before` and `::after` with `content`, and `::placeholder`. Write two colons.

## Fonts

| Name | Look |
|---|---|
| `game-ui` | Open Sans, the default. Also what `sans-serif` and `system-ui` give you |
| `game-hand`, `game-comic`, `game-pixel`, `game-segment` | The game's other faces |
| `monospace` | A monospaced font from the player's machine, Consolas first |

Ship your own TTF or OTF file in the bundle (1.34+). WOFF and remote fonts are not loaded.

```css
@font-face { font-family: Archivo; src: url(fonts/archivo-400.ttf); }
@font-face { font-family: Archivo; src: url(fonts/archivo-700.ttf); font-weight: 700; }
h1 { font-family: Archivo, game-ui; font-weight: 700; }
```

The game's fonts carry Latin text only. Arrows, checkmarks and `…` draw as empty boxes there. Write the word, use three full stops, or ship a font that has the character.

## Browser defaults

Add this to `index.html` to get heading sizes, paragraph spacing, list indents, bold, italic and monospace for `code` and `pre` (1.30+). Every rule you write beats them.

```html
<meta name="sideload" content="web-defaults">
```

## Using a build tool

[`@doodesch/sideload-vite`](https://www.npmjs.com/package/@doodesch/sideload-vite) rewrites web CSS into what this engine reads, which matters most for Tailwind:

| Stylesheet | Declarations that never arrive |
|---|---|
| The 14 shipped Sideload apps | 0.1 percent |
| React 19 and Tailwind v4, through the Vite plugin | 1.9 percent |
| A Tailwind v3 build, raw | 8.2 percent |
| A Tailwind v4 build, raw | 12.7 percent |

See [Build your first app](/mods/sideload/guides/your-first-app/) for the setup.

## Next

- [JavaScript, DOM and events reference](/mods/sideload/guides/javascript-dom-and-events/)
- [Clip and scroll content](/mods/sideload/guides/clipping-and-scrolling/)
- [Troubleshooting Sideload apps](/mods/sideload/guides/troubleshooting/)

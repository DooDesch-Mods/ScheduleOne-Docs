---
title: "JavaScript, DOM and events reference"
description: "Look up the script engine, globals, DOM members and events available to a Sideload page."
sidebar:
  order: 11
---
Look up what JavaScript a Sideload page can use. The page runs on the Jint engine, not in a browser.

## The language

ES2015 through ES2024: classes with `#private` fields, optional chaining, destructuring, generators, `async`/`await`. There is no module loader, so `import` needs a build tool. `await` on a pending promise needs Sideload 1.38+; older versions freeze the game on it.

## Globals

`document`, `s1`, `s1api`, `console`, `fetch`, `Promise`, `FormData`, `Event`, `CustomEvent`, `t`, `navigator`,
`setTimeout`, `setInterval`, `clearTimeout`, `clearInterval`, `requestAnimationFrame`, `cancelAnimationFrame`,
`devicePixelRatio`, `innerWidth`, `innerHeight`, `addEventListener`, `removeEventListener`, `localStorage`,
`sessionStorage`, and `window`, `self` and `globalThis`, which are all three the global object itself.

- `localStorage` and `sessionStorage` use the same store as `s1.storage`.
- `s1api` reads the game's data. See [Read game data with S1API](/mods/sideload/guides/the-bridge/#read-game-data-with-s1api).
- `t("English text", ...args)` translates. See [Translate your page](/mods/sideload/guides/the-bridge/#translate-your-page).
- `navigator` holds only `language`, `languages`, `userAgent` and `onLine`.
- There is no file access, no `location`, no `matchMedia` and no `getComputedStyle`.

An element has
under seventy members against a browser's three hundred. `dataset`, `scrollTop`, `offsetWidth`,
`insertAdjacentHTML`, `append` and `prepend` are among the ones missing. Setting or calling a missing member fails without a useful error, so check the list below first.

## Engine limits

- **250 ms per handler, 5 s for the page load.** The engine stops a slower script and logs the error with `file:line`.
- **20000 elements and 200 nesting levels.** A larger page is refused.
- **One script engine per page.** A reload starts JS state and listeners over.
- Scripts and timers run on the Unity main thread.

## document

```js
document.getElementById('entry')
document.querySelector('.thread.on')      document.querySelectorAll('.bubble')
document.createElement('div')             document.createTextNode('text')
document.body   document.head   document.documentElement   document.activeElement   document.title
document.addEventListener('back', fn)
```

## element

| Group | Members |
|---|---|
| Content | `textContent`, `innerHTML`, `outerHTML`, `value`, `valueAsNumber`, `options`, `selectedIndex`, `selectedOptions` |
| Attributes | `id`, `className`, `tagName`, `tabIndex`, `htmlFor`, `readOnly`, `getAttribute`, `setAttribute`, `hasAttribute`, `removeAttribute` |
| Classes | `classList.add`, `remove`, `toggle(name, force)`, `contains`, `length` |
| Style | `style.anyProperty`, `style.cssText`, `style.setProperty`, `removeProperty`, `getPropertyValue` |
| Tree | `appendChild`, `insertBefore`, `replaceChild`, `removeChild`, `remove`, `replaceChildren()`, `cloneNode`, `contains` |
| Navigation | `parentNode`, `parentElement`, `children`, `childNodes`, `childElementCount`, `firstChild`, `lastChild`, `nextSibling`, `previousSibling` and the `...ElementChild` / `...ElementSibling` forms |
| Search | `querySelector`, `querySelectorAll`, `matches`, `closest` |
| Events | `addEventListener`, `removeEventListener`, `dispatchEvent`, `onclick` and the other `on...` handlers, `click()` |
| Geometry | `getBoundingClientRect()`, `rect()` |
| Focus and scroll | `focus()`, `blur()`, `scrollToEnd()` |

- **`replaceChildren()` takes no arguments.** It clears the element. Append the new children yourself.
- **`classList.add` and `remove` take one name per call.**
- **`rect()` returns `{ x, y, width, height }`** in CSS pixels from the page's top left. `getBoundingClientRect()` adds `top`, `left`, `right` and `bottom`. Both show the last render, so a box created in the current handler reads as zeroes.
- **`focus()` works on `input` and `textarea`**, also before the field is on screen. To keep the caret in a box, use `data-typing` - see [Handle keys and typing](/mods/sideload/guides/keys-and-typing/).
- **`scrollToEnd()` exists only here**, not in a browser. Call it when the content grew, not on every render.

Sideload merges all changes of a frame into one rebuild. You never call a render function.

## Repaint or rebuild

A rebuild costs about **0.5 ms per box**, so a 200-box page takes about 100 ms. That is fine for a click and a hitch when it happens every frame.

Writing one of these properties from script repaints a single box instead:

```
transform
background   background-color   background-image
border-color and the four per-side colors
border-radius and the four per-corner longhands
box-shadow
outline and its longhands
```

Changing only the text of an element does not rebuild the page either (1.31+). Everything else rebuilds, including `cssText`, `color` and `opacity`.

For anything that moves every frame (pan, zoom, slide-in), write `transform`:

```js
// hitches: left is a layout property, so every frame rebuilds the page
world.style.left = x + 'px';

// does not: one box, repainted
world.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + zoom + ')';
```

To place many boxes at once, write the attribute once per box instead of two `style` properties. Each `style` write parses the element's styles again.

```js
el.setAttribute('style', 'left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px');
```

## Events

These types are delivered. A listener on any other type, such as `keyup`, never runs, and the log names it.

| Event | Raised when | Carries |
|---|---|---|
| `click`, `dblclick` | the left button clicks the element, twice within half a second for `dblclick` | the position, `button`, `detail` |
| `contextmenu` | the right button clicks the element; `back` fires too | the position |
| `mousedown`, `mouseup`, `pointerdown`, `pointerup`, `pointercancel` | a button goes down or up | the position, `button`, `buttons` |
| `mouseenter`, `mouseleave`, `mouseover`, `mouseout`, and the `pointer...` forms | the pointer arrives or leaves | the position |
| `mousemove`, `pointermove` | the pointer moves | the position |
| `gotpointercapture`, `lostpointercapture` | a capture starts or ends | `pointerId` |
| `dragstart`, `drag`, `dragend` | the player drags the element | the position, `deltaX`, `deltaY` |
| `wheel` | a wheel notch over the element | `wheelDelta` |
| `input` | a control's value changed | `value` |
| `change` | the player finished: the caret left a changed text field, a range was released, a checkbox, radio, select or color was picked | `value` |
| `keydown` | Enter in a single-line field, plus every key named in `data-keys` | `key`, `ctrlKey`, `shiftKey`, `altKey`, `repeat`, `hasSelection` |
| `focus`, `blur`, `focusin`, `focusout` | a text field gets or loses the caret | - |
| `back` | right-click or Escape, on `document` | `source` |
| `orientationchange` | the phone turned, on `document` | `value` |
| `languagechange` | the player changed the language, on `window` | - |

- Every event also has `type`, `target`, `currentTarget`, `preventDefault()`, `defaultPrevented`, `stopPropagation()` and `stopImmediatePropagation()`.
- Events bubble to `document`, except `mouseenter`, `mouseleave`, `pointerenter`, `pointerleave`, `focus` and `blur`. `addEventListener(type, fn, true)` listens on the way down.
- `el.setPointerCapture(e.pointerId)` keeps the moves on one element until the button is released.
- `keydown` never reaches a page without a focused field. See [Handle keys and typing](/mods/sideload/guides/keys-and-typing/).

**What the pointer can hit:** controls (`button`, `a`, `input`, `textarea`, `label`, `select`), elements with a pointer, mouse, click, drag or wheel listener, elements with a state rule such as `:hover`, and every `position: fixed` box. The pointer passes through everything else.

## Where the pointer landed

`e.offsetX` / `e.offsetY` are CSS pixels from the element's top left. `e.normX` / `e.normY` are the same point as a 0..1 fraction of its size, which survives resizing and turning the phone. `e.clientX` / `e.clientY` count from the page's top left.

```js
map.addEventListener('click', (e) => {
  const worldX = e.normX * WORLD_WIDTH;
  const worldY = e.normY * WORLD_HEIGHT;
  s1.call('map.mark', worldX.toFixed(1) + ',' + worldY.toFixed(1));
});
```

## drag and wheel

A listener only watches. The list underneath keeps scrolling unless you claim the gesture with `e.preventDefault()`, or with `touch-action: none` in CSS for drags.

```js
let x = 0, y = 0, zoom = 1;

const apply = () => {
  world.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) scale(' + zoom + ')';
};

viewport.addEventListener('drag', (e) => {
  e.preventDefault();
  x += e.deltaX;
  y += e.deltaY;
  apply();
});

viewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom *= e.wheelDelta > 0 ? 0.9 : 1.1;
  apply();
});
```

- `e.deltaX` / `e.deltaY` are the movement since the previous event, in CSS pixels. They are zero on `dragstart` and `dragend`.
- `e.wheelDelta` is positive when the wheel turns toward the player, like a browser's `deltaY`.
- A drag you claimed does not raise a click when it ends.
- On Sideload older than 1.29, a drag listener always takes the gesture. The same goes for wheel listeners before 1.25.

## back: right-click and Escape

Right-click and Escape both mean back. Without a listener, back closes the app. Call `preventDefault()` to keep it open and step back inside your page:

```js
document.addEventListener('back', (e) => {
  if (s1.orientation !== 'portrait' || pane !== 'detail') return;   // let Sideload close the app
  e.preventDefault();
  showList();
});
```

Take the event only when there is something to go back to. In landscape a two-pane app shows both panes, so back must close it. `e.source` is `"rightClick"` or `"escape"`.

## orientationchange

`@media` moves boxes, but only your script knows which pane the player should land on after a turn. The event fires after the page is laid out in its new shape.

```js
document.addEventListener('orientationchange', (e) => {
  if (e.value === 'portrait') showDetail();
});
```

## console

`console.log`, `.info`, `.warn` and `.error` write to `MelonLoader/Latest.log` with your app id, and to an attached Chrome DevTools console.

## Patterns

Build an element in one expression:

```js
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = String(text);
  return node;
};
```

## Next

- [Handle keys and typing](/mods/sideload/guides/keys-and-typing/)
- [CSS and layout reference](/mods/sideload/guides/css-and-layout/)
- [Troubleshooting Sideload apps](/mods/sideload/guides/troubleshooting/)

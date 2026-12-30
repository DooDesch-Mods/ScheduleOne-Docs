---
title: Add your own parts to Marco's menu
description: Put a category of your own into Marco's Bodyshop, with prices, a live preview and co-op purchases.
sidebar:
  order: 1
---

Register a category, and your parts show up in Marco's menu next to the built-in ones.

**You need:** a MelonLoader mod project, a reference to `MarcosBodyshop.dll` (see [the API reference](/mods/marcosbodyshop/api/))
and the mods Marco's Bodyshop requires.

## Register a category

Register once, in `OnInitializeMelon` or when the world loads, and register the same things on every machine.
The host finds a purchase again by garage, category and entry id. `MySirens` stands for your own code.

```csharp
using MarcosBodyshop.Api;

BodyshopApi.RegisterCategory(new BodyshopCategory
{
    Id = "mymod.sirens",          // unique, lower case, with your mod's prefix
    Label = "Sirens",
    Icon = "wrench",
    Order = 1000,                 // built-in categories use 100 to 950
    Entries = vehicle => MySirens.All.Select(siren => new BodyshopEntry
    {
        Id = siren.Id,
        Label = siren.Name,
        Price = 200,
        Installed = car => MySirens.Fitted(car) == siren.Id,
        Preview = car => MySirens.Show(car, siren),
        EndPreview = car => MySirens.Hide(car),
        Apply = car => MySirens.Fit(car, siren.Id),
    }),
});
```

## What runs where

| Member | Runs on | What to do |
|---|---|---|
| `Preview`, `EndPreview` | The buyer's machine | Show and undo the look. Change no saved state. |
| `Apply` | The host | Make the change and sync it to the other players. Return `null`, or a reason to refund the buyer. |
| `Entries` | The buyer's machine and the host | Return the same entry ids on both. |

The price comes from the buyer's bank balance. `Apply` is your code, so saving and syncing your part is up to you.

## Change what is already there

- `BodyshopApi.Gate("paint", car => ...)` returns `null` to leave a category as it is, `""` to hide it for this
  vehicle, or a reason to show it locked.
- `BodyshopApi.RemoveCategory(id)` removes a category, built-in ones included.
- `PriceRule.UnlockOnce` with `Unlocked` charges only for the first purchase per vehicle.
- `Toggle = true` makes an entry a part that is fitted or removed.

Built-in category ids: `paint`, `paint2`, `looks`, `horn`, `engine`, `brakes`, `transmission`, `suspension`,
`stance`, `hydraulics`, `turbo`, `tyres`, `steering`, `weight`, `booster`.

## Add a garage of your own

Fill a `BodyshopGarage` with at least one `BodyshopBay`, call `BodyshopApi.RegisterGarage`, and open it with
`BodyshopApi.Open(id, out reason)` from your own dialogue choice, trigger or console command.

## Check it works

Start the game. The MelonLoader log shows `[Api] category 'mymod.sirens' registered.` Park a car in Marco's shop and
pick **Pimp my ride**: your category is in the menu.

## Next

- [Marco's Bodyshop API reference](/mods/marcosbodyshop/api/)
- [Chassis API reference](/mods/chassis/api/) for seats, sounds, paint and performance parts

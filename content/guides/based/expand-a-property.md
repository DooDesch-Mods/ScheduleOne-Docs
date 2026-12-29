---
title: Expand a property with your mod
description: Hand Based a plan for a property, and Ray sells it, a crew builds it and the journal tracks it.
sidebar:
  order: 20
  label: "For modders: expand a property"
---

Your mod brings the plan and the world of each stage. Based sells the permit and the builds through Ray, shows them in the project folder, sends a crew night by night, keeps the journal and saves it all.

It works for a property your mod adds, and for a property of the game that Based does not expand itself.

![The pergola on the finished terrace at Hyland Manor](/img/guides/based/property-plan-pergola.webp)
![The plan in the project folder](/img/guides/based/property-plan-folder.webp)

**You need:** Based 1.12.0+ (`BasedApi.Version` 3 or higher) and [MapExpansions](/mods/mapexpansions/), which holds the world states.

## Steps

1. Start from the example mod [`ManorTerrace`](https://github.com/DooDesch-Mods/ScheduleOne-Based/tree/main/Examples/ManorTerrace). It adds a garden terrace and a pergola to Hyland Manor.
2. Reference `Based.dll` and `MapExpansions.dll` from your `Mods` folder with `<Private>false</Private>`.
3. Declare both mods:

   ```csharp
   [assembly: MelonAdditionalDependencies("Based", "MapExpansions")]
   ```

4. Register in `OnInitializeMelon`, the MapExpansions expansion first. A plan registered later is refused.

   ```csharp
   public override void OnInitializeMelon()
   {
       MapExpansionsApi.Register(GarageWorld.Create());
       BasedApi.Properties.Register(new PropertyPlan("yourname.garage", "yourgarage", "Harbor Garage")
       {
           PermitPrice = 1_000,
           Expansion = "yourname_garage",
           Marker = new Vector3(10f, 0f, 20f),
           Existing = { PlanRect.Existing(0f, 0f, 8f, 6f, "Garage") },
           Builds =
           {
               new PropertyBuild("back-room", "Back room", 4_000, 3)
               {
                   Phases =
                   {
                       new PropertyPhase("Opening the wall", 1, "breach") { Sound = PhaseSound.Breach },
                       new PropertyPhase("Walls and roof", 2, "shell") { OpenToRain = true }
                   },
                   DoneState = "complete",
                   Drawing = { PlanRect.New(8f, 0f, 13f, 6f, "Back room"), PlanRect.Opening(7.9f, 2f, 8.1f, 4f) },
                   KeepClear = { new Bounds(new Vector3(7.5f, 1.5f, 3f), new Vector3(1f, 3f, 2f)) },
                   Staff = 2
               }
           }
       });
   }
   ```

## Check it works

- `Register` returns `true`. It returns `false` for a plan that comes too late.
- The log has no line `Property plan yourname.garage from YourMod refused: ...`. That line names the mistake in the plan. The property then works as if there were no plan.
- Ray sells the permit once you own the property.

## Plan fields

| Field | Meaning |
|---|---|
| `Id` | Saved with every build, so never change it. Put your name in front: `yourname.garage`. |
| `PropertyCode` | The game's code of the property. One plan per property; the first one registered wins, and Based's own expansions always win. |
| `Name` | The property's name as players know it. |
| `PermitPrice` | Dollars for the permit, sold before any build. |
| `Expansion` | Id of your MapExpansions expansion. A build can name its own. |
| `VendorLine` | What Ray says when he hands over the plan. |
| `Marker` | Where the journal marks the site, usually the door. |
| `Existing` | The property as it stands, for the drawing. |
| `Builds` | One to six. |

## Build fields

| Field | Meaning |
|---|---|
| `Id`, `Name`, `Price`, `Nights` | The id is saved, so never change it. 1 to 30 nights. |
| `Requires` | Builds of this plan that must be finished first. |
| `Phases` | The stages: from which night on which world state stands. A build without phases has no journal page. |
| `OrderDayState` | A state for the day of the order, before the first night. |
| `DoneState` | The state of the finished build. |
| `Drawing` | At least one `PlanRect.New`, and a `PlanRect.Opening` for every wall you open. |
| `KeepClear` | Boxes that must hold no placed object from the order on. The work waits while something stands there, or the player pays the crew to move it. |
| `Staff`, `StaffSpots` | Employees the build adds to the property's limit, and where they wait. |
| `Floor` | Height of the new floor, where the crew leaves its trash. |
| `Notes`, `Done`, `PurchaseLine` | Texts in the folder, and what Ray writes after the order. |
| `Photo` | A PNG of 512 x 320 for the folder. Based draws a blueprint from `Drawing` without it. |

The drawing knows only rectangles along the world's X and Z axes.

### World states

Builds that switch the same expansion have to require each other in a line, and each later state holds everything the
earlier ones built. In the example `pergola` requires `terrace`, and its states contain the terrace too. Builds that do
not depend on each other get an expansion each.

Keep a `PropertyExtensionDefinition` identical from the state that first has it on. Then the things players placed on it
stay where they are when the next build starts.

### The crew

Three workers build for all other mods: a foreman, who takes tips, a carpenter and a fitter. Give a phase `Crew` spots
and they stand there from eight to six; a worker with two spots walks between them. Carpenter and fitter hammer when
`Work` lies within 0.8 m of them and 0.6 to 1.2 m above the floor. When builds run at several properties at once, the crew
works at the one ordered first.

Spots have to be on floor NPCs can walk on in that phase. Nobody comes when a phase has no spots.

## React to a build

```csharp
BasedApi.Properties.BuildChanged += build =>
{
    if (build.PlanId == "yourname.garage" && build.BuildId == "back-room" && (build.Phase >= 1 || build.Stage == BuildStage.Finished)) OpenMyWall();
};
```

It is raised for every player when a build reaches a new stage or phase and its world stands, and once for each ordered
build after a save was loaded. `Phase` is 0 again once the build is finished, so the example checks `Stage` as well.
`BasedApi.Properties.StateOf(planId, buildId)` returns the same record at any time.

Use it for what your mod put up itself, such as walls or navigation barriers fixed to the old room.

## Translations

Write the texts of a plan in English. Based looks each of them up in your mod's embedded resources named
`<anything>.l10n.<code>.json` (`de`, `es`, `fr`, `it`, `ja`, `pt`, `zh`):

```json
{ "Back room": "Hinterzimmer", "Opening the wall": "Wand öffnen" }
```

Texts have at most 200 characters, no line breaks and no braces.

## Good to know

- **Co-op:** every player needs your mod. Builds are only for sale when the host has the plan.
- **Your mod is missing:** paid builds stay in the save and pause. They go on once your mod is back. The new floor is gone
  for that time, so things players placed on it are lost if they save without your mod.
- **Your property is missing:** the same. Based looks for the property right before the game loads the properties, so
  create it by then. Things placed in a new room can be lost when the property comes later.
- **A world state fails:** Based turns saving off to protect the save, and the message names your mod.
- Not possible yet: a vendor other than Ray, hidden builds, stories, several plans for one property, and additions to the
  properties Based expands itself.

## Next

- [Based API reference](/mods/based/api/)
- [Call another mod's API](/using-a-mod-api/)

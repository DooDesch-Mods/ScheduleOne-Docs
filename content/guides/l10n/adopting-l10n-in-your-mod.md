---
title: "Translate your mod"
description: "Wrap your mod's player-facing strings with L10n so players can translate them."
sidebar:
  order: 1
---
Copy one file into your mod and wrap your player-facing strings. Players can then translate every line.

**You need:** a MelonLoader mod project (IL2CPP net6 or Mono netstandard2.1).

## Steps

1. Copy [`L10n.cs`](https://github.com/DooDesch-Mods/ScheduleOne-L10n/blob/main/L10n.cs) into your project. It needs only `MelonLoader` and `UnityEngine.CoreModule`. The class is `internal`, so several mods can each carry a copy without a clash.

2. Wrap each player-facing string in `L10n.T`. The English text is the key.

   ```csharp
   using DooDesch.Localization;

   entry.Title = L10n.T("Ask the motel manager about the RV");
   npc.SendWorldSpaceDialogue(L10n.T("Yeah, I can fix it. Fifty grand."), 5f);
   ```

3. Turn strings with runtime values into format strings.

   ```csharp
   choice.Text = L10n.T("Pay ${0}", fee);   // was: "Pay $" + fee
   ```

   Wrap only what players see: dialogue, quest titles and objectives, item names and descriptions, HUD text. Keep log lines in English.

4. Optional: ship one flat JSON file per language in `Localization/<code>.json` and embed it. L10n finds every `*.l10n.<code>.json` by itself, so a new language needs no code.

   ```xml
   <EmbeddedResource Include="Localization\*.json" LogicalName="$(AssemblyName).l10n.%(Filename).json" />
   ```

   ```json
   { "Ask the motel manager about the RV": "Frag die Motel-Managerin nach dem Wohnmobil",
     "Pay ${0}": "{0} $ zahlen" }
   ```

   The game's languages are `de`, `fr`, `es`, `it`, `ja`, `pt` (pt-BR) and `zh` (zh-Hans). English needs no file. You can also register a table in `OnInitializeMelon` with `L10n.Register("de", table)`.

5. Translate when you show the text, not once at startup. Then a language switch in the game reaches it without a restart. Rebuild UI that is already on screen on `L10n.Changed`.

   ```csharp
   button.text = L10n.T("Horn");     // in the code that builds the UI
   L10n.Changed += RefreshTexts;     // for a HUD or an open window
   ```

6. If you find a quest by its title, keep the title in ONE field and use it for both create and find. It stays in the startup language.

   ```csharp
   internal static readonly string Title = L10n.T("Back on the Road");
   ```

`T()` returns an unknown key unchanged. A mod without translations stays English.

## Check it works

Start the game once. The MelonLoader console logs `[L10n] <YourMod>: language <code>`, and `(changed)` after a switch in the game's settings. The file `UserData/DooDesch/Localization/<YourModAssembly>/_template.en.json` appears with every key from your tables. Ship at least one full language, or the template stays incomplete.

## Game 0.4.7 and 0.4.8

One build runs on both, Mono and IL2CPP. L10n looks for the game's language setting at runtime and needs no extra reference.

- 0.4.7: the OS language.
- 0.4.8 (beta, and stable once it is out): the game's Settings > Language. A switch applies live.

For 0.4.8, copy the latest `L10n.cs` and rebuild once. Older copies only read the OS language. Nothing changes when 0.4.8 leaves the beta.

## What L10n does for you

- Language: the shared `[DooDesch] Language` preference, else the game's language (0.4.8 and later), else the OS language, else English.
- Overlay order, later wins per line: your embedded JSON, tables registered in code, translation mods in `Mods/Localization/<YourModAssembly>/<code>.json`, then the player's file in `UserData/DooDesch/Localization/<YourModAssembly>/<code>.json`.
- Keys that start with `_` (like `_readme` in the template) never match a source string. Use them for comments in JSON.

## Rules

- If you reword an English string in code, its key in your JSON files and in players' files no longer matches. That line falls back to English. Search your `Localization/` folder for the old text.
- Never check game text by its English wording, for example `reason.Contains("nothing for me to do")`. It fails in a translated game. Use IDs and enums.
- Show game names from the game (`item.Name`), not as an English literal.
- If you clone vanilla UI, remove its `LocalizeStringEvent` before you set your own text. Otherwise the game writes its text back.
- Text you pass to another mod's API (a key hint, a gamemode name): pass the English text wrapped in `L10n.N("...")`. The API translates it from your files with `L10n.TFor(owner, text)`. See the [L10n README](https://github.com/DooDesch-Mods/ScheduleOne-L10n#text-you-hand-to-another-mods-api-).

## Next

- [Translate a DooDesch mod](/mods/l10n/guides/translating-a-doodesch-mod/)
- [Share your translation as a mod](/mods/l10n/guides/sharing-your-translation-as-a-mod/)
- Example: [RVRepairVan](https://github.com/DooDesch-Mods/RVRepairVan) ships English and German. See `Localization/German.cs`.

---
title: Keep NPCs working in multiplayer and saves
description: Make Personnel NPCs and custom layers stay in sync across co-op players and across save and load.
sidebar:
  order: 4
---

Follow these rules so Personnel NPCs spawn, sync and save correctly.

**You need:** an NPC pack. See [Make an NPC pack](/mods/personnel/guides/getting-started/).

## Steps

1. Install Personnel and the same packs on every player's machine. Use the same folder names, because packs load in folder order.
2. Spawn NPCs on the host. The host spawns the NPC as a FishNet network object. Clients receive it like any S1API NPC.
3. Keep ids stable. S1API saves NPCs through the game save system, and the definition id is the identity. Never change an id after release. See [Pack format](/mods/personnel/guides/pack-format/#ids-and-saves).
4. Ship every PNG with the pack. The look is not sent over the network. Each player's game builds it from its own copy of the pack.

## Check it works

- The joining player's log says `NPC packs match the host's`.
- After save and load, the NPC is back with its look. The save stores the NPC under its id. The look comes from the pack.

## When packs differ

- **Different packs on host and client:** NPCs and the items they hold break on the joining player, and the join can hang. The log says `NPC packs differ from the host's`. Since 2.8.0 the joining player also gets a notice that names the packs, once the world has loaded.
- **Same pack, but a PNG is missing:** the NPC appears without that layer, and the log names the file. The notice does not cover this, because it compares NPC ids only.
- **You remove a pack:** its auto-registered NPCs are gone. The save still loads, and S1API logs a warning for each one. The next save drops their progress.

## Appearance-only mods

`BuildAvatarSettings` returns the look, and `ApplyAppearance` puts it on an avatar on this machine only. Personnel neither syncs nor saves it. Your mod has to do both.

## Next

- [Custom PNG layers](/mods/personnel/guides/custom-png-layers/)
- [Troubleshooting](/mods/personnel/guides/troubleshooting/)
- [API reference](/mods/personnel/api/)

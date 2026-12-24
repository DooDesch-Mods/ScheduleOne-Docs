---
title: "The shim file"
description: "Get TightBeam.cs, the single C# file that connects your mod to TightBeam."
sidebar:
  order: 5
---
Get [`TightBeam.cs` on GitHub](https://github.com/DooDesch-Mods/ScheduleOne-TightBeam/blob/main/TightBeam.Api/TightBeam.cs) and put it in your project.

- It has no references to TightBeam, Unity or MelonLoader, and it compiles into your DLL.
- Without TightBeam installed, every call does nothing.
- To use members from a newer TightBeam, replace the file with the current one.

## Next

- [Control the flashlight](/mods/tightbeam/guides/modder-api/)
- [API reference](/mods/tightbeam/api/)

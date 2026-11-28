# Platform Parity Matrix & Technical Notes (Java 26.3 vs Bedrock 26.60)

Both editions are generated from the single source of truth in `spec/*.json` and share identical Blockbench `.geo.json` models, Molang `.animation.json` clips, PNG textures, and OGG Vorbis audio assets.

> **Crossplay Policy:** Java Edition and Bedrock Edition are **parallel standalone editions**. Crossplay via Geyser is **not supported** because custom entity rigs, multi-part hitboxes, custom dimensions, and cockpit HUD systems are edition-native.

---

## Feature Parity Matrix

| Feature | Java Edition (26.3 Fabric + NeoForge) | Bedrock Edition (26.60 `.mcaddon`) | Parity Status |
|---|---|---|---|
| **Target Version & Engine** | MC 26.3 (Java 25, unobfuscated), Architectury 22.1.7, GeckoLib 5.5.7 | MC 26.60 (`min_engine_version [1,26,60]`), `@minecraft/server 2.11.0`, `@minecraft/server-ui 2.3.0` | Verified live 2026 |
| **World Height & Geofront** | Custom dimension `ngtimpact:second_impact_earth` (`min_y=-192`, `height=576`) fits Y-120 ores + 400-block Geofront | Vanilla dimensions cannot be overwritten on Bedrock; uses pre-built structures placed by `worldBuilder.js` + custom fogs | Documented fallback |
| **Underground Full Brightness** | Client-side `CaveLightMixin` (`LightTexture.getBrightness` floor) | No fake `"ambient_brightness"` JSON; applies silent `night_vision` below Y=48 (paused during SEELE Blackout) | Documented fallback |
| **EVA Controls** | Configurable keybinds (`WASD`, `R`, `Q`, `F`, `C`, `G`, `V`, `T`, `Shift+E`) | Script API cannot remap controller/touch buttons; uses dedicated **Hotbar EVA Control Skill Items** + Cockpit Panel Form | Documented fallback |
| **LCL Immersion Fluid** | Custom fluid + passable block | Passable custom block (`collision_box: []` array-only `1.26.60` schema) + script breathing/regen/immersion | Functional parity |
| **Machine GUIs (12 Machines)** | Custom container/terminal screens | Script-driven `@minecraft/server-ui` `ActionFormData` / `ModalFormData` + dynamic property storage (avoids experimental containers) | Functional parity |
| **Classified Archive Room** | Main menu button + in-world MAGI Terminal | Add-ons cannot add main-menu save readers; accessed via **In-World Classified Archive Terminal** at MAGI after True End | Documented fallback |
| **Cutscenes (CS-01..CS-25 + CS-E01..E10)** | 3D `CameraRigMixin` + accessibility-aware HUD overlay | Native Bedrock `player.camera.fade()` / camera choreography + title/subtitle chains + accessibility guards | Full 3D/camera parity |
| **Audio Filters (Radio / Trauma / Sync Hum)** | Pre-baked OGG Vorbis variants + optional client OpenAL enhancement | Real-time DSP unavailable; uses **pre-baked OGG Vorbis variants** (`eva_hum_tier0..4`, `eva_hum_trauma_muffled`, `radio_<npc>`, reversed `bgm_14`) | Identical soundscape |
| **Pilot Radio Comms** | Text radio channel with crackle SFX & static formatting | Text radio channel with crackle SFX & static formatting (no voice-chat API on Bedrock) | Identical |
| **City Destruction (Aternos Safe)** | Main-thread `DestructionQueue.tickSlice()` (96 / 32 blocks/tick) | Main-thread `tickDestructionQueue()` (96 / 32 blocks/tick) | Identical |
| **Giant Entity Engineering** | Multi-part `EvaBioUnitMechanics` AABBs + inflated culling box + 28/48-block scale config | Shared scaled `.geo.json` rig + rideable cockpit seat + performance scale defaults | Full parity |
| **Optional Mod Dependencies** | Patchouli, Epic Fight, Iris, Trinkets/Curios are strictly optional; built-in native replacements included | Zero third-party add-on dependencies | Standalone ready |

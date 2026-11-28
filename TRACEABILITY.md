# Requirement Traceability & Conflict Resolution Log

Every requirement from the original specification AND every override from the final design revision is traced below to exact implementation files and automated verification checks.

## Conflict Resolutions (Final User Overrides Applied)

| Topic | Original Draft Issue | Final Authoritative Resolution | Implemented In |
|---|---|---|---|
| **Minecraft Versions** | Stale 1.20.4 / 1.21.x | Live **Java 26.3** (Java 25 unobfuscated, Fabric + NeoForge via Architectury 22.1.7 + Stonecutter) & **Bedrock 26.60** (`@minecraft/server` 2.11.0, `format_version 1.26.60`, array-only `collision_box`) | `spec/branding.json`, `java/gradle.properties`, `tools/generate_bedrock.py` |
| **City Name** | Tokyo-3 | **Tokyo-2** everywhere | `spec/*.json`, `bedrock/`, `java/`, `LORE.md` |
| **Color Palette** | Missing blue | Integrated **NERV Tactical Blue (`#0A4D8C`, `#1E90FF`, `#00BFFF`)** across HUD, textures, cockpit panels, & icon | `spec/branding.json`, `tools/generate_assets.py` |
| **Finale Sequence** | Kaworu/Tabris fight | **Mass-Production S²-Engine EVA Squadron Finale**: Eva-00 & Eva-02 launch first and are wrecked; Eva-01 launches last and hangs suspended in the air to trigger Act 4 | `spec/angels.json`, `angelSystem.js`, `cutsceneSystem.js` |
| **LCL Realm Visuals** | Orange fog + particles | **Full Pitch-Black Void Screen (`#000000`)** with ONLY the Voice of Instrumentality + sync-reactive heartbeat | `lclRealmSystem.js`, `lcl_void_black_fog.json`, `lcl_realm.json` |
| **LCL Freedom Rule** | "No right/wrong answer" + button click | **Answer Right → Break Free**: 5 weighted questions evaluated against **65% Identity Affirmation Threshold** | `spec/lcl_questions.json`, `lclRealmSystem.js`, `StoryProgressionManager.java` |
| **EVA Base Stats & Lilith Perks** | Different armor/speed per unit; 300% Awakening | **All 3 EVAs share identical base stats**; ONLY Lilith Pilot (Unit 01) activates when off, gets **4-tier emergency battery**, and **per-Angel emergency hospital cutscene slots (`CS-E01..E10`)** | `spec/evas.json`, `evaSystem.js`, `EvaBioUnitMechanics.java` |
| **Creation Room & Giant Rig** | Cramped 7×7×14 box; unsupported LOD | **32×32×64 EVA Creation Chamber** + multi-part hitboxes + extended frustum box + 28/48-block performance scale toggle | `spec/evas.json`, `worldBuilder.js`, `EvaBioUnitMechanics.java` |
| **Prologue & Adam Economy** | Narration card only; 47 Adam Fragments bug | **Playable Act 0 Antarctica Prologue** (discover Adam's Egg, extract lab samples, trigger Second Impact) + balanced recipes (no Adam per Soul Matrix!) | `spec/materials.json`, `storySystem.js`, `worldBuilder.js` |
| **Lilith Sample Contradiction** | Both ore vein AND vial | Strictly extracted via **Empty Sample Vial from Lilith entity** + configurable `spec/lilith_route.json` hook + multiplayer softlock fallback (`/ngtimpact admin reassign-lilith`) | `spec/lilith_route.json`, `storySystem.js`, `stateManager.js` |
| **Spear of Longinus Contradiction** | Needed all 10 Angels defeated to beat Angel 10 | Unlocked after **Angel 8 (Sahaquiel)** + Divine Artifact research + Lilith Sync Sacrifice so it is usable in the Finale | `spec/materials.json`, `storySystem.js`, `angelSystem.js` |
| **Angel Learning Contradiction** | Scoped 6–10 but used on 2–5 | Strict **Observation Phase (Angels 1–5)** → **Adaptation Phase (Angels 6–10)** | `spec/angels.json`, `angelSystem.js` |
| **Time / Day-Night Contradiction** | Eternal dusk vs in-game days/nights | Eternal post-Impact sky + **24-hour Operational Cycle Clock** driving night patrols & bond ticks | `storySystem.js`, `StoryProgressionManager.java` |
| **Counts & Balance** | 11 vs 12 machines; 4 vs 5 acts; 15 vs 30 NG+ questions; AFK LCL farm; death=Trauma | Exact counts: **12 machines, 5 Acts (0–4), 30 standard + 30 NG+ questions, 24 side quests, 6 EVA specialities, 4 Hard Angels**; anti-AFK interactive LCL calibration; Trauma capped at +1/Act (never regular death) | `spec/*.json`, `stateManager.js`, `evaSystem.js` |
| **Threading & Lag Safety** | "Heavy work on separate threads"; raw 200-blk blasts | Strict **main-thread time-sliced `DestructionQueue`** (96 / 32 blk/tick) + zero off-thread world mutation | `worldBuilder.js`, `DestructionQueue.java` |
| **Solo / Duo Scaling** | Hard 3-player locks | Automatic NERV AI Support EVA / Aegis Drone scaling for Ramiel, Israfel, Sahaquiel, and MP-EVA Finale | `spec/angels.json`, `angelSystem.js` |
| **Accessibility & Voice Bible** | Missing toggles; 8 voices only | Full `reduceFlashes / reduceScreenShake / reduceStatic / lowEndMode` toggles + complete Voice Bible (8 NPCs + PA Announcer + MAGI + EVAs + 10 Angels + Voice) | `spec/npcs_voices.json`, `debugCommands.js`, `ThirdImpactConfig.java` |

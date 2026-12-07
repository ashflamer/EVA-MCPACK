# Neon Genesis: Third Impact (v2.7.0)

> *"The Angels are coming. The Evas are waiting. The choice — always — is yours."*

Parallel **Minecraft Java Edition 26.3** (Fabric + NeoForge, Java 25) and **Minecraft Bedrock Edition 26.60** (`.mcaddon` + standalone `.mcpack`s) modpack built from a single shared data specification (`spec/`).

---

## Visual Showcase (v2.7.0 Fine-Voxel EVAs & Angels, Smooth Motion & 4 GB Mobile Profile)

### Studio Anime 3D Hero Close-Ups (EVA Units 01/00/02, MP-EVA S2, Sachiel, Ramiel, Bardiel & Chest-Impaled Lilith)
![Studio Anime 3D Hero Close-Ups](preview/visual_showcase_closeups.png)

### All 10 Studio Anime Angels & MP-EVA S2 Complete Overhaul (Smooth Locomotion & Silhouettes)
![All 10 Studio Anime Angels Overhaul](preview/visual_overhaul_showcase.png)

### Live Motion, 3D Held Weapons, Octagonal A.T. Field & Angel Attack Kinematics
![Live Motion, 3D Weapons & Angel Animations](preview/visual_motion_and_weapons.png)

### 640×360 Entry Plug HUD, 1-to-3 Player + AI NPC Co-Pilot Matrix & Private/Common EVA Commands
![Entry Plug HUD, 1-to-3 Player AI Co-Pilot Squad & Private/Common Commands](preview/visual_hud_battle_states.png)

### Complete 3D Roster (EVAs, Angels, 9 Anime NERV NPCs & 3D Weapons)
![Full 3D Voxel Roster Showcase](preview/visual_showcase_3d.png)

> **Interactive Local 3D Viewer:** Run `python3 tools/visual_qa_studio.py` and open `http://localhost:8080` to rotate/zoom all 34 models, play all 24 animations, and toggle live 1:1 hitbox wireframes.

---

## Installation

### Bedrock Edition (26.60+)
- **One-click import:** Download and open **`dist/third-impact-bedrock-26.60.mcaddon`** (Windows/Android/iOS), or import **`dist/third-impact-bp-26.60.mcpack`** + **`dist/third-impact-rp-26.60.mcpack`** separately (recommended for Aternos / server panels).
- Enable both **Behavior Pack (26.60)** and **Resource Pack (26.60)** on your world.
- Uses stable `@minecraft/server` `2.11.0` & `@minecraft/server-ui` `2.3.0` — **zero experimental toggles required**, verified with Mojang's official `@minecraft/creator-tools` (`0 errors, 0 warnings`).
- **In-game controls:** First spawn automatically grants your **NERV Operations Manual** (tap/use for MAGI, EVA deployment, Low-End settings, & Archive) and supports native `/ngtimpact:menu`, `/ngtimpact:config`, `/ngtimpact:status`, and `/ngtimpact:cmd` slash commands.

### Java Edition (26.3 — Fabric or NeoForge)
- **Requirements:** Java 25+, Minecraft `26.3` (Stonecutter ready for `26.1.2–26.3`), Architectury API `22.1.7`, plus Fabric Loader `0.19.5` + Fabric API `0.160.5+26.3` **or** NeoForge `26.3.0.48-beta+`.
- **Optional (not required):** GeckoLib `5.5.7`, Patchouli, Iris Shaders, Epic Fight, Trinkets/Curios, ModMenu. Runs cleanly standalone.
- **Build from source:** `cd java && ./gradlew build` (outputs Fabric & NeoForge JARs).

> **Note:** Java and Bedrock are parallel standalone editions built from the same `spec/` schema. Java↔Bedrock crossplay (Geyser) is not supported.

---

## Local Verification & Testing
- **Contributor and AI-agent workflow:** see [`AGENTS.md`](AGENTS.md) for source-of-truth, generated-asset, security, and verification-loop guidance.
- **Official Mojang Creator Tools:** `npx @minecraft/creator-tools validate all --if dist/third-impact-bedrock-26.60.mcaddon --offline`
- **Disposable Docker Bedrock Dedicated Server:** `docker compose -f docker-compose.bedrock.yml up` (streams live Bedrock Content Log)
- **In-Engine GameTests:** Import `dist/third-impact-gametest-26.60.mcpack` in a flat test world and run `/gametest runset ngtimpact`
- **Automated Repo Tests:** `python3 tools/validate_all.py && node --import ./tests/registerMock.mjs tests/run_gameplay_tests.mjs`
- **Optional Java AI-player MCP bridge:** see [`tools/minecraft-mcp/README.md`](tools/minecraft-mcp/README.md). It requires an external MCP host and a reachable Java server; current bundled Mineflayer protocol data supports through Java 26.1, not this modpack's Java 26.3 target.

---

## Aternos Servers & Low-End Devices
- **Time-sliced world edits:** Angel destruction uses a main-thread queue (96 blocks/tick default, **32 blocks/tick** in Low-End Mode).
- **Compact downloads:** 92 OGG Vorbis audio tracks (BGM, SFX, & character voices) and 116 textures total roughly 1.33 MB.
- **Enable Low-End / Accessibility Mode anytime:** Bedrock `/ngtimpact:config` (or use your NERV Operations Manual) | Java `/ngtimpact config low-end-toggle` & `reduce-flashes-toggle`.

## v2.7.0 Fine-Voxel Mobile Profile
- The EVA-01/00/02 and all 10 Angel rigs use original procedural voxel geometry, styled after the crisp block forms in your Sketchfab references; no Sketchfab mesh files are bundled. Visual references: [EVA-01](https://sketchfab.com/3d-models/evangelion-01voxel-62c58882035b402cbfd24e3a045ca66a), [EVA-00](https://sketchfab.com/3d-models/evangelion-00voxel-795da8b09bbd478698c7bbfeec4e076b), [EVA-02](https://sketchfab.com/3d-models/evangelion-02voxel-c9f8da3f5ae841c59e327d8fc3b12475).
- Automated budget: **at most 128 cubes / 1,536 estimated triangles per giant**, with each atlas capped at **512×512 RGBA** (1 MiB decoded). EVA and Angel geometry is snapped to a **0.25-block grid** and uses four discrete pixel-shading bands; the hero EVA rigs stay at about 115–118 cubes, retaining stepped detail without importing 33k-triangle reference meshes.
- Sinusoidal bone motion is capped at **8 radians/second**; angel and NPC co-pilot movement is velocity-steered with bounded impulses instead of multi-block teleports. A small bounded step is only a compatibility fallback.
- Suggested starting settings for a 4 GB phone: **6 chunks**, **Simple** graphics, **Minimal** particles, and in-game Low-End Mode enabled. This is an optimization target, **not a guarantee of identical FPS or compatibility on every 2020 phone**; Minecraft version, chipset, world size and other packs still matter.

## Key Features
- **5-Act Story & Playable Antarctica Prologue:** Uncover Adam's Egg (Act 0), rebuild **Tokyo-2** (explicitly tagged as an AU `deliberate_deviation` from canonical Hakone) & awaken NERV HQ in the Geofront (Act 1), survive 9 Angels (Act 2–3), and face SEELE's **Mass-Production S²-Engine EVA Finale** (`is_angel: false` — Units 00 & 02 deploy first; Unit 01 ascends suspended in the sky) before the pitch-black **LCL Void** (Act 4).
- **Persistent Async Multiplayer & Battle State Machine:** Solo start, staggered late join (never resets progress), mid-battle auto-pause when 0 pilots remain online, zero offline damage/loss, reconnect resume at exact Angel HP, duplicate-spawn & duplicate-reward guards, and concise missed-event reconnect briefings across Bedrock Dynamic Properties, Java Fabric, and Java NeoForge.
- **10-Day Total Party Wipe Recovery & 6-Subsystem EVA Damage:** Losing all active EVAs preserves the Angel's exact remaining HP and starts a persistent **10-Minecraft-day (`240,000` ticks)** recovery window. Repair damaged subsystems (`structural`, `legs`, `arms`, `weapons`, `energy`, `syncInstability`) with **`ngtimpact:eva_repair_kit`** or Dr. Ritsuko Akagi (**Path A**), or deploy early while damaged with clear risk disclosure and active penalties (**Path B**).
- **Dr. Ritsuko Akagi Tactical Adviser & Synchronized Voice/Subtitles:** Deterministic 13-factor Combat Readiness & Win Probability (`5%–95%`), event-driven pre-battle/mid-battle/post-battle/recovery callouts, 4-tier priority subtitle queue with cooldowns, per-player volume & subtitle toggles, and bottom-right corner subtitle overlay on Java Fabric & NeoForge.
- **True Canon Giant Scale (40–76 Blocks) & 360° Unobstructed EVA Cockpit View:** Players and all 6 NERV NPCs remain standard **2 blocks tall** (`scale = 1.0`, `0.60 × 1.80` hitbox), while EVAs tower at **48–52 blocks**, **Lilith** at **53.4 blocks**, and all **10 Angels** at **43–76 blocks** across both Bedrock 26.60 and Java 26.3. Boarding an EVA seats pilots cleanly in an unobstructed **360° Panoramic Visor** above the head crown & shoulder pylons (zero torso/head clipping) with Entry Plug optical clarity and one-tap switching to **Wide Giant 3rd-Person Orbit**.
- **Equal Base EVAs + Lilith Perks:** Units 00, 01, and 02 share identical base stats, unit-specific cockpit panels, and a 32×32×64 Creation Chamber. Only the Lilith Pilot (Unit 01) gains unpowered activation, 4-tier emergency battery, and per-Angel emergency hospital cutscenes.
- **Answer Right → Break Free:** 30 standard + 30 NG+ psychological questions in the pitch-black LCL Void decide between **True End**, **Instrumentality End**, **Third Impact End**, and the **NG+ Secret Ending**.

## Underground Ores & Pickaxe Tiers
| Ore | Pickaxe Required | Bedrock Overworld Y | Java (`second_impact_earth`) Y | Drops |
|---|---|---|---|---|
| **Bakelite Ore** | Stone Pickaxe+ | `-10 .. 48` | `-10 .. 48` | 1–2 Bakelite Plate |
| **NervSteel Vein** | Stone Pickaxe+ | `-54 .. 24` | `-60 .. 24` | 1–2 NervSteel Ingot |
| **A.T. Crystal** | Iron Pickaxe+ | `-48 .. 16` | `-48 .. 16` | 1–2 A.T. Shard |
| **Magi Mineral** | Iron Pickaxe+ | `-56 .. -12` | `-72 .. -16` | 1–2 MAGI Circuit Fragment |
| **LCL Mineral** | Iron Pickaxe+ | `-58 .. -24` | `-112 .. -52` | 1–3 Crystallized LCL |
| **Soul Alloy Deposit** | Diamond Pickaxe+ | `-58 .. -32` | `-96 .. -36` | 1 Soul Alloy Ingot |
| **Deep Adam Trace Deposit** | Diamond Pickaxe+ | `-58 .. -44` | `-148 .. -96` | 1 Adam Sample |

## Release Status: `AUTOMATED QA PASSED — DEVICE SIGN-OFF PENDING`
- **Passed on v2.7.0 sources:** repository validator (553 JSON, 325 PNG, 196 OGG, 24 Java sources, 14 Bedrock JS modules; 0 errors/TODOs), **55/55** deterministic gameplay tests, and Mojang Creator Tools `mct v0.21.0` validation of the rebuilt `.mcaddon` (no validation errors; advisory recommendations only).
- **Not yet a real-device performance claim:** Complete **`PLAYTEST_CHECKLIST.md`** on a Bedrock client and a 2020-era 4 GB phone, including multiplayer and smooth-motion checks. The Java Fabric/NeoForge builds and live Bedrock server test are also still pending; this workspace has no Java/Gradle runtime.

For full lore, parity matrix, traceability, and update steps, see `PLAYTEST_CHECKLIST.md`, `LORE.md`, `PLATFORM_NOTES.md`, `TRACEABILITY.md`, and `UPDATE_RUNBOOK.md`.

# Neon Genesis: Third Impact (v2.1.0)

> *"The Angels are coming. The Evas are waiting. The choice — always — is yours."*

Parallel **Minecraft Java Edition 26.3** (Fabric + NeoForge, Java 25) and **Minecraft Bedrock Edition 26.60** (`.mcaddon` + standalone `.mcpack`s) modpack built from a single shared data specification (`spec/`).

---

## Visual Showcase (Real 3D Pack Models & Pixel-Exact Box-UV Textures)

### Razor-Sharp Anime Overhaul — Close-Ups (EVAs, MP-EVA S2, Sachiel, Gaghiel, Bardiel/EVA-03 & Chest-Impaled Lilith)
![Razor-Sharp Anime Overhaul Close-Ups](preview/visual_showcase_closeups.png)

### Live Motion (Walking / Attack / Berserk / Flight / Stalk), 1:1 Hitboxes, 3D Progressive Knife & Dr. Ritsuko Akagi
![Live Motion, 3D Progressive Knife and Dr. Ritsuko Akagi](preview/visual_motion_and_weapons.png)

### Full Roster & 1:1 Matched Hitboxes (EVAs, Angels, Dr. Ritsuko Akagi & NPCs, Specials & 3D Weapons)
![Full 3D Voxel Roster Showcase](preview/visual_showcase_3d.png)

> **Interactive Local 3D Viewer:** Run `python3 tools/visual_qa_studio.py` and open `http://localhost:8080` to rotate/zoom all 29 models, play animations, and toggle live 1:1 hitbox wireframes.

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
- **Official Mojang Creator Tools:** `npx @minecraft/creator-tools validate all --if dist/third-impact-bedrock-26.60.mcaddon --offline`
- **Disposable Docker Bedrock Dedicated Server:** `docker compose -f docker-compose.bedrock.yml up` (streams live Bedrock Content Log)
- **In-Engine GameTests:** Import `dist/third-impact-gametest-26.60.mcpack` in a flat test world and run `/gametest runset ngtimpact`
- **Automated Repo Tests:** `python3 tools/validate_all.py && node --import ./tests/registerMock.mjs tests/run_gameplay_tests.mjs`

---

## Aternos Servers & Low-End Devices
- **Zero lag spikes:** All Angel destruction runs through a main-thread **time-sliced queue** (96 blocks/tick default, **32 blocks/tick** in Low-End Mode).
- **Compact footprint:** All 74 OGG Vorbis audio tracks & textures total ~1.3 MB for fast server downloads.
- **Enable Low-End / Accessibility Mode anytime:** Bedrock `/ngtimpact:config` (or use your NERV Operations Manual) | Java `/ngtimpact config low-end-toggle` & `reduce-flashes-toggle`.

## Key Features
- **5-Act Story & Playable Antarctica Prologue:** Uncover Adam's Egg (Act 0), rebuild **Tokyo-2** & awaken NERV HQ in the Geofront (Act 1), survive 10 Angels (Act 2–3), and face the **Mass-Production S²-Engine EVA Finale** (Units 00 & 02 deploy first; Unit 01 ascends suspended in the sky) before the pitch-black **LCL Void** (Act 4).
- **Equal Base EVAs + Lilith Perks:** Units 00, 01, and 02 share identical base stats, unit-specific cockpit panels, and a 32×32×64 Creation Chamber. Only the Lilith Pilot (Unit 01) gains unpowered activation, 4-tier emergency battery, and per-Angel emergency hospital cutscenes.
- **10 Angels (4 Hard Tier) + Solo/Duo Scaling:** Ramiel, Israfel, Sahaquiel, and the MP-EVA Squadron scale cleanly for 1–2 players.
- **Answer Right → Break Free:** 30 standard + 30 NG+ psychological questions in the pitch-black LCL Void decide between **True End**, **Instrumentality End**, **Third Impact End**, and the **NG+ Secret Ending**.

For full lore, parity matrix, traceability, and update steps, see `LORE.md`, `PLATFORM_NOTES.md`, `TRACEABILITY.md`, and `UPDATE_RUNBOOK.md`.

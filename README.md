# Neon Genesis: Third Impact (v2.1.0)

> *"The Angels are coming. The Evas are waiting. The choice — always — is yours."*

Parallel **Minecraft Java Edition 26.3** (Fabric + NeoForge, Java 25) and **Minecraft Bedrock Edition 26.60** (`.mcaddon`) modpack built from a single shared data specification (`spec/`).

---

## Installation

### Bedrock Edition (26.60+)
- **One-click combined install (recommended):** Import **`dist/third-impact-bedrock-26.60.mcaddon`** (installs both Behavior Pack + Resource Pack automatically).
- **Separate `.mcpack` files (for Aternos or manual mobile import):** Import BOTH **`dist/third-impact-bp-26.60.mcpack`** (Behavior Pack) AND **`dist/third-impact-rp-26.60.mcpack`** (Resource Pack), then activate both in your world settings.
- Uses stable `@minecraft/server` `2.11.0` and `@minecraft/server-ui` `2.3.0` — no experimental toggles required.
- On spawn you automatically receive the **NERV Operations Manual** item (1-tap GUI hub for touch, controller & PC) and native slash commands (`/ngtimpact:menu`, `/ngtimpact:config`, `/ngtimpact:status`, `/ngtimpact:cmd`).

### Java Edition (26.3 — Fabric or NeoForge)
- **Requirements:** Java 25+, Minecraft `26.3` (multi-version Stonecutter ready for `26.1.2–26.3`), Architectury API `22.1.7`, GeckoLib `5.5.7`, plus Fabric Loader `0.19.5` + Fabric API `0.160.5+26.3` **or** NeoForge `26.3.0.48-beta+`.
- **Optional (not required):** Patchouli, Iris Shaders, Epic Fight (NeoForge), Trinkets/Curios, ModMenu. Native built-in replacements are included so the mod runs cleanly standalone.
- **Build from source:** `cd java && ./gradlew build` (outputs Fabric & NeoForge JARs).

> **Note:** Java and Bedrock are parallel standalone editions built from the same `spec/` schema. Java↔Bedrock crossplay (Geyser) is not supported.

---

## Aternos Servers & Low-End Devices
- **Zero lag spikes:** All Angel city destruction runs through a main-thread **time-sliced queue** (96 blocks/tick default, **32 blocks/tick** in Low-End Mode).
- **Compact footprint:** All 74 OGG Vorbis audio tracks & textures total ~1.3 MB for fast server pack downloads.
- **Enable Low-End / Accessibility Mode anytime:**
  - Bedrock: use your **NERV Operations Manual** item or run `/ngtimpact:config`
  - Java: run `/ngtimpact config low-end-toggle` or `/ngtimpact config reduce-flashes-toggle`
- **Accessibility toggles:** Reduce Flashing Alerts, Reduce Screen Shake, Reduce HUD Static, Always-On Subtitles.

---

## Key Features
- **5-Act Story & Playable Antarctica Prologue:** Uncover Adam's Egg in Antarctica (Act 0), rebuild **Tokyo-2** & awaken NERV HQ in the Geofront (Act 1), survive 10 Angels (Act 2–3), and face the **Mass-Production S²-Engine EVA Finale** where Units 00 & 02 deploy first and Unit 01 ascends suspended in the sky before the pitch-black **LCL Void** (Act 4).
- **Equal Base EVAs + Lilith Perks:** Units 00, 01, and 02 share identical base stats, unit-specific cockpit panels, and a 32×32×64 Creation Chamber. Only the Lilith Pilot (Unit 01) gains unpowered activation, 4-tier emergency battery, and per-Angel emergency hospital cutscenes.
- **10 Angels (4 Hard Tier) + Solo/Duo Scaling:** Ramiel, Israfel, Sahaquiel, and the MP-EVA Squadron include automatic NERV AI Support scaling for 1–2 players.
- **Answer Right → Break Free:** 30 standard + 30 NG+ psychological questions in the pitch-black LCL Void decide between **True End**, **Instrumentality End**, **Third Impact End**, and the **NG+ Secret Ending**.

## Quick Commands
- Bedrock: `/ngtimpact:menu` | `/ngtimpact:config` | `/ngtimpact:status` | `/ngtimpact:cmd <skip-act|spawn-angel|set-sync|set-trauma|trigger-cutscene|trigger-ending|admin> [args]` (plus 1-tap **NERV Operations Manual** item)
- Java: `/ngtimpact status | config | skip-act | spawn-angel <1-10> | set-sync <0-400> | set-trauma <0-5> | admin reassign-lilith`

For full lore, dialogue scripts, parity notes, and update steps, see `LORE.md`, `PLATFORM_NOTES.md`, `TRACEABILITY.md`, and `UPDATE_RUNBOOK.md`.

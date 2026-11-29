# Human Graphical Playtest & Final Release Sign-Off Checklist

**Current Release Verdict:** `INTERNAL TEST READY`  
**Target Verdict After Completing Sections A–E:** `RELEASE READY`

> **Why this file exists:** Automated CI (`validate_all.py`, 29/29 Node runtime tests, Mojang `mct v0.21.0`, and live headless Mojang BDS `1.26.66.1` with `24/24` entities & `33/33` blocks) verifies pack integrity and server runtime, but **cannot** replace real human graphical/audio/multi-client testing in Minecraft Bedrock, Java Fabric, and Java NeoForge. Complete the checklist below before tagging a public release.

---

## Section A — Bedrock Edition (`26.60+`) Installation & Survival World Check
1. [ ] Download **`dist/third-impact-bedrock-26.60.mcaddon`** and double-click to import into Minecraft Bedrock `26.60+`.
2. [ ] Create a **new Survival world** (enable both Behavior Pack & Resource Pack — **no experimental toggles needed**).
3. [ ] Verify first spawn automatically gives **NERV Operations Manual** (`ngtimpact:nerv_field_guide`) and **Empty Sample Vial** with zero content-log errors.
4. [ ] Open `/ngtimpact:menu` → **World Map, Locations & Resource Discovery Guide** and confirm all 7 locations & all 7 ores render cleanly with no clipped text.
5. [ ] Dig underground in Survival / Spectator to verify natural vein generation of all 7 ores:
   - [ ] `bakelite_ore` (`Y -10..48`, **Stone Pickaxe+**) → drops 1–2 Bakelite Plate
   - [ ] `nervsteel_ore` (`Y -54..24`, **Stone Pickaxe+**) → drops 1–2 NervSteel Ingot
   - [ ] `at_crystal_ore` (`Y -48..16`, **Iron Pickaxe+**, subtle glow) → drops 1–2 A.T. Shard
   - [ ] `magi_mineral_ore` (`Y -56..-12`, **Iron Pickaxe+**, subtle glow) → drops 1–2 MAGI Circuit Fragment
   - [ ] `lcl_mineral_ore` (`Y -58..-24`, **Iron Pickaxe+**, subtle glow) → drops 1–3 Crystallized LCL
   - [ ] `soul_alloy_ore` (`Y -58..-32`, **Diamond Pickaxe+**) → drops 1 Soul Alloy Ingot
   - [ ] `adam_excavation_trace` (`Y -58..-44`, **Diamond Pickaxe+**) → drops 1 Adam Sample
6. [ ] Craft **`ngtimpact:eva_repair_kit`** on a Crafting Table and confirm its custom icon (`eva_repair_kit.png`) renders crisply in hotbar and hand.
7. [ ] **True Canon Giant Scale & 360° Unobstructed EVA Cockpit View:**
   - [ ] Stand next to **Dr. Ritsuko Akagi** (`npc_ritsuko`) and **Misato** (`npc_misato`) → confirm all 6 NERV NPCs match standard **2-block player height** (`0.60 × 1.80` hitbox).
   - [ ] Summon/deploy **EVA Unit-00 (`48.2` blk), Unit-01 (`49.2` blk), Unit-02 (`48.2` blk)**, **Lilith (`53.4` blk)**, **MP-EVA S2 (`52.4` blk)**, and **Sachiel / Ramiel / Sahaquiel (`43–76` blk)** → confirm they tower massively over 2-block players and buildings.
   - [ ] Board an EVA → confirm you sit cleanly in the **360° Panoramic Entry Plug Visor** above the head/shoulder pylons with **ZERO head/torso/pylon clipping** so you can see 100% of your full surroundings in every direction, and test switching to **Wide Giant 3rd-Person Orbit** via the Cockpit Menu and cleanly resetting camera on **Eject**.
   - [ ] Verify smooth walking leg/arm animations and all 8 cockpit hotbar controls.
8. [ ] Hold all 5 3D weapons (`progressive_knife`, `positron_rifle`, `pallet_rifle`, `at_field_blade`, `spear_of_longinus`) in 1st & 3rd person: confirm clean orientation and zero clipping.
9. [ ] Summon **Dr. Ritsuko Akagi** (`npc_ritsuko`), **Misato**, **Kaworu**, **Lilith** (verify Spear pierces front-to-back through chest), and **Sachiel / Ramiel / MP-EVA S2**: visually inspect textures, silhouettes, and animations.

---

## Section B — Total Party Wipe Recovery & EVA Damage (Human Playtest)
1. [ ] **Single EVA Down (`REC-01`):** With 2 pilots in EVAs, lose 1 EVA → battle stays active, NOT a wipe.
2. [ ] **Total Party Wipe (`REC-02..04`):** Damage an Angel to ~50% HP, then let all active EVAs fall → verify campaign Act, quests, and inventory do NOT reset, and the Angel's exact remaining HP is preserved.
3. [ ] **10-Day Timer Persistence (`REC-05`):** Log out and restart the world/server during recovery → verify the 10-Minecraft-day countdown (`240,000` ticks) resumes accurately.
4. [ ] **Damaged EVA Penalties (`REC-06`):** Board a damaged EVA → confirm slower speed, weaker attacks, higher incoming damage, and reduced battery/dodge.
5. [ ] **Path A Repair (`REC-07`):** Use `eva_repair_kit` (+35%) and Dr. Ritsuko Akagi Maintenance (+40%) → confirm subsystem percentages and combat feel restore cleanly.
6. [ ] **Path B Early Deploy (`REC-08`):** Deploy before the 10 days end → confirm Ritsuko's explicit risk warning appears, damage penalties stay active, and the preserved Angel spawns at its saved HP (not full HP).
7. [ ] **Expiration & Repeated Wipe (`REC-09..11`):** Advance 10 days or suffer a 2nd wipe → verify clean recovery expiration (`>=75%` baseline) and zero crashes or duplicate Angels.

---

## Section C — Dr. Ritsuko Akagi Voice, Subtitles & Audio Mix (Human Playtest)
1. [ ] Talk to **Dr. Ritsuko Akagi** (`npc_ritsuko`) → request **Tactical Briefing & Win Probability**: verify voice audio plays in sync with readable subtitles and explains target classification, weaknesses, weapons, and `5%–95%` win probability.
2. [ ] Swap weapons (e.g., Progressive Knife vs Positron Rifle against Ramiel), sever umbilical cable, or repair EVA → confirm win probability updates logically.
3. [ ] Trigger mid-battle callouts (low energy, subsystem damage, weapon mismatch, positioning, Angel weakness) → confirm clear audio balance against BGM and **zero spam** (cooldowns work).
4. [ ] Verify **priority preemption**: Critical Alerts override ordinary NPC chatter; ordinary chatter never overwrites Critical Alerts.
5. [ ] Toggle player volume & subtitles OFF → confirm subtitles stop showing while audio respects the new volume level.
6. [ ] Interact with **Misato, Maya, Makoto, Shigeru, and Kaworu** → verify each character's original voice tone matches the character and iconic lines play cleanly.

---

## Section D — Live Multi-Client Async Multiplayer (2+ Human Players)
1. [ ] **Player 1 starts solo** and reaches Act 1/2 → **Player 2 joins late**: verify campaign does NOT reset and Player 2 receives a concise briefing.
2. [ ] Start an Angel battle with 2 pilots → **Player 2 disconnects**: battle stays `ACTIVE` for Player 1; Player 2 suffers zero offline damage/loss.
3. [ ] **Player 1 also disconnects (0 online)** → verify battle transitions to `PAUSED` preserving exact Angel HP.
4. [ ] **Restart server** and reconnect → verify battle resumes cleanly at exact HP with **no duplicate Angel**, **no duplicate rewards**, and **no replay of old voice lines**.

---

## Section E — Java Edition (`26.3`) Fabric & NeoForge Builds & Client Check
1. [ ] On a machine with Java 25+ and Maven access, run:
   ```bash
   cd java
   ./gradlew build
   ```
   Verify both **Fabric** (`java/fabric/build/libs/*.jar`) and **NeoForge** (`java/neoforge/build/libs/*.jar`) compile with 0 errors.
2. [ ] Launch **Fabric `26.3` client**:
   - [ ] Verify all 7 ores generate underground in `second_impact_earth`, and Stone / Iron / Diamond Pickaxe mining tiers enforce drops properly.
   - [ ] Verify **bottom-right corner subtitle overlay** (`HudRenderCallback`) fades in/out smoothly without covering hotbar, crosshair, or cockpit HUD.
   - [ ] Verify disconnect/reconnect & server restart persist `world/data/ngtimpact_campaign.json` and `ngtimpact_pilots/<uuid>.json`.
3. [ ] Launch **NeoForge `26.3` client**:
   - [ ] Repeat the 3 checks above (`RegisterGuiLayersEvent` corner subtitle overlay, ore worldgen/loot/tiers, and persistent server save/load).

---

## Sign-Off
- **Tester(s):** ___________________________
- **Date:** ___________________________
- **Bedrock Build Tested:** `dist/third-impact-bedrock-26.60.mcaddon`
- **Java Builds Tested:** Fabric JAR [ ] | NeoForge JAR [ ]
- **Final Verdict:** [ ] `INTERNAL TEST READY` | [ ] `MULTIPLAYER TEST READY` | [ ] `RELEASE READY`

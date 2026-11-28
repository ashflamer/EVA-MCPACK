/**
 * Neon Genesis: Third Impact — Bedrock Edition 26.60 Entry Point
 * Targets: @minecraft/server 2.11.0 & @minecraft/server-ui 2.3.0
 * Architecture: Single-threaded tick-budgeted scheduler (Aternos & Low-End safe).
 */

import { world, system } from "@minecraft/server";
import { SPEC } from "./data/specData.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState
} from "./systems/stateManager.js";
import { tickDestructionQueue, registerRebuiltCityBlock, validateEvaCreationChamber } from "./systems/worldBuilder.js";
import { tickPilotedEvaSecond, boardEva, handleEvaControlItem, runLclSyncCalibration } from "./systems/evaSystem.js";
import { damageActiveAngel, neutralizeAngelAtField, getActiveEncounter } from "./systems/angelSystem.js";
import {
  startAntarcticaPrologue,
  triggerSecondImpactTransition,
  tickOperationalClockAndSeele,
  collectLilithSample,
  openMagiTerminalMenu
} from "./systems/storySystem.js";
import { interactWithNpc, tryTriggerMonologue } from "./systems/npcSystem.js";
import { beginInstrumentalitySequence, openInWorldClassifiedArchive } from "./systems/lclRealmSystem.js";
import { handleDebugCommand } from "./systems/debugCommands.js";

let tickCounter = 0;

/**
 * Initializes all Bedrock event listeners and tick-budgeted loops.
 */
export function initializeThirdImpactPack() {
  // 1. Player Join: Sync state, show Accessibility & Content Warning notice, start Act 0 if brand new
  world.afterEvents.playerSpawn.subscribe(ev => {
    const player = ev.player;
    if (!player) return;
    const ws = getWorldState();
    const ps = getPilotState(player);

    if (ws.lilithPilotId === player.id) {
      ws.lilithPilotLastSeenTick = tickCounter;
      saveWorldState(ws);
    }

    if (!ps.contentWarningSeen) {
      ps.contentWarningSeen = true;
      savePilotState(player, ps);
      player.sendMessage(`§9[${SPEC.branding.rename_layer.display_name}] §f${SPEC.branding.accessibility_defaults.content_warning_notice}`);
      if (ws.act === 0) {
        startAntarcticaPrologue(player.dimension, player.location);
      }
    }
  });

  // 2. Chat Command Hook (!ngtimpact ...)
  if (world.beforeEvents && world.beforeEvents.chatSend) {
    world.beforeEvents.chatSend.subscribe(ev => {
      if (ev.message && ev.message.startsWith("!ngtimpact")) {
        ev.cancel = true;
        system.run(() => handleDebugCommand(ev.sender, ev.message, tickCounter));
      }
    });
  }

  // 3. Item Use Hook (EVA Hotbar Skill Controls, Field Guide, Flares)
  if (world.afterEvents.itemUse) {
    world.afterEvents.itemUse.subscribe(ev => {
      const player = ev.source;
      const itemId = ev.itemStack?.typeId;
      if (!player || !itemId) return;

      if (itemId.startsWith("ngtimpact:eva_ctrl_")) {
        handleEvaControlItem(player, itemId, tickCounter);
      } else if (itemId === "ngtimpact:nerv_field_guide") {
        openMagiTerminalMenu(player, openInWorldClassifiedArchive);
      } else if (itemId === "ngtimpact:spear_of_longinus") {
        const res = damageActiveAngel(player, 999, "spear_of_longinus", player.dimension, tickCounter);
        if (res && res.triggerInstrumentality) {
          beginInstrumentalitySequence(tickCounter);
        }
      }
    });
  }

  // 4. Block Interaction Hook (MAGI Terminal, EVA Creation Chamber, LCL Tank)
  if (world.afterEvents.playerInteractWithBlock) {
    world.afterEvents.playerInteractWithBlock.subscribe(ev => {
      const player = ev.player;
      const block = ev.block;
      if (!player || !block) return;

      if (block.typeId === "ngtimpact:magi_terminal") {
        openMagiTerminalMenu(player, openInWorldClassifiedArchive);
      } else if (block.typeId === "ngtimpact:eva_assembly_core") {
        const v = validateEvaCreationChamber(block.location);
        player.sendMessage(`§b[EVA CREATION CHAMBER] §f${v.message}`);
      } else if (block.typeId === "ngtimpact:lcl_tank") {
        runLclSyncCalibration(player, tickCounter);
      }
    });
  }

  // 5. Entity Interaction Hook (Adam's Egg Prologue, Lilith Sample Vial, Boarding EVAs, NPCs)
  if (world.afterEvents.playerInteractWithEntity) {
    world.afterEvents.playerInteractWithEntity.subscribe(ev => {
      const player = ev.player;
      const target = ev.target;
      if (!player || !target) return;

      const tid = target.typeId || "";
      if (tid === "ngtimpact:adam_egg") {
        triggerSecondImpactTransition(player);
      } else if (tid === "ngtimpact:lilith") {
        const res = collectLilithSample(player, tickCounter);
        if (res.ok) tryTriggerMonologue("after_terminal_dogma");
      } else if (tid.startsWith("ngtimpact:eva_unit_")) {
        boardEva(player, tid.replace("ngtimpact:", ""));
      } else if (tid.startsWith("ngtimpact:npc_")) {
        interactWithNpc(player, tid.replace("ngtimpact:npc_", ""));
      }
    });
  }

  // 6. Block Placement Tracking (City Rebuilding + AT Field Projectors)
  if (world.afterEvents.playerPlaceBlock) {
    world.afterEvents.playerPlaceBlock.subscribe(ev => {
      const bid = ev.block?.typeId || "";
      const ws = getWorldState();
      if (bid === "ngtimpact:armor_plating_block" || bid === "ngtimpact:nerv_plating" || bid === "ngtimpact:central_dogma_concrete") {
        registerRebuiltCityBlock(1);
      } else if (bid === "ngtimpact:at_field_projector") {
        ws.atProjectorsPowered += 1;
        saveWorldState(ws);
      } else if (bid === "ngtimpact:sync_rate_monitor") {
        ws.watchtowersBuilt += 1;
        saveWorldState(ws);
      }
    });
  }

  // 7. Tick-Budgeted Main Loop (Aternos & Low-End Safe — zero off-thread mutations!)
  system.runInterval(() => {
    tickCounter++;

    // Every tick: advance time-sliced city destruction queue safely (max 96 or 32 blocks/tick)
    tickDestructionQueue();

    // Every 20 ticks (1s): update piloted EVAs, underground full-brightness vision, LCL immersion, blackout timer
    if (tickCounter % 20 === 0) {
      const ws = getWorldState();
      if (ws.blackoutRemainingSec > 0) {
        ws.blackoutRemainingSec = Math.max(0, ws.blackoutRemainingSec - 1);
        saveWorldState(ws);
      }

      for (const player of world.getAllPlayers()) {
        tickPilotedEvaSecond(player, tickCounter);

        // Honest Bedrock underground full-brightness fallback via silent night_vision below Y=48
        if (player.location && player.location.y < 48 && ws.blackoutRemainingSec === 0) {
          try {
            player.addEffect("night_vision", 20 * 14, { amplifier: 0, showParticles: false });
          } catch {
            // Ignore in mock
          }
        }
      }
    }

    // Every 1200 ticks (60s): Operational 24-hour clock, Pre-Invasion Countdown, SEELE night patrols
    if (tickCounter % 1200 === 0) {
      const players = world.getAllPlayers();
      const dim = players.length > 0 ? players[0].dimension : null;
      tickOperationalClockAndSeele(dim);
    }
  }, 1);
}

// Auto-bootstrap when loaded by Minecraft Bedrock Engine
if (typeof world !== "undefined" && world && world.afterEvents) {
  initializeThirdImpactPack();
}

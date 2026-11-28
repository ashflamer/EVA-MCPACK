/**
 * Neon Genesis: Third Impact — Bedrock Edition 26.60 Entry Point
 * Targets: @minecraft/server 2.11.0 & @minecraft/server-ui 2.3.0
 * Features:
 *  - Native 2.11.0 Custom Slash Commands (/ngtimpact:menu, /ngtimpact:config, /ngtimpact:status, /ngtimpact:cmd)
 *  - Auto-provisioned NERV Operations Manual starter item (1-tap GUI hub for touch/controller/PC)
 *  - Auto-equipped EVA Hotbar Skill Items on boarding
 *  - Single-threaded tick-budgeted scheduler (Aternos & Low-End safe)
 */

import {
  world,
  system,
  ItemStack,
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus
} from "@minecraft/server";
import { SPEC } from "./data/specData.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState
} from "./systems/stateManager.js";
import { tickDestructionQueue, registerRebuiltCityBlock, validateEvaCreationChamber } from "./systems/worldBuilder.js";
import { tickPilotedEvaSecond, boardEva, handleEvaControlItem, runLclSyncCalibration } from "./systems/evaSystem.js";
import { damageActiveAngel } from "./systems/angelSystem.js";
import {
  startAntarcticaPrologue,
  triggerSecondImpactTransition,
  tickOperationalClockAndSeele,
  collectLilithSample,
  openMagiTerminalMenu
} from "./systems/storySystem.js";
import { interactWithNpc, tryTriggerMonologue } from "./systems/npcSystem.js";
import { beginInstrumentalitySequence, openInWorldClassifiedArchive } from "./systems/lclRealmSystem.js";
import { handleDebugCommand, openAccessibilityConfigUI, openNervOperationsHub } from "./systems/debugCommands.js";

let tickCounter = 0;

function giveItemSafe(player, itemId, amount = 1) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    if (inv && inv.container) {
      inv.container.addItem(new ItemStack(itemId, amount));
      return true;
    }
  } catch {
    // Fallback via command if container API unavailable
    try {
      player.runCommand(`give @s ${itemId} ${amount}`);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function grantEvaHotbarControls(player) {
  const ctrls = [
    "ngtimpact:eva_ctrl_at_field",
    "ngtimpact:eva_ctrl_primary_strike",
    "ngtimpact:eva_ctrl_weapon_cycle",
    "ngtimpact:eva_ctrl_cable_toggle",
    "ngtimpact:eva_ctrl_radio_panel",
    "ngtimpact:eva_ctrl_eject"
  ];
  for (const id of ctrls) giveItemSafe(player, id, 1);
}

/**
 * Registers native Bedrock 26.60 Custom Slash Commands via system.beforeEvents.startup
 * (since world.beforeEvents.chatSend is not part of @minecraft/server 2.11.0 stable).
 */
function registerNativeCustomCommands() {
  if (!system.beforeEvents || !system.beforeEvents.startup) return;
  system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    if (!customCommandRegistry) return;

    customCommandRegistry.registerCommand(
      {
        name: "ngtimpact:menu",
        description: "Open the NERV Operations Hub (MAGI, Config, EVAs, Archive).",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false
      },
      (origin) => {
        const player = origin.initiator ?? origin.sourceEntity;
        if (!player) return { status: CustomCommandStatus.Failure, message: "Must be run by a player." };
        system.run(() => openNervOperationsHub(player, tickCounter));
        return { status: CustomCommandStatus.Success };
      }
    );

    customCommandRegistry.registerCommand(
      {
        name: "ngtimpact:config",
        description: "Open Accessibility & Low-End/Aternos Performance settings.",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false
      },
      (origin) => {
        const player = origin.initiator ?? origin.sourceEntity;
        if (!player) return { status: CustomCommandStatus.Failure, message: "Must be run by a player." };
        system.run(() => openAccessibilityConfigUI(player));
        return { status: CustomCommandStatus.Success };
      }
    );

    customCommandRegistry.registerCommand(
      {
        name: "ngtimpact:status",
        description: "Show Act, Tokyo-2 City Integrity, Sync Rate, Trauma, and SEELE status.",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false
      },
      (origin) => {
        const player = origin.initiator ?? origin.sourceEntity;
        if (!player) return { status: CustomCommandStatus.Failure, message: "Must be run by a player." };
        system.run(() => handleDebugCommand(player, "!ngtimpact status", tickCounter));
        return { status: CustomCommandStatus.Success };
      }
    );

    customCommandRegistry.registerCommand(
      {
        name: "ngtimpact:cmd",
        description: "Run any Third Impact subcommand (skip-act, spawn-angel, set-sync, trigger-ending, etc.).",
        permissionLevel: CommandPermissionLevel.GameDirectors,
        cheatsRequired: false,
        mandatoryParameters: [
          { name: "subcommand", type: CustomCommandParamType.String }
        ],
        optionalParameters: [
          { name: "arg1", type: CustomCommandParamType.String },
          { name: "arg2", type: CustomCommandParamType.String }
        ]
      },
      (origin, subcommand, arg1, arg2) => {
        const player = origin.initiator ?? origin.sourceEntity;
        if (!player) return { status: CustomCommandStatus.Failure, message: "Must be run by a player." };
        const full = ["!ngtimpact", subcommand, arg1, arg2].filter(Boolean).join(" ");
        system.run(() => handleDebugCommand(player, full, tickCounter));
        return { status: CustomCommandStatus.Success };
      }
    );
  });
}

/**
 * Initializes all Bedrock event listeners and tick-budgeted loops.
 */
export function initializeThirdImpactPack() {
  registerNativeCustomCommands();

  // 1. Player Join: Sync state, show Accessibility notice, give starter NERV Operations Manual, start Act 0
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
      giveItemSafe(player, "ngtimpact:nerv_field_guide", 1);
      giveItemSafe(player, "ngtimpact:empty_sample_vial", 1);
      player.sendMessage(`§9[${SPEC.branding.rename_layer.display_name}] §f${SPEC.branding.accessibility_defaults.content_warning_notice}`);
      player.sendMessage("§b[TIP] §fUse your §eNERV Operations Manual§f item or run §e/ngtimpact:menu§f anytime (works on touch, controller & PC!).");
      if (ws.act === 0) {
        startAntarcticaPrologue(player.dimension, player.location);
      }
    }
  });

  // 2. Optional chatSend hook (only attached if host exposes chatSend; 2.11.0 stable uses /ngtimpact:* custom commands)
  if (world.beforeEvents && world.beforeEvents.chatSend) {
    world.beforeEvents.chatSend.subscribe(ev => {
      if (ev.message && ev.message.startsWith("!ngtimpact")) {
        ev.cancel = true;
        system.run(() => handleDebugCommand(ev.sender, ev.message, tickCounter));
      }
    });
  }

  // 3. Item Use Hook (NERV Manual Hub, EVA Hotbar Skill Controls, Spear of Longinus)
  if (world.afterEvents.itemUse) {
    world.afterEvents.itemUse.subscribe(ev => {
      const player = ev.source;
      const itemId = ev.itemStack?.typeId;
      if (!player || !itemId) return;

      if (itemId.startsWith("ngtimpact:eva_ctrl_")) {
        handleEvaControlItem(player, itemId, tickCounter);
      } else if (itemId === "ngtimpact:nerv_field_guide") {
        openNervOperationsHub(player, tickCounter);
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
        const boarded = boardEva(player, tid.replace("ngtimpact:", ""));
        if (boarded.ok) grantEvaHotbarControls(player);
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
    tickDestructionQueue();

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
            // Safe fallback
          }
        }
      }
    }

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

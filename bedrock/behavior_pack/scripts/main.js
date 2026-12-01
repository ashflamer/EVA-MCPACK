/**
 * Neon Genesis: Third Impact — Bedrock Edition 26.60 Entry Point
 * Targets: @minecraft/server 2.11.0 & @minecraft/server-ui 2.3.0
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
import { tickDestructionQueue, tickStructureBuildQueue, registerRebuiltCityBlock, validateEvaCreationChamber, buildNervHqAndTokyo2, streamEvangelionWorldSector } from "./systems/worldBuilder.js";
import { tickPilotedEvaSecond, tickEvaAssemblyJobsSecond, openEvaManufacturingMenu, boardEva, syncMountedEvaPilot, getEvaCombatStats, handleEvaControlItem, handleDirectWeaponUse, grantEvaHotbarControls, repairEvaSubsystems, reattachEvaLimb, runLclSyncCalibration } from "./systems/evaSystem.js";
import { damageActiveAngel, getActiveEncounter, ensureActiveEncounterForNearbyAngels, handlePilotDisconnect, handlePilotReconnect, advanceRecoveryCampaignClock, tickActiveAngelAISecond } from "./systems/angelSystem.js";
import {
  startAntarcticaPrologue,
  triggerSecondImpactTransition,
  tickOperationalClockAndSeele,
  collectLilithSample,
  openMagiTerminalMenu,
  openStoryCampaignDialog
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
    try {
      player.runCommand(`give @s ${itemId} ${amount}`);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

const DIRECT_WEAPONS = new Set([
  "ngtimpact:progressive_knife",
  "ngtimpact:pallet_rifle",
  "ngtimpact:positron_rifle",
  "ngtimpact:at_field_blade",
  "ngtimpact:spear_of_longinus"
]);

/**
 * Vanilla Minecraft hostile mobs suppressed by default (Evangelion-Only Mode: ws.config.suppressVanillaHostiles = true).
 * Passive animals, villagers, players, and ALL `ngtimpact:*` Evangelion entities are NEVER suppressed!
 * Players can turn this OFF anytime in `/ngtimpact:config`.
 */
export const VANILLA_HOSTILE_MOBS = new Set([
  "minecraft:zombie",
  "minecraft:zombie_villager",
  "minecraft:zombie_villager_v2",
  "minecraft:husk",
  "minecraft:drowned",
  "minecraft:skeleton",
  "minecraft:stray",
  "minecraft:bogged",
  "minecraft:wither_skeleton",
  "minecraft:creeper",
  "minecraft:spider",
  "minecraft:cave_spider",
  "minecraft:enderman",
  "minecraft:witch",
  "minecraft:slime",
  "minecraft:magma_cube",
  "minecraft:phantom",
  "minecraft:pillager",
  "minecraft:vindicator",
  "minecraft:evocation_illager",
  "minecraft:ravager",
  "minecraft:vex",
  "minecraft:silverfish",
  "minecraft:endermite",
  "minecraft:breeze",
  "minecraft:warden",
  "minecraft:ghast",
  "minecraft:blaze",
  "minecraft:hoglin",
  "minecraft:zoglin",
  "minecraft:piglin_brute",
  "minecraft:shulker",
  "minecraft:guardian",
  "minecraft:elder_guardian",
  "minecraft:creaking"
]);

export function isVanillaHostileMob(typeId) {
  return typeof typeId === "string" && VANILLA_HOSTILE_MOBS.has(typeId);
}

export function enforceHostileMobSuppression(entity) {
  if (!entity || !isVanillaHostileMob(entity.typeId)) return false;
  const ws = getWorldState();
  if (ws.config.suppressVanillaHostiles === false) return false;
  try {
    if (typeof entity.remove === "function") {
      entity.remove();
      return true;
    }
  } catch {}
  return false;
}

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
        mandatoryParameters: [{ name: "subcommand", type: CustomCommandParamType.String }],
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

export function initializeThirdImpactPack() {
  registerNativeCustomCommands();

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
      // If campaign already started by another player, mark late-joiner WITHOUT resetting Act or progress!
      const isLateJoin = ws.act > 0 || ws.angelsDefeated.length > 0 || Boolean(ws.activeEncounterSync) || ws.recovery.active;
      ps.joinedMidCampaign = isLateJoin;
      savePilotState(player, ps);
      giveItemSafe(player, "ngtimpact:nerv_field_guide", 1);
      giveItemSafe(player, "ngtimpact:empty_sample_vial", 1);
      player.sendMessage(`§9[${SPEC.branding.rename_layer.display_name}] §f${SPEC.branding.accessibility_defaults.content_warning_notice}`);
      player.sendMessage("§b[TIP] §fUse your §eNERV Operations Manual§f item or run §e/ngtimpact:menu§f anytime! (§aBoard Nearest EVA§f & §eStory Campaign§f inside!)");
      if (ws.act === 0 && !isLateJoin) {
        startAntarcticaPrologue(player.dimension, player.location);
        // Also immediately build Tokyo-2, NERV HQ, 54-blk EVA Cage, Volcano, Terminal Dogma & ALL 6 NERV NPCs
        // right inside loaded chunks (x+20) so players ALWAYS see the custom world & NPCs right away!
        buildNervHqAndTokyo2(player.dimension, player.location, { survivalMode: true });
        if (typeof system?.runTimeout === "function") {
          system.runTimeout(() => {
            try { openStoryCampaignDialog(player); } catch {}
          }, 80);
        }
      } else if (isLateJoin) {
        handlePilotReconnect(player, tickCounter);
      }
    } else {
      // Returning pilot reconnecting — restore saved progress & resume paused battle without replaying old lines!
      handlePilotReconnect(player, tickCounter);
    }
  });

  if (world.afterEvents.playerLeave) {
    world.afterEvents.playerLeave.subscribe(ev => {
      handlePilotDisconnect(ev.playerId, ev.playerName || "Pilot", tickCounter);
    });
  }

  if (world.beforeEvents && world.beforeEvents.chatSend) {
    world.beforeEvents.chatSend.subscribe(ev => {
      if (ev.message && ev.message.startsWith("!ngtimpact")) {
        ev.cancel = true;
        system.run(() => handleDebugCommand(ev.sender, ev.message, tickCounter));
      }
    });
  }

  if (world.afterEvents.itemUse) {
    world.afterEvents.itemUse.subscribe(ev => {
      const player = ev.source;
      const itemId = ev.itemStack?.typeId;
      if (!player || !itemId) return;

      if (itemId.startsWith("ngtimpact:eva_ctrl_")) {
        handleEvaControlItem(player, itemId, tickCounter, (t) => beginInstrumentalitySequence(t, { autoPromptUI: true }));
      } else if (itemId === "ngtimpact:nerv_field_guide") {
        openNervOperationsHub(player, tickCounter);
      } else if (itemId === "ngtimpact:eva_repair_kit") {
        const ps = getPilotState(player);
        const targetEva = ps.pilotingEvaId || (ps.isLilithPilot ? "eva_unit_01" : "eva_unit_00");
        repairEvaSubsystems(player, targetEva, 35, "eva_repair_kit", tickCounter);
      } else if (itemId === "ngtimpact:eva_replacement_arm" || itemId === "ngtimpact:eva_replacement_leg") {
        reattachEvaLimb(player, itemId, null, tickCounter);
      } else if (DIRECT_WEAPONS.has(itemId)) {
        const res = handleDirectWeaponUse(player, itemId, tickCounter);
        if (res && res.triggerInstrumentality) {
          beginInstrumentalitySequence(tickCounter, { autoPromptUI: true });
        }
      }
    });
  }

  if (world.afterEvents.entityHitEntity) {
    world.afterEvents.entityHitEntity.subscribe(ev => {
      const attacker = ev.damagingEntity;
      if (!attacker || attacker.typeId !== "minecraft:player") return;
      syncMountedEvaPilot(attacker);
      try {
        const eq = attacker.getComponent("minecraft:equippable");
        const held = eq && typeof eq.getEquipment === "function" ? eq.getEquipment("Mainhand") : null;
        const heldId = held?.typeId;
        if (heldId === "ngtimpact:progressive_knife" || heldId === "ngtimpact:at_field_blade" || heldId === "ngtimpact:spear_of_longinus") {
          const res = handleDirectWeaponUse(attacker, heldId, tickCounter);
          if (res && res.triggerInstrumentality) {
            beginInstrumentalitySequence(tickCounter, { autoPromptUI: true });
          }
          return;
        }
        // Any EVA pilot punching an Angel directly with EVA fists still deals real multiplayer combat damage!
        const ps = getPilotState(attacker);
        const target = ev.hitEntity;
        if (ps.pilotingEvaId && target && typeof target.typeId === "string" && (target.typeId.startsWith("ngtimpact:angel_") || target.typeId === "ngtimpact:mp_eva_s2")) {
          const enc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(attacker.dimension, attacker.location);
          if (enc) {
            const dmg = Math.max(12, Math.round(18 * getEvaCombatStats(attacker).damageMultiplier));
            const res = damageActiveAngel(attacker, dmg, "eva_fists", attacker.dimension, tickCounter);
            attacker.sendMessage(`§b[EVA MELEE STRIKE] §fHit ${enc.spec.name} for §e${dmg} DMG§f${res.remainingHp !== undefined ? ` §7(${res.remainingHp}/${enc.maxHp} HP)` : ""}!`);
            if (res && res.triggerInstrumentality) {
              beginInstrumentalitySequence(tickCounter, { autoPromptUI: true });
            }
          }
        }
      } catch {}
    });
  }

  if (world.afterEvents.playerInteractWithBlock) {
    world.afterEvents.playerInteractWithBlock.subscribe(ev => {
      const player = ev.player;
      const block = ev.block;
      if (!player || !block) return;

      if (block.typeId === "ngtimpact:magi_terminal") {
        openMagiTerminalMenu(player, openInWorldClassifiedArchive);
      } else if (block.typeId === "ngtimpact:eva_assembly_core") {
        openEvaManufacturingMenu(player, block.location, tickCounter);
      } else if (block.typeId === "ngtimpact:lcl_tank") {
        runLclSyncCalibration(player, tickCounter);
      }
    });
  }

  if (world.afterEvents.playerInteractWithEntity) {
    world.afterEvents.playerInteractWithEntity.subscribe(ev => {
      const player = ev.player;
      const target = ev.target;
      if (!player || !target) return;

      const tid = target.typeId || "";
      if (tid === "ngtimpact:adam_egg") {
        // Always extract Adam Samples cleanly when interacting with Adam's Egg!
        giveItemSafe(player, "ngtimpact:adam_sample", 3);
        player.sendMessage("§e[ADAM SAMPLE EXTRACTED] §fCollected §b3x Adam Sample§f from Adam's Egg for EVA manufacturing!");
        triggerSecondImpactTransition(player);
      } else if (tid === "ngtimpact:lilith") {
        const res = collectLilithSample(player, tickCounter);
        if (res.ok) {
          giveItemSafe(player, "ngtimpact:lilith_sample", 1);
          tryTriggerMonologue("after_terminal_dogma");
        }
      } else if (tid.startsWith("ngtimpact:eva_unit_")) {
        const evaId = tid.replace("ngtimpact:", "");
        try {
          const eq = player.getComponent && player.getComponent("minecraft:equippable");
          const held = eq && typeof eq.getEquipment === "function" ? eq.getEquipment("Mainhand") : null;
          if (held && (held.typeId === "ngtimpact:eva_replacement_arm" || held.typeId === "ngtimpact:eva_replacement_leg")) {
            reattachEvaLimb(player, held.typeId, evaId, tickCounter);
            return;
          }
        } catch {}
        const boarded = boardEva(player, evaId, { fromMountedEntity: true, allowTeammateShare: true });
        if (boarded.ok) grantEvaHotbarControls(player);
      } else if (tid.startsWith("ngtimpact:npc_")) {
        interactWithNpc(player, tid.replace("ngtimpact:npc_", ""));
      }
    });
  }

  if (world.afterEvents.playerPlaceBlock) {
    world.afterEvents.playerPlaceBlock.subscribe(ev => {
      const bid = ev.block?.typeId || "";
      const player = ev.player;
      const ws = getWorldState();
      if (bid === "ngtimpact:armor_plating_block" || bid === "ngtimpact:nerv_plating" || bid === "ngtimpact:central_dogma_concrete") {
        registerRebuiltCityBlock(1);
      } else if (bid === "ngtimpact:umbilical_power_station") {
        const wasOff = !ws.nervHqPowered;
        ws.nervHqPowered = true;
        saveWorldState(ws);
        if (player && wasOff) {
          player.sendMessage("§a[NERV POWER RESTORED] §fUmbilical Power Station online! NERV HQ & Geofront grid energized!");
        }
      } else if (bid === "ngtimpact:magi_terminal") {
        if (player) player.sendMessage("§b[MAGI ONLINE] §fMAGI Supercomputer Terminal installed! Interact with it to unlock NERV research.");
      } else if (bid === "ngtimpact:lcl_tank") {
        if (player) player.sendMessage("§b[LCL BAY READY] §fLCL Immersion Tank installed! Interact with it to run Sync Calibration.");
      } else if (bid === "ngtimpact:eva_assembly_core") {
        const v = validateEvaCreationChamber(ev.block.location, ev.block.dimension);
        if (player) {
          player.sendMessage(
            v.valid
              ? `§a[EVA CREATION BAY READY] §f${v.message} Interact with the Assembly Core to manufacture EVA Units 00/01/02!`
              : `§e[EVA BAY NEEDS WORK] §f${v.message}`
          );
        }
      } else if (bid === "ngtimpact:at_field_projector") {
        ws.atProjectorsPowered += 1;
        saveWorldState(ws);
        if (player) player.sendMessage(`§b[TOKYO-2 DEFENSE] §fA.T. Field Projector active (${ws.atProjectorsPowered} online — reduces Angel city destruction by 40%!).`);
      } else if (bid === "ngtimpact:positron_cannon_platform") {
        ws.atProjectorsPowered += 1;
        saveWorldState(ws);
        if (player) player.sendMessage("§b[TOKYO-2 DEFENSE] §fPositron Cannon Platform deployed!");
      } else if (bid === "ngtimpact:sync_rate_monitor") {
        ws.watchtowersBuilt += 1;
        saveWorldState(ws);
      }
    });
  }

  if (world.afterEvents.entitySpawn) {
    world.afterEvents.entitySpawn.subscribe(ev => {
      if (ev && ev.entity) {
        enforceHostileMobSuppression(ev.entity);
      }
    });
  }

  system.runInterval(() => {
    tickCounter++;
    tickStructureBuildQueue();
    tickDestructionQueue();

    // Fast 10-tick (0.5s) multiplayer EVA Entry Plug auto-sync — guarantees Players 1, 2 & 3
    // IMMEDIATELY enter Entry Plug mode with invisibility & weapon authorization on ANY EVA!
    if (tickCounter % 10 === 0) {
      for (const p of world.getAllPlayers()) {
        syncMountedEvaPilot(p);
      }
    }

    if (tickCounter % 20 === 0) {
      advanceRecoveryCampaignClock(20, tickCounter);
      const ws = getWorldState();
      if (ws.blackoutRemainingSec > 0) {
        ws.blackoutRemainingSec = Math.max(0, ws.blackoutRemainingSec - 1);
        saveWorldState(ws);
      }

      const allPlayers = world.getAllPlayers();
      const primaryDim = allPlayers.length > 0 ? allPlayers[0].dimension : null;
      tickEvaAssemblyJobsSecond(primaryDim, tickCounter);
      tickActiveAngelAISecond(primaryDim, tickCounter);

      for (const player of allPlayers) {
        tickPilotedEvaSecond(player, tickCounter);
        if (tickCounter % 40 === 0) {
          streamEvangelionWorldSector(player);
        }
        if (player.location && player.location.y < 48 && ws.blackoutRemainingSec === 0) {
          try {
            player.addEffect("night_vision", 400, { amplifier: 0, showParticles: false });
          } catch {}
        }
      }

      // Low-overhead 5-second local sweep (64-block radius) for Vanilla Hostile Mob Suppression (zero Aternos lag!)
      if (tickCounter % 100 === 0 && ws.config.suppressVanillaHostiles !== false && primaryDim && typeof primaryDim.getEntities === "function" && allPlayers[0]?.location) {
        try {
          for (const ent of primaryDim.getEntities({ location: allPlayers[0].location, maxDistance: 64, excludeTypes: ["minecraft:player"] })) {
            enforceHostileMobSuppression(ent);
          }
        } catch {}
      }
    }

    if (tickCounter % 1200 === 0) {
      const players = world.getAllPlayers();
      const dim = players.length > 0 ? players[0].dimension : null;
      tickOperationalClockAndSeele(dim);
    }
  }, 1);
}

if (typeof world !== "undefined" && world && world.afterEvents) {
  initializeThirdImpactPack();
}

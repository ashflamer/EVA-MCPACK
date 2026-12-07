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
import { tickPilotedEvaSecond, tickNpcCoPilotEvas, tickEvaAssemblyJobsSecond, openEvaManufacturingMenu, boardEva, boardNearestEva, syncMountedEvaPilot, syncPilotHeldWeaponToEva, getEvaCombatStats, handleEvaControlItem, handleDirectWeaponUse, grantEvaHotbarControls, repairEvaSubsystems, reattachEvaLimb, runLclSyncCalibration, trainWithDummySystem, deployVolcanoMissionEva } from "./systems/evaSystem.js";
import { spawnAngelEncounter, damageActiveAngel, getActiveEncounter, ensureActiveEncounterForNearbyAngels, handlePilotDisconnect, handlePilotReconnect, advanceRecoveryCampaignClock, tickActiveAngelAISecond } from "./systems/angelSystem.js";
import {
  startAntarcticaPrologue,
  triggerSecondImpactTransition,
  tickOperationalClockAndSeele,
  tickCampaignScheduleSecond,
  launchNextStoryMission,
  collectLilithSample,
  openMagiTerminalMenu,
  openStoryCampaignDialog,
  useSdatPlayer,
  openShinjiStoryJournal,
  assignSquadPersonaOnJoin,
  ensureSquadEvasReady,
  syncSquadNpcFill,
  advanceUnitCommandProgress
} from "./systems/storySystem.js";
import { interactWithNpc, tryTriggerMonologue } from "./systems/npcSystem.js";
import {
  beginInstrumentalitySequence,
  openInWorldClassifiedArchive,
  startSeeleMpEvaFinale,
  tickSeeleMpEvaFinaleSecond
} from "./systems/lclRealmSystem.js";
import { handleDebugCommand, openAccessibilityConfigUI, openNervOperationsHub } from "./systems/debugCommands.js";

let tickCounter = 0;

function openCampaignBriefing(player, currentTick = tickCounter) {
  const now = Math.max(Number(getWorldState().campaignClockTicks || 0), Number(currentTick || 0));
  openStoryCampaignDialog(
    player,
    pilot => launchNextStoryMission(pilot, now, {
      onSpawnAngel: spawnAngelEncounter,
      onLaunchFinale: (dimension, campaignTick, location) => startSeeleMpEvaFinale(dimension, campaignTick, location)
    }),
    pilot => openNervOperationsHub(pilot, currentTick),
    pilot => deployVolcanoMissionEva(pilot, null, now)
  );
}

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

function consumeItemSafe(player, itemId, amount = 1) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    const cont = inv?.container;
    if (cont && typeof cont.getItem === "function" && typeof cont.size === "number") {
      let remaining = amount;
      for (let i = 0; i < cont.size && remaining > 0; i++) {
        const it = cont.getItem(i);
        if (it && it.typeId === itemId) {
          const take = Math.min(it.amount, remaining);
          if (it.amount <= take) cont.setItem(i, undefined);
          else {
            it.amount -= take;
            cont.setItem(i, it);
          }
          remaining -= take;
        }
      }
      return remaining === 0;
    }
    if (Array.isArray(player.inventoryItems)) {
      const idx = player.inventoryItems.findIndex(it => it && it.typeId === itemId);
      if (idx >= 0) {
        player.inventoryItems.splice(idx, 1);
        return true;
      }
      return false;
    }
  } catch {}
  try {
    player.runCommand(`clear @s ${itemId} 0 ${amount}`);
    return true;
  } catch {
    return false;
  }
}

function hasItemSafe(player, itemId) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    const cont = inv?.container;
    if (cont && typeof cont.getItem === "function" && typeof cont.size === "number") {
      for (let i = 0; i < cont.size; i++) {
        const it = cont.getItem(i);
        if (it && it.typeId === itemId && it.amount > 0) return true;
      }
      return false;
    }
    if (Array.isArray(player.inventoryItems)) {
      return player.inventoryItems.some(it => it && it.typeId === itemId && (it.amount ?? 1) > 0);
    }
    const eq = player.getComponent && player.getComponent("minecraft:equippable");
    const held = eq && typeof eq.getEquipment === "function" ? eq.getEquipment("Mainhand") : null;
    if (held && held.typeId === itemId) return true;
  } catch {}
  return false;
}

/**
 * Reliable Glass Vial Extraction Handler — works via BOTH Entity Interact AND ItemUse near Adam's Egg or Lilith!
 */
export function useEmptyVialOnSampleTarget(player, targetEntity, currentTick = 0) {
  if (!player) return { ok: false, reason: "no_player" };
  let target = targetEntity;
  if (!target && player.dimension && typeof player.dimension.getEntities === "function" && player.location) {
    try {
      const nearby = player.dimension.getEntities({ location: player.location, maxDistance: 14 });
      target = nearby.find(e => e.typeId === "ngtimpact:adam_egg" || e.typeId === "ngtimpact:lilith") || null;
    } catch {}
  }
  if (!target) {
    player.sendMessage("§e[EMPTY GLASS VIAL] §fWalk close to §eAdam's Egg§f (Antarctica) or §cLilith§f (Terminal Dogma) and press Interact/Use to automatically fill the vial!");
    return { ok: false, reason: "no_target_in_range" };
  }

  if (target.typeId === "ngtimpact:adam_egg") {
    if (!hasItemSafe(player, "ngtimpact:empty_sample_vial") || !consumeItemSafe(player, "ngtimpact:empty_sample_vial", 1)) {
      player.sendMessage("§c[ANTARCTIC SAMPLE LOCKED] §fBring an Empty Sample Vial to Adam's Egg before the expedition can extract the sample.");
      return { ok: false, reason: "empty_vial_required" };
    }
    giveItemSafe(player, "ngtimpact:adam_sample", 3);
    try { player.playSound("random.orb", { volume: 1.0, pitch: 1.2 }); } catch {}
    player.sendMessage("§a[VIAL FILLED — ADAM SAMPLE] §fEmpty Glass Vial filled with §e3x Adam Sample§f! Initiating Act 1 transition...");
    triggerSecondImpactTransition(player);
    return { ok: true, sample: "ngtimpact:adam_sample", actTransitioned: true };
  }

  if (target.typeId === "ngtimpact:lilith") {
    const hasVial = hasItemSafe(player, "ngtimpact:empty_sample_vial");
    const res = collectLilithSample(player, currentTick, { viaGlassVial: hasVial });
    if (res.ok) {
      if (hasVial) consumeItemSafe(player, "ngtimpact:empty_sample_vial", 1);
      giveItemSafe(player, "ngtimpact:lilith_sample", 1);
      try { player.playSound("random.orb", { volume: 1.0, pitch: 0.9 }); } catch {}
      player.sendMessage("§d[VIAL FILLED — LILITH SAMPLE] §fGlass Vial filled with §cLilith Sample§f! §dEVA-01§f unlocked for manufacturing!");
      tryTriggerMonologue("after_terminal_dogma");
      return { ok: true, sample: "ngtimpact:lilith_sample" };
    }
    return res;
  }

  return { ok: false, reason: "unsupported_target" };
}

const DIRECT_WEAPONS = new Set([
  "ngtimpact:at_field_emitter",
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

      // Auto-assign 3-Pilot Co-Op Squad role: Player 1 = Shinji (01), Player 2 = Rei (00), Player 3 = Asuka (02)!
      const persona = assignSquadPersonaOnJoin(player);
      giveItemSafe(player, "ngtimpact:gendo_letter", 1);
      giveItemSafe(player, "ngtimpact:sdat_player", 1);
      giveItemSafe(player, persona.plugsuitItem, 1);
      giveItemSafe(player, "ngtimpact:nerv_field_guide", 1);
      giveItemSafe(player, "ngtimpact:empty_sample_vial", 1);
      try {
        player.onScreenDisplay?.setTitle(`${persona.color}§l${persona.name.toUpperCase()} — ${persona.designation.toUpperCase()}`, {
          subtitle: `§6Assigned ${persona.unitName} • Use Gendo's Letter for Story & Co-Op Squad`,
          fadeInDuration: 10,
          stayDuration: 80,
          fadeOutDuration: 20
        });
      } catch {}
      player.sendMessage(`§9[${SPEC.branding.rename_layer.display_name}] §f${SPEC.branding.accessibility_defaults.content_warning_notice}`);
      player.sendMessage(`${persona.color}[${persona.name.toUpperCase()} — ${persona.designation.toUpperCase()}] §fAssigned §e${persona.unitName}§f! Equipped §eGendo's Letter§f (12-Episode Story & Co-Op Squad), §bSDAT Player§f & your wearable §9Plugsuit§f (Chest slot)!`);
      if (ws.act === 0 && !isLateJoin) {
        // Act 0 spawns ONLY the Antarctica Expedition Dome here; Tokyo-2 & Underground Central Dogma
        // build FAR, FAR AWAY (+2400, +2400) when the player fills the Glass Vial on Adam's Egg!
        startAntarcticaPrologue(player.dimension, player.location);
        if (typeof system?.runTimeout === "function") {
          system.runTimeout(() => {
            try { openCampaignBriefing(player, tickCounter); } catch {}
          }, 80);
        }
      } else if (isLateJoin) {
        // Teleport late-joining co-op friend straight to Central Dogma & ready their assigned EVA!
        const latestWs = getWorldState();
        const dogma = latestWs.centralDogmaOrigin || latestWs.hqOrigin;
        if (dogma) {
          try { player.teleport({ x: dogma.x, y: dogma.y + 1, z: dogma.z }); } catch {}
          if (player.dimension) ensureSquadEvasReady(player.dimension, latestWs, [persona.unitId]);
        }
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
      syncSquadNpcFill();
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
      } else if (itemId === "ngtimpact:sdat_player") {
        useSdatPlayer(player, tickCounter);
      } else if (itemId === "ngtimpact:gendo_letter") {
        openShinjiStoryJournal(
          player,
          (dim, aid, pos, options) => spawnAngelEncounter(aid, dim, pos, options),
          (p) => { const r = boardNearestEva(p, tickCounter); if (r?.ok) grantEvaHotbarControls(p); return r; },
          (p) => openCampaignBriefing(p, tickCounter)
        );
      } else if (itemId === "ngtimpact:empty_sample_vial") {
        useEmptyVialOnSampleTarget(player, null, tickCounter);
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
        const ps = getPilotState(player);
        if (ps.pilotingEvaId && res && res.hit) {
          advanceUnitCommandProgress(ps.pilotingEvaId, 20, tickCounter);
        }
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
        // Punching / attacking a Dummy System Training Drone ALSO triggers Dummy Sync Training (+10% Sync)!
        const target = ev.hitEntity;
        if (target && target.typeId === "ngtimpact:training_drone") {
          trainWithDummySystem(attacker, tickCounter);
          return;
        }
        const eq = attacker.getComponent("minecraft:equippable");
        const held = eq && typeof eq.getEquipment === "function" ? eq.getEquipment("Mainhand") : null;
        const heldId = held?.typeId;
        if (heldId && DIRECT_WEAPONS.has(heldId)) {
          const res = handleDirectWeaponUse(attacker, heldId, tickCounter);
          if (res && res.triggerInstrumentality) {
            beginInstrumentalitySequence(tickCounter, { autoPromptUI: true });
          }
          return;
        }
        // Any EVA pilot punching an Angel directly with EVA fists still deals real multiplayer combat damage!
        const ps = getPilotState(attacker);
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
        const ws = getWorldState();
        if (!ws.nervHqPowered) {
          player.sendMessage("§c[MAGI OFFLINE] §fRestore NERV HQ power with an Umbilical Power Station before activating the MAGI Terminal.");
          return;
        }
        if (!ws.magiTerminalOnline) {
          ws.magiTerminalOnline = true;
          saveWorldState(ws);
          player.sendMessage("§b[MAGI ONLINE] §fMelchior-1, Balthasar-2, and Casper-3 accept the pilot's credentials.");
        }
        openMagiTerminalMenu(player, openInWorldClassifiedArchive);
      } else if (block.typeId === "ngtimpact:eva_assembly_core") {
        openEvaManufacturingMenu(player, block.location, tickCounter);
      } else if (block.typeId === "ngtimpact:lcl_tank") {
        runLclSyncCalibration(player, tickCounter);
      } else if (block.typeId === "ngtimpact:sync_rate_monitor") {
        trainWithDummySystem(player, tickCounter);
      }
    });
  }

  const lastEntityInteractTick = new Map();
  function dispatchEntityInteract(player, target) {
    if (!player || !target) return;
    const tid = target.typeId || "";
    const dedupKey = `${player.id}:${tid}`;
    const prevTick = lastEntityInteractTick.get(dedupKey) ?? -999;
    if (tickCounter - prevTick >= 0 && tickCounter - prevTick < 8 && tickCounter > 0) return;
    lastEntityInteractTick.set(dedupKey, tickCounter);

    if (tid === "ngtimpact:adam_egg" || tid === "ngtimpact:lilith") {
      useEmptyVialOnSampleTarget(player, target, tickCounter);
    } else if (tid === "ngtimpact:training_drone") {
      trainWithDummySystem(player, tickCounter);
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
      // NEVER mark fromMountedEntity: true before Bedrock's rideable component actually confirms riding — prevents throwing the player out!
      const boarded = boardEva(player, evaId, { fromMountedEntity: false, allowTeammateShare: true, currentTick: tickCounter });
      if (boarded.ok) grantEvaHotbarControls(player);
    } else if (tid.startsWith("ngtimpact:npc_")) {
      interactWithNpc(
        player,
        tid.replace("ngtimpact:npc_", ""),
        tickCounter,
        (dim, aid, pos) => spawnAngelEncounter(aid, dim, pos),
        (p) => { const r = boardNearestEva(p, tickCounter); if (r?.ok) grantEvaHotbarControls(p); return r; }
      );
    }
  }

  // Dual-hook (beforeEvents + afterEvents) so mobile touch & PC ALWAYS open NPCs, Training Grounds, Adam's Egg & Lilith!
  if (world.beforeEvents && world.beforeEvents.playerInteractWithEntity) {
    world.beforeEvents.playerInteractWithEntity.subscribe(ev => {
      const player = ev.player;
      const target = ev.target;
      const tid = target?.typeId || "";
      if (tid.startsWith("ngtimpact:npc_") || tid === "ngtimpact:training_drone" || tid === "ngtimpact:adam_egg" || tid === "ngtimpact:lilith") {
        if (typeof system?.run === "function") {
          system.run(() => dispatchEntityInteract(player, target));
        } else {
          dispatchEntityInteract(player, target);
        }
      }
    });
  }

  if (world.afterEvents.playerInteractWithEntity) {
    world.afterEvents.playerInteractWithEntity.subscribe(ev => {
      dispatchEntityInteract(ev.player, ev.target);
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
        ws.magiTerminalOnline = Boolean(ws.nervHqPowered);
        saveWorldState(ws);
        if (player) player.sendMessage(
          ws.magiTerminalOnline
            ? "§b[MAGI ONLINE] §fMAGI Terminal installed and connected to NERV's restored power grid."
            : "§c[MAGI STANDBY] §fTerminal installed; restore NERV HQ power before bringing MAGI online."
        );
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

    // Fast 10-tick (0.5s) multiplayer EVA Entry Plug auto-sync + Autonomous AI NPC Co-Pilot EVAs!
    if (tickCounter % 10 === 0) {
      const players10 = world.getAllPlayers();
      for (const p of players10) {
        syncMountedEvaPilot(p);
        syncPilotHeldWeaponToEva(p, tickCounter);
      }
      if (players10.length > 0 && players10[0].dimension) {
        tickNpcCoPilotEvas(players10[0].dimension, tickCounter);
        // 10-tick steering keeps yaw and velocity updates frequent enough to look smooth on low-FPS clients.
        tickActiveAngelAISecond(players10[0].dimension, tickCounter);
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
      tickEvaAssemblyJobsSecond(primaryDim, ws.campaignClockTicks);
      tickCampaignScheduleSecond(primaryDim, ws.campaignClockTicks);
      tickSeeleMpEvaFinaleSecond(primaryDim, ws.campaignClockTicks);

      for (const player of allPlayers) {
        tickPilotedEvaSecond(player, tickCounter);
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

/**
 * Debug, Admin & Accessibility Configuration Commands (Bedrock 26.60)
 * Chat command prefix: !ngtimpact <subcommand>
 * Implements: skip-act, spawn-angel, set-sync, set-trauma, trigger-cutscene,
 * trigger-ending, admin reassign-lilith, config, status, magi, archive, test-all.
 */

import { world } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState,
  assignLilithPilot
} from "./stateManager.js";
import { triggerCutscene } from "./cutsceneSystem.js";
import { spawnAngelEncounter, neutralizeAngelAtField, damageActiveAngel, applyAngel9Choice } from "./angelSystem.js";
import { openMagiTerminalMenu, triggerSecondImpactTransition, collectLilithSample, performSpearSyncSacrifice, openStoryCampaignDialog, getCurrentStoryMission, launchNextStoryMission } from "./storySystem.js";
import { beginInstrumentalitySequence, resolveEnding, openInWorldClassifiedArchive, startSeeleMpEvaFinale, presentFinalTitleCardAndFinishCampaign } from "./lclRealmSystem.js";
import { boardEva, boardNearestEva, grantEvaHotbarControls, repairEvaSubsystems, deployEvaDuringRecovery, openEvaManufacturingMenu, toggleEvaCameraMode, trainWithDummySystem, deployVolcanoMissionEva } from "./evaSystem.js";
import { buildNervHqAndTokyo2, findGroundY, flattenLocalBattleArena } from "./worldBuilder.js";
import { computeCombatReadiness, ritsukoPreBattleBriefing } from "./tacticalAdvisor.js";
import { SPEC } from "../data/specData.js";

export function openRecoveryAndReadinessUI(player, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const evaId = ps.pilotingEvaId || (ps.isLilithPilot ? "eva_unit_01" : "eva_unit_00");
  const targetId = ws.activeAngelId || ws.recovery.preservedAngelId || "sachiel";
  const est = computeCombatReadiness({ player, evaId, angelId: targetId });
  const daysLeft = ws.recovery.active
    ? Math.max(0, (ws.recovery.endsAtCampaignTick - ws.campaignClockTicks) / 24000).toFixed(1)
    : "0.0";
  const topFactors = est.factors.slice(0, 5).map(f => `${f.delta >= 0 ? "+" : ""}${f.delta}: ${f.detail}`).join("\n");

  const form = new ActionFormData()
    .title("TACTICAL READINESS & 10-DAY RECOVERY")
    .body(
      `Battle State: ${ws.battleState} | Recovery Active: ${ws.recovery.active ? `YES (${daysLeft} MC days left)` : "NO"}\n` +
      `Target: ${est.targetName} [${est.targetClassification}]\n` +
      `EVA: ${evaId} (Avg Integrity ${est.avgEvaIntegrity}%) | Win Est: ${est.winProbability}% (Grade ${est.readinessGrade})\n\n` +
      `${topFactors}`
    )
    .button("Path A: Repair EVA Subsystems (+40% Maintenance)")
    .button("Path B: Deploy Early (Accept Remaining Damage Risk)")
    .button("Request Ritsuko Full Voice Briefing")
    .button("Close");

  form.show(player).then(res => {
    if (res.canceled || res.selection === 3) return;
    if (res.selection === 0) repairEvaSubsystems(player, evaId, 40, "maintenance_terminal", currentTick);
    else if (res.selection === 1) deployEvaDuringRecovery(player, evaId, true, currentTick);
    else if (res.selection === 2) ritsukoPreBattleBriefing(player, targetId, currentTick);
  }).catch(() => {});
}

function resolveFastTravelDestination(ws, locationId) {
  switch (locationId) {
    case "antarctica_site": return ws.antarcticaOrigin || { x: 0, y: 70, z: 0 };
    case "tokyo2_perimeter": return ws.hqOrigin ? { x: ws.hqOrigin.x, y: ws.hqOrigin.y + 1, z: ws.hqOrigin.z + 38 } : null;
    case "nerv_hq_bridge": return ws.centralDogmaOrigin || ws.hqOrigin;
    case "geofront_dome": return ws.centralDogmaOrigin || ws.hqOrigin;
    case "maintenance_bay": return ws.evaBayOrigin;
    case "terminal_dogma": return ws.terminalDogmaOrigin;
    case "volcanic_site": return ws.volcanoOrigin;
    case "un_carrier": return ws.gaghielCarrierOrigin;
    default: return null;
  }
}

export function openWorldMapAndGuideUI(player) {
  const ws = getWorldState();
  const locs = (SPEC.recovery?.world_locations || [])
    .map(l => `${ws.discoveredLocations.includes(l.id) ? "[✓]" : "[?]"} ${l.name} (${l.coords.join(", ")}) [${l.continuity}]`)
    .join("\n");
  const ores = (SPEC.materials?.ores || [])
    .map(o => `- ${o.name} (Y ${o.bedrock_min_y ?? o.min_y}..${o.bedrock_max_y ?? o.max_y} | ${(o.pickaxe_tier || "iron").toUpperCase()} Pickaxe): ${o.use}`)
    .join("\n");

  const liveCoords = [];
  if (ws.hqOrigin) liveCoords.push(`NERV HQ Shell: (${ws.hqOrigin.x}, ${ws.hqOrigin.y}, ${ws.hqOrigin.z}) — Power: ${ws.nervHqPowered ? "ONLINE" : "OFFLINE (craft & place Umbilical Power Station!)"}`);
  if (ws.evaBayOrigin) liveCoords.push(`EVA Cage Pad: (${ws.evaBayOrigin.x}, ${ws.evaBayOrigin.y}, ${ws.evaBayOrigin.z})`);
  if (ws.terminalDogmaOrigin && ws.discoveredLocations.includes("terminal_dogma")) liveCoords.push(`Terminal Dogma (Lilith): (${ws.terminalDogmaOrigin.x}, ${ws.terminalDogmaOrigin.y}, ${ws.terminalDogmaOrigin.z})`);
  if (ws.volcanoOrigin && ws.discoveredLocations.includes("volcanic_site")) liveCoords.push(`Mt. Hakone Volcano: (${ws.volcanoOrigin.x}, ${ws.volcanoOrigin.y}, ${ws.volcanoOrigin.z})`);
  if (ws.gaghielCarrierOrigin && ws.discoveredLocations.includes("un_carrier")) liveCoords.push(`UN Carrier: (${ws.gaghielCarrierOrigin.x}, ${ws.gaghielCarrierOrigin.y}, ${ws.gaghielCarrierOrigin.z})`);

  const survivalSteps = [
    "1. Mine the 7 underground ores below (Stone / Iron / Diamond pickaxes).",
    "2. Craft & place an Umbilical Power Station, then activate the installed MAGI Terminal.",
    "3. Build/use an open-sky NERV Plating pad (24+ clear sky) & place your crafted EVA Assembly Core.",
    "4. Craft EVA parts (bakelite_composite, soul_matrix, nervsteel_ingot, crystallized_lcl, at_shard + Adam/Lilith sample) & interact with EVA Assembly Core!",
    "5. Craft your 3D EVA Weapons (Progressive Knife, Pallet Rifle, Positron Rifle, A.T. Field Blade & Spear of Longinus)."
  ].join("\n");

  const travelStops = (SPEC.recovery?.world_locations || [])
    .filter(loc => ws.discoveredLocations.includes(loc.id))
    .map(loc => ({ loc, destination: resolveFastTravelDestination(ws, loc.id) }))
    .filter(entry => entry.destination);
  const form = new ActionFormData()
    .title("NERV WORLD MAP & FAST TRAVEL")
    .body(
      `=== SURVIVAL PROGRESSION (CRAFT & BUILD YOURSELF) ===\n${survivalSteps}\n\n` +
      (liveCoords.length ? `=== LIVE WORLD COORDINATES ===\n${liveCoords.join("\n")}\n\n` : "") +
      `=== STRATEGIC LOCATIONS ===\n${locs}\n\n=== RESOURCE & ORE GUIDE ===\n${ores}\n\n` +
      `Fast travel is limited to locations already introduced by the story (${travelStops.length} available).`
    );
  for (const { loc, destination } of travelStops) {
    form.button(`FAST TRAVEL — ${loc.name}`, "textures/items/seele_document");
  }
  form.button("Close", "textures/items/nerv_field_guide");
  form.show(player).then(res => {
    if (res.canceled || res.selection === undefined || res.selection >= travelStops.length) return;
    const { loc, destination } = travelStops[res.selection];
    try {
      player.teleport({ x: destination.x, y: destination.y + 1, z: destination.z });
      player.sendMessage(`§b[NERV TRANSIT] §fFast-travelled to §e${loc.name}§f (${destination.x}, ${destination.y}, ${destination.z}).`);
    } catch {
      player.sendMessage(`§c[NERV TRANSIT FAILED] §fCould not reach ${loc.name}; travel there on foot from the current region.`);
    }
  }).catch(() => {});
}

function launchCampaignFromHub(player, currentTick) {
  const now = Math.max(Number(getWorldState().campaignClockTicks || 0), Number(currentTick || 0));
  return launchNextStoryMission(player, now, {
    onSpawnAngel: spawnAngelEncounter,
    onLaunchFinale: (dimension, campaignTick, location) => startSeeleMpEvaFinale(dimension, campaignTick, location)
  });
}

function openCampaignFromHub(player, currentTick) {
  const now = Math.max(Number(getWorldState().campaignClockTicks || 0), Number(currentTick || 0));
  return openStoryCampaignDialog(
    player,
    pilot => launchCampaignFromHub(pilot, now),
    openWorldMapAndGuideUI,
    pilot => deployVolcanoMissionEva(pilot, null, now)
  );
}

export function openNervOperationsHub(player, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const m = getCurrentStoryMission();
  const recTag = ws.recovery.active ? " | §cRECOVERY" : "";
  const missionTitle = m?.title || "STORY CAMPAIGN — awaiting NERV briefing";
  const missionObjective = m?.objective || "Check the campaign spec and restore world data.";
  const storyAngelCount = Math.min((ws.angelsDefeated || []).filter(id => (SPEC.campaign?.angel_order || []).includes(id)).length, (SPEC.campaign?.angel_order || []).length);
  const finaleDone = Number(ws.mpEvaFinalePhase || 0) >= 2 || Boolean(ws.storyCampaign?.completedMissionIds?.includes("mp_eva_s2_assault"));
  const form = new ActionFormData()
    .title("§9╔ NERV OPERATIONS MANUAL ╗")
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§e▶ ${missionTitle}\n` +
      `§aObjective: §f${missionObjective}\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§fAct ${ws.act} §8| §fState: §b${ws.battleState}${recTag} §8| §fTokyo-2: §a${ws.cityIntegrity}%\n` +
      `§fStory Angels: §c${storyAngelCount}/${(SPEC.campaign?.angel_order || []).length} §8| §fSEELE Finale: §d${finaleDone ? "COMPLETE" : "PENDING"} §8| §fSync: §b${ps.syncRate}% §8| §fTrauma: §c${ps.traumaTier}/5`
    )
    .button("MAGI Supercomputer", "textures/items/sync_crystal")
    .button("Performance & Settings", "textures/items/nerv_field_guide")
    .button("Deploy / Spawn EVA", "textures/items/eva_ctrl_primary_strike")
    .button("Deploy Next Angel", "textures/items/at_shard")
    .button("Readiness & Recovery", "textures/items/eva_repair_kit")
    .button("Survival Build & Map", "textures/items/seele_document")
    .button("Classified Archive", "textures/items/crystallized_lcl")
    .button("Board Nearest EVA (Re-Enter)", "textures/items/eva_ctrl_radio_panel")
    .button("Story Campaign Briefing", "textures/items/adam_sample");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      openMagiTerminalMenu(player, openInWorldClassifiedArchive);
    } else if (res.selection === 1) {
      openAccessibilityConfigUI(player);
    } else if (res.selection === 2) {
      // Real Survival EVA Gating: require at least one assembled EVA (manufactured at ngtimpact:eva_assembly_core)!
      const assembledIds = Object.keys(ws.evaAssembled || {}).filter(id => ws.evaAssembled[id]);
      if (assembledIds.length === 0) {
        const activeJobs = Object.values(ws.evaAssemblyJobs || {});
        if (activeJobs.length > 0) {
          const j = activeJobs[0];
          player.sendMessage(`§e[EVA BAY] §f${j.designation} is currently under construction (§b${j.remainingSec}s§f remaining).`);
        } else {
          const bayLoc = ws.evaBayOrigin || (ws.hqOrigin ? { x: ws.hqOrigin.x + 22, y: ws.hqOrigin.y, z: ws.hqOrigin.z } : player.location);
          const bayCoords = `(${bayLoc.x}, ${bayLoc.y}, ${bayLoc.z})`;
          player.sendMessage(
            `§c[NO EVA ASSEMBLED YET] §fIn Survival, craft & place §engtimpact:eva_assembly_core§f on an open-sky NERV Plating pad (such as ${bayCoords}), ` +
            `gather Bakelite, NervSteel, A.T. Crystal, LCL, Soul Matrix & Adam/Lilith samples, then interact with your EVA Assembly Core!`
          );
          openEvaManufacturingMenu(player, bayLoc, currentTick);
        }
        return;
      }
      const preferred = (ps.isLilithPilot && ws.evaAssembled.eva_unit_01) ? "eva_unit_01" : assembledIds[0];
      let spawnedEva = null;
      try {
        const sx = Math.floor(player.location.x) + 4;
        const sz = Math.floor(player.location.z) + 4;
        const sy = findGroundY(player.dimension, sx, sz, player.location.y);
        spawnedEva = player.dimension.spawnEntity(`ngtimpact:${preferred}`, { x: sx, y: sy, z: sz });
      } catch {}
      const boarded = boardEva(player, preferred, { fromMountedEntity: Boolean(spawnedEva), allowTeammateShare: true });
      if (boarded.ok) {
        grantEvaHotbarControls(player);
        try {
          const rideable = spawnedEva && spawnedEva.getComponent("minecraft:rideable");
          if (rideable && typeof rideable.addRider === "function") rideable.addRider(player);
        } catch {}
      }
    } else if (res.selection === 3) {
      const result = launchCampaignFromHub(player, currentTick);
      if (!result?.ok) player.sendMessage(`§6[NERV DEPLOYMENT] §f${result?.reason || "Mission unavailable"}. Check the campaign briefing and MAGI countdown.`);
    } else if (res.selection === 4) {
      openRecoveryAndReadinessUI(player, currentTick);
    } else if (res.selection === 5) {
      openWorldMapAndGuideUI(player);
    } else if (res.selection === 6) {
      openInWorldClassifiedArchive(player);
    } else if (res.selection === 7) {
      boardNearestEva(player);
    } else if (res.selection === 8) {
      openCampaignFromHub(player, currentTick);
    }
  }).catch(() => {});
}

export function openAccessibilityConfigUI(player) {
  const ws = getWorldState();
  const c = ws.config;
  const form = new ModalFormData()
    .title("THIRD IMPACT — ACCESSIBILITY & PERFORMANCE")
    .toggle("Reduce Flashing Alerts (Smooth Fades)", { defaultValue: Boolean(c.reduceFlashes) })
    .toggle("Reduce Camera Screen Shake", { defaultValue: Boolean(c.reduceScreenShake) })
    .toggle("Reduce HUD Static & Flicker", { defaultValue: Boolean(c.reduceStatic) })
    .toggle("Low-End / Aternos Performance Mode (32 blk/tick, 80 particles)", { defaultValue: Boolean(c.lowEndMode) })
    .toggle("Canonical Full-Scale EVAs (48 blk — High-End Devices Only)", { defaultValue: Boolean(c.fullScaleEvas) })
    .toggle("Always Show Subtitles", { defaultValue: Boolean(c.subtitlesAlwaysOn) })
    .toggle("Suppress Vanilla Hostile Mobs (Evangelion-Only Mode — Default ON)", { defaultValue: c.suppressVanillaHostiles !== false })
    .toggle("Infinite Evangelion World Streaming (Cities, Volcanoes & LCL Craters)", { defaultValue: c.infiniteWorldStreaming !== false });

  form.show(player).then(res => {
    if (res.canceled) return;
    const [flashes, shake, stat, lowEnd, fullScale, subs, suppressHostiles, worldStream] = res.formValues;
    ws.config = {
      reduceFlashes: Boolean(flashes),
      reduceScreenShake: Boolean(shake),
      reduceStatic: Boolean(stat),
      lowEndMode: Boolean(lowEnd),
      fullScaleEvas: Boolean(fullScale),
      subtitlesAlwaysOn: Boolean(subs),
      suppressVanillaHostiles: suppressHostiles !== undefined ? Boolean(suppressHostiles) : true,
      infiniteWorldStreaming: worldStream !== undefined ? Boolean(worldStream) : true
    };
    saveWorldState(ws);
    player.sendMessage(
      `§a[CONFIG SAVED] §fPreferences updated. Vanilla Hostiles: ` +
      `${ws.config.suppressVanillaHostiles ? "§bSUPPRESSED" : "§eENABLED"} §8| §fInfinite World Streaming: ${ws.config.infiniteWorldStreaming ? "§aON" : "§7OFF"}`
    );
  }).catch(() => {});
}

export function handleDebugCommand(player, rawMessage, currentTick = 0) {
  if (!rawMessage || !rawMessage.startsWith("!ngtimpact")) return false;
  const args = rawMessage.trim().split(/\s+/).slice(1);
  const sub = (args[0] || "help").toLowerCase();
  const ws = getWorldState();
  const ps = getPilotState(player);

  switch (sub) {
    case "enter":
    case "board": {
      boardNearestEva(player);
      return true;
    }

    case "story": {
      openCampaignFromHub(player, currentTick);
      return true;
    }

    case "flatten": {
      flattenLocalBattleArena(player.dimension, player.location);
      player.sendMessage("§a[WORLD ENGINE] §fFlattening a smooth ±24-block EVA Battle Plain around you (zero lag)!");
      return true;
    }

    case "status":
      player.sendMessage(
        `§9[THIRD IMPACT STATUS]\n` +
        `§fAct: §e${ws.act} §8| §fCity Integrity: §b${ws.cityIntegrity}% §8| §fAngels: §c${ws.angelsDefeated.length}/10\n` +
        `§fSEELE Scenario: §c${ws.seeleScenario}/23 §8| §fLilith Pilot: §d${ws.lilithPilotName || "Unassigned"}\n` +
        `§fYour Sync: §b${ps.syncRate}% §8| §fTrauma: §c${ps.traumaTier}/5 §8| §fLow-End Mode: §a${ws.config.lowEndMode}`
      );
      return true;

    case "skip-act": {
      const nextAct = Math.min(4, ws.act + 1);
      if (ws.act === 0) triggerSecondImpactTransition(player);
      else {
        ws.act = nextAct;
        saveWorldState(ws);
        player.sendMessage(`§a[DEBUG] §fAdvanced to Act ${nextAct}.`);
      }
      return true;
    }

    case "spawn-angel": {
      const target = args[1] || "1";
      const enc = spawnAngelEncounter(target, player.dimension, player.location);
      player.sendMessage(enc ? `§c[DEBUG] §fSpawned ${enc.spec.name} (HP ${enc.maxHp}).` : "§cUnknown Angel ID/number (1-10).");
      return true;
    }

    case "set-sync": {
      const val = Math.max(0, Math.min(400, Number(args[1] ?? 100)));
      ps.syncRate = val;
      ps.peakSyncRate = Math.max(ps.peakSyncRate, val);
      savePilotState(player, ps);
      player.sendMessage(`§b[DEBUG] §fSync Rate set to ${val}%.`);
      return true;
    }

    case "set-trauma": {
      const tier = Math.max(0, Math.min(5, Number(args[1] ?? 0)));
      ps.traumaTier = tier;
      savePilotState(player, ps);
      player.sendMessage(`§c[DEBUG] §fTrauma Tier set to ${tier}/5.`);
      return true;
    }

    case "board": {
      const evaId = args[1] || "eva_unit_00";
      let spawnedEva = null;
      try {
        const sx = Math.floor(player.location?.x ?? 0) + 4;
        const sz = Math.floor(player.location?.z ?? 0) + 4;
        const sy = findGroundY(player.dimension, sx, sz, player.location?.y ?? 70);
        spawnedEva = player.dimension && player.dimension.spawnEntity(`ngtimpact:${evaId}`, { x: sx, y: sy, z: sz });
      } catch {}
      const boarded = boardEva(player, evaId);
      if (boarded.ok) {
        grantEvaHotbarControls(player);
        try {
          const rideable = spawnedEva && typeof spawnedEva.getComponent === "function" ? spawnedEva.getComponent("minecraft:rideable") : null;
          if (rideable && typeof rideable.addRider === "function") rideable.addRider(player);
        } catch {}
      }
      return true;
    }

    case "camera": {
      toggleEvaCameraMode(player);
      return true;
    }

    case "build-hq":
    case "build-world": {
      const force = sub === "build-world";
      const res = buildNervHqAndTokyo2(player.dimension, player.location || { x: 0, y: 70, z: 0 }, { forceRebuild: force, survivalMode: false });
      player.sendMessage(
        res.alreadyBuilt
          ? `§b[CUSTOM TOKYO-2 MAP] §fAlready built at HQ (${res.hqOrigin?.x}, ${res.hqOrigin?.y}, ${res.hqOrigin?.z}). Run §e/ngtimpact:cmd build-world§f to rebuild, or §e/ngtimpact:cmd tp hq|bay|dogma|volcano§f!`
          : `§a[CUSTOM TOKYO-2 SHOWCASE] §fTerraforming Geofront Basin, NERV Mega-Pyramid + ALL Machines, 56-Blk EVA Cage, 6 Skyscrapers, Mt. Hakone Volcano & 60-Blk Terminal Dogma (${res.queuedFills || 0} fill volumes, ${res.queuedBlocks} blocks, ${res.queuedEntities} NPCs/Lilith/Heli)!`
      );
      return true;
    }

    case "tp": {
      const dest = (args[1] || "hq").toLowerCase();
      const mapCoords = {
        hq: ws.hqOrigin,
        bay: ws.evaBayOrigin || (ws.hqOrigin ? { x: ws.hqOrigin.x + 30, y: ws.hqOrigin.y, z: ws.hqOrigin.z } : null),
        dogma: ws.terminalDogmaOrigin || (ws.hqOrigin ? { x: ws.hqOrigin.x - 8, y: Math.max(-52, ws.hqOrigin.y - 62), z: ws.hqOrigin.z - 2 } : null),
        volcano: ws.volcanoOrigin || (ws.hqOrigin ? { x: ws.hqOrigin.x - 58, y: ws.hqOrigin.y + 43, z: ws.hqOrigin.z + 52 } : null)
      };
      const target = mapCoords[dest];
      if (!target) {
        player.sendMessage("§c[MAP] §fBuild the Custom Tokyo-2 World first via §e/ngtimpact:cmd build-world§f (or trigger Second Impact)!");
        return true;
      }
      try {
        if (typeof player.teleport === "function") {
          player.teleport({ x: target.x, y: target.y + 1, z: target.z });
        } else {
          player.runCommand(`tp @s ${target.x} ${target.y + 1} ${target.z}`);
        }
      } catch {}
      player.sendMessage(`§b[NERV TRANSIT] §fArrived at §e${dest.toUpperCase()}§f (${target.x}, ${target.y}, ${target.z}).`);
      return true;
    }

    case "trigger-cutscene": {
      const csId = (args[1] || "CS-01").toUpperCase();
      triggerCutscene(csId);
      return true;
    }

    case "dummy-train": {
      trainWithDummySystem(player, currentTick);
      return true;
    }

    case "volcano-deploy": {
      const evaArg = args[1] || null;
      const res = deployVolcanoMissionEva(player, evaArg, currentTick);
      if (!res.ok && res.message) player.sendMessage(res.message);
      return true;
    }

    case "start-finale": {
      startSeeleMpEvaFinale(player.dimension, currentTick);
      return true;
    }

    case "final-card": {
      const cardKey = args[1] || "yui_farewell";
      presentFinalTitleCardAndFinishCampaign(cardKey, currentTick);
      return true;
    }

    case "trigger-ending": {
      const key = (args[1] || "a").toLowerCase();
      if (key === "void") beginInstrumentalitySequence(currentTick, { autoPromptUI: true });
      else if (key === "a") resolveEnding("true_end", currentTick);
      else if (key === "b") resolveEnding("instrumentality", currentTick);
      else if (key === "c") resolveEnding("third_impact", currentTick);
      else if (key === "ng") resolveEnding("ng_plus_secret", currentTick);
      return true;
    }

    case "admin": {
      if (args[1] === "reassign-lilith") {
        const targetName = args[2] || player.name;
        const target = world.getAllPlayers().find(p => p.name.toLowerCase() === targetName.toLowerCase()) || player;
        assignLilithPilot(target, currentTick);
        player.sendMessage(`§d[ADMIN SOFTLOCK FALLBACK] §fReassigned Lilith Pilot & Eva Unit 01 link to §e${target.name}§f.`);
      }
      return true;
    }

    case "config":
      openAccessibilityConfigUI(player);
      return true;

    case "magi":
      openMagiTerminalMenu(player, openInWorldClassifiedArchive);
      return true;

    case "archive":
      openInWorldClassifiedArchive(player);
      return true;

    case "help":
    default:
      player.sendMessage(
        "§9=== !ngtimpact COMMANDS ===\n" +
        "§fstatus | config | magi | archive | skip-act | board <eva_unit_00|01|02>\n" +
        "§fspawn-angel <1-10> | set-sync <0-400> | set-trauma <0-5>\n" +
        "§ftrigger-cutscene <CS-01..CS-25> | trigger-ending <void|a|b|c|ng> | admin reassign-lilith <player>"
      );
      return true;
  }
}

/**
 * Helper exported for automated verification pipelines.
 */
export function runDiagnosticSmokeCheck(player, currentTick = 0) {
  triggerSecondImpactTransition(player);
  const ws = getWorldState();
  ws.lilithCustomRouteUnlocked = true;
  saveWorldState(ws);
  collectLilithSample(player, currentTick);
  boardEva(player, "eva_unit_01");
  spawnAngelEncounter(1, player.dimension, player.location);
  neutralizeAngelAtField(player, "N");
  damageActiveAngel(player, 9999, "progressive_knife", player.dimension, currentTick);
  applyAngel9Choice(player, "option_b_manual");
  return getWorldState();
}

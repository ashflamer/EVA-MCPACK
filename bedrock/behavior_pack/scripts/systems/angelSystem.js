/**
 * Angel System — 9 authored Angel encounters (4 hard tiers) plus the separate SEELE MP-EVA finale,
 * Israfel Twin Split, Sahaquiel Orbital Catch, Angel 9 Moral Choice (Dummy vs Manual),
 * and the Canon Finale: Mass-Production S2-Engine EVA Squadron (00 & 02 fall first -> 01 ascends last!).
 */

import { world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SPEC } from "../data/specData.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState,
  getEvaCondition,
  saveEvaCondition,
  appendCampaignEvent,
  adjustSyncRate,
  tryAddTrauma,
  RECOVERY_DURATION_TICKS
} from "./stateManager.js";
import { broadcastRadioTransmission, playSpatialAngelCue, playBgmForAll, broadcastSound } from "./audioSystem.js";
import { triggerCutscene, triggerLilithEmergencyHospitalSlot } from "./cutsceneSystem.js";
import { scheduleNextCampaignAngel, completeCampaignMission } from "./storySystem.js";
import {
  enqueueCityDestruction,
  findGroundY,
  retractCityUnderground,
  emergeCityToSurface,
  launchEvaFromCentralDogma,
  returnEvasToCentralDogmaStands
} from "./worldBuilder.js";
import { damageEvaHull } from "./evaSystem.js";
import { steerEntitySmoothly } from "./motionUtils.js";
import {
  ritsukoPreBattleBriefing,
  ritsukoWeaknessDiscovered,
  ritsukoPilotDisconnectUpdate,
  ritsukoPostBattleAnalysis,
  ritsukoRecoveryGuidance,
  ritsukoReconnectBriefing
} from "./tacticalAdvisor.js";

let activeEncounter = null;

export function resetActiveEncounterMemory() {
  activeEncounter = null;
}

function syncEncounterToWorldState() {
  const ws = getWorldState();
  if (!activeEncounter) {
    ws.activeEncounterSync = null;
  } else {
    ws.activeEncounterSync = {
      id: activeEncounter.spec.id,
      hp: activeEncounter.hp,
      maxHp: activeEncounter.maxHp,
      atFieldLayersRemaining: activeEncounter.atFieldLayersRemaining,
      atFieldNeutralized: activeEncounter.atFieldNeutralized,
      phase: activeEncounter.phase,
      battleState: activeEncounter.battleState || ws.battleState || "ACTIVE",
      participatingPilotIds: [...(activeEncounter.participatingPilotIds || [])],
      defeatedEvaIds: [...(activeEncounter.defeatedEvaIds || [])],
      rewardedPilotIds: [...(activeEncounter.rewardedPilotIds || [])],
      campaignMissionId: activeEncounter.campaignMissionId || null,
      location: activeEncounter.location || { x: 0, y: 80, z: 48 }
    };
    ws.battleState = activeEncounter.battleState || ws.battleState;
  }
  saveWorldState(ws);
}

export function getActiveEncounter() {
  if (!activeEncounter) {
    const ws = getWorldState();
    if (ws.activeEncounterSync && ws.activeEncounterSync.hp > 0) {
      const spec = SPEC.angels.angels.find(a => a.id === ws.activeEncounterSync.id);
      if (spec) {
        activeEncounter = {
          spec,
          maxHp: ws.activeEncounterSync.maxHp,
          hp: ws.activeEncounterSync.hp,
          atFieldLayersRemaining: ws.activeEncounterSync.atFieldLayersRemaining,
          atFieldNeutralized: ws.activeEncounterSync.atFieldNeutralized,
          battleState: ws.activeEncounterSync.battleState || ws.battleState || "PAUSED",
          participatingPilotIds: [...(ws.activeEncounterSync.participatingPilotIds || [])],
          defeatedEvaIds: [...(ws.activeEncounterSync.defeatedEvaIds || [])],
          rewardedPilotIds: [...(ws.activeEncounterSync.rewardedPilotIds || [])],
          campaignMissionId: ws.activeEncounterSync.campaignMissionId
            || (ws.campaignSchedule?.nextAngelId === spec.id ? spec.id : null),
          splitAlphaHp: spec.id === "israfel" ? Math.round(ws.activeEncounterSync.hp / 2) : 0,
          splitBetaHp: spec.id === "israfel" ? Math.round(ws.activeEncounterSync.hp / 2) : 0,
          splitWindowTicks: 240,
          alphaDefeatedTick: -1,
          betaDefeatedTick: -1,
          sahaquielCaught: false,
          location: ws.activeEncounterSync.location || { x: 0, y: 80, z: 48 },
          adaptation: computeAngelAdaptation(spec),
          soloSupportActive: world.getAllPlayers().length <= 1 && spec.is_hard_tier,
          halfHpAnnounced: ws.activeEncounterSync.hp <= ws.activeEncounterSync.maxHp * 0.5,
          phase: ws.activeEncounterSync.phase || 1
        };
      }
    }
  }
  return activeEncounter;
}

/**
 * Records pilot combat habits during Observation Phase (Angels 1-5) so Angels 6-10 adapt cleanly.
 */
export function recordBehavioralObservation(direction, weaponId, rangeBucket) {
  const ws = getWorldState();
  const f = ws.behavioralFlags;
  if (direction && f.directionCounts[direction] !== undefined) {
    f.directionCounts[direction] += 1;
    f.atfield_direction = Object.entries(f.directionCounts).sort((a, b) => b[1] - a[1])[0][0];
  }
  if (weaponId) {
    f.weaponCounts[weaponId] = (f.weaponCounts[weaponId] || 0) + 1;
    f.weapon_primary = Object.entries(f.weaponCounts).sort((a, b) => b[1] - a[1])[0][0];
  }
  if (rangeBucket) {
    f.combat_range = rangeBucket;
  }
  saveWorldState(ws);
}

/**
 * Computes cached adaptation modifiers ONLY for Angels 6-10 (zero tick overhead — computed at spawn).
 */
export function computeAngelAdaptation(angelSpec) {
  const ws = getWorldState();
  if (angelSpec.learning_role !== "adapt") {
    return { adapted: false, notes: "Observation Phase Angel (recording pilot telemetry)." };
  }
  const f = ws.behavioralFlags;
  return {
    adapted: true,
    counterDirection: f.atfield_direction === "N" ? "S" : "N",
    prioritizeCables: f.cable_behavior === "frequent_disconnect",
    preferredCounterWeapon: f.weapon_primary,
    targetWeakQuadrant: f.defense_zone === "NE" ? "SW" : "NE",
    notes: `Adapted from Observation Flags (dir=${f.atfield_direction}, weapon=${f.weapon_primary}, cable=${f.cable_behavior})`
  };
}

const FLYING_ANGEL_IDS = new Set(["shamshel", "ramiel", "gaghiel", "sahaquiel", "mp_eva_s2_assault"]);

function resolveAngelSpawnLocation(angelSpec, dimension, rawLoc) {
  const ws = getWorldState();
  const base = (angelSpec.id === "sandalphon" && ws.volcanoOrigin)
    ? ws.volcanoOrigin
    : (rawLoc || { x: 0, y: 70, z: 48 });
  const gx = Math.floor(base.x ?? 0);
  const gz = Math.floor(base.z ?? 48);
  const groundY = findGroundY(dimension, gx, gz, base.y ?? 70);
  const y = FLYING_ANGEL_IDS.has(angelSpec.id) ? groundY + 16 : groundY;
  return { x: gx, y, z: gz };
}

function getLiveAngelEntities(dimension, angelId) {
  const results = [];
  const enc = activeEncounter;
  if (enc && enc.entityRef && !enc.entityRef.removed) {
    results.push(enc.entityRef);
  }
  if (dimension && typeof dimension.getEntities === "function") {
    try {
      const targetType = `ngtimpact:angel_${angelId}`;
      for (const ent of dimension.getEntities({ type: targetType })) {
        if (!ent || ent.removed) continue;
        if (!results.includes(ent)) results.push(ent);
      }
      if (angelId === "mp_eva_s2_assault") {
        for (const ent of dimension.getEntities({ type: "ngtimpact:mp_eva_s2" })) {
          if (!ent || ent.removed) continue;
          if (!results.includes(ent)) results.push(ent);
        }
      }
    } catch {}
  }
  return results;
}

/**
 * Auto-adopts ANY live Angel entity in the world (including Creative Spawn-Egg or /summon Angels!)
 * into `activeEncounter` so pursuit AI, multi-player weapon hits, and the Always-Visible Boss HP Bar
 * ALWAYS engage immediately!
 */
export function ensureActiveEncounterForNearbyAngels(dimension, centerLoc = null) {
  const existing = getActiveEncounter();
  if (existing && existing.hp > 0) return existing;
  if (!dimension || typeof dimension.getEntities !== "function") return null;

  const query = centerLoc
    ? { location: centerLoc, maxDistance: 120, excludeTypes: ["minecraft:player"] }
    : { excludeTypes: ["minecraft:player"] };

  let foundEnt = null;
  let foundSpec = null;
  try {
    const ents = dimension.getEntities(query);
    for (const ent of ents) {
      if (!ent || ent.removed || typeof ent.typeId !== "string") continue;
      if (ent.typeId.startsWith("ngtimpact:angel_")) {
        const aid = ent.typeId.replace("ngtimpact:angel_", "");
        const spec = SPEC.angels.angels.find(a => a.id === aid);
        if (spec) { foundEnt = ent; foundSpec = spec; break; }
      } else if (ent.typeId === "ngtimpact:mp_eva_s2") {
        const spec = SPEC.angels.angels.find(a => a.id === "mp_eva_s2_assault");
        if (spec) { foundEnt = ent; foundSpec = spec; break; }
      }
    }
  } catch {}

  if (!foundEnt || !foundSpec) return null;

  const ws = getWorldState();
  const maxHp = Math.round(foundSpec.max_health * (ws.ngPlus ? 1.5 : 1.0));
  const loc = foundEnt.location || centerLoc || { x: 0, y: 72, z: 24 };
  activeEncounter = {
    spec: foundSpec,
    maxHp,
    hp: maxHp,
    atFieldLayersRemaining: foundSpec.at_field_layers,
    atFieldNeutralized: false,
    battleState: "ACTIVE",
    participatingPilotIds: world.getAllPlayers().map(p => p.id),
    defeatedEvaIds: [],
    rewardedPilotIds: [],
    splitAlphaHp: foundSpec.id === "israfel" ? Math.round(maxHp / 2) : 0,
    splitBetaHp: foundSpec.id === "israfel" ? Math.round(maxHp / 2) : 0,
    splitWindowTicks: 240,
    alphaDefeatedTick: -1,
    betaDefeatedTick: -1,
    sahaquielCaught: false,
    location: { x: Math.round(loc.x), y: Math.round(loc.y), z: Math.round(loc.z) },
    entityRef: foundEnt,
    campaignMissionId: foundSpec.id === "mp_eva_s2_assault"
      && ws.campaignSchedule?.nextAngelId === "mp_eva_s2_assault"
      && Number(ws.mpEvaFinalePhase || 0) > 0
      ? "mp_eva_s2_assault"
      : null,
    adaptation: computeAngelAdaptation(foundSpec),
    soloSupportActive: world.getAllPlayers().length <= 1 && foundSpec.is_hard_tier,
    halfHpAnnounced: false,
    phase: 1
  };
  ws.activeAngelId = foundSpec.id;
  ws.battleState = "ACTIVE";
  saveWorldState(ws);
  syncEncounterToWorldState();
  broadcastRadioTransmission("shigeru", "Shigeru Aoba", `Pattern Blue LOCKED! ${foundSpec.name} (${foundSpec.designation}) detected on live radar!`, "§c");
  return activeEncounter;
}

function syncAngelEntityHealth(dimension, enc) {
  if (!enc) return;
  const ents = getLiveAngelEntities(dimension, enc.spec.id);
  const ratio = Math.max(0, Math.min(1, enc.hp / Math.max(1, enc.maxHp)));
  for (const ent of ents) {
    try {
      const hc = typeof ent.getComponent === "function" ? ent.getComponent("minecraft:health") : null;
      if (hc && typeof hc.setCurrentValue === "function") {
        const targetVal = enc.hp <= 0 ? 0 : Math.max(1, Math.round((hc.effectiveMax || enc.maxHp) * ratio));
        hc.setCurrentValue(targetVal);
      }
    } catch {}
  }
}

export function despawnAngelEntities(dimension, angelId) {
  const ents = getLiveAngelEntities(dimension, angelId);
  let removed = 0;
  for (const ent of ents) {
    try {
      if (typeof ent.remove === "function") {
        ent.remove();
        removed++;
      } else if (typeof ent.kill === "function") {
        ent.kill();
        removed++;
      }
    } catch {}
  }
  if (activeEncounter) activeEncounter.entityRef = null;
  return removed;
}

export function formatAngelBossBar(enc) {
  if (!enc) return "";
  const pct = Math.max(0, Math.min(1, enc.hp / Math.max(1, enc.maxHp)));
  const filled = Math.round(pct * 10);
  const bar = "§c" + "█".repeat(filled) + "§8" + "░".repeat(10 - filled);
  const atTag = enc.atFieldNeutralized ? "§aA.T. BROKEN" : `§eA.T. SHIELD (${enc.atFieldLayersRemaining})`;
  return `§4[${enc.spec.name.toUpperCase()}] §f[${bar}§f] §e${enc.hp}/${enc.maxHp} HP §8| ${atTag}`;
}

/**
 * Active Angel Pursuit AI + Tokyo-2 SEELE Helicopter Patrol + Rain-Visibility Clear!
 * - Uses filtered `dimension.getEntities({ type })` queries (ZERO Aternos lag!).
 * - Auto-adopts Spawn-Egg / `/summon` Angels into `activeEncounter` immediately!
 * - Actively chases the NEAREST player across the flat arena instead of standing still!
 * - Applies fair, real EVA Hull HP damage (`ws.evaHullHp[evaId]`) across ALL players' EVAs!
 * - Clears blinding rainstorms during active Angel battles so enemies & world stay crystal clear!
 */
export function tickActiveAngelAISecond(dimension, currentTick = 0) {
  const players = world.getAllPlayers();
  const dim = dimension || (players[0] && players[0].dimension);

  // 1. Keep SEELE Helicopter patrolling cleanly over Tokyo-2 (filtered query = zero lag!)
  const ws = getWorldState();
  if (dim && typeof dim.getEntities === "function" && ws.hqOrigin && currentTick % 20 === 0) {
    try {
      const helis = dim.getEntities({ type: "ngtimpact:seele_helicopter" });
      for (const ent of helis) {
        if (!ent || ent.removed) continue;
        if (typeof ent.teleport === "function") {
          const angle = (currentTick / 20) * 0.14;
          const hx = ws.hqOrigin.x + Math.cos(angle) * 28;
          const hz = ws.hqOrigin.z + Math.sin(angle) * 28;
          const hy = ws.hqOrigin.y + 34 + Math.sin(angle * 2) * 2.5;
          ent.teleport({ x: hx, y: hy, z: hz }, {
            facingLocation: { x: ws.hqOrigin.x, y: ws.hqOrigin.y + 10, z: ws.hqOrigin.z }
          });
        }
      }
    } catch {}
  }

  // Auto-adopt ANY live Angel entity (including Creative Spawn Egg / /summon) into activeEncounter!
  let enc = getActiveEncounter();
  if ((!enc || enc.hp <= 0) && players.length > 0 && dim) {
    enc = ensureActiveEncounterForNearbyAngels(dim, players[0].location);
  }
  if (!enc || enc.hp <= 0 || enc.battleState !== "ACTIVE" || players.length === 0) return { active: false };

  // Clear rainstorms every 10 seconds during active Angel combat so rain NEVER hides enemies or the world!
  if (dim && typeof dim.runCommand === "function" && currentTick % 200 === 0) {
    try { dim.runCommand("weather clear 600"); } catch {}
  }

  const ents = getLiveAngelEntities(dim, enc.spec.id);
  const isFlying = FLYING_ANGEL_IDS.has(enc.spec.id);
  const motionByEntity = enc._motionByEntity instanceof Map
    ? enc._motionByEntity
    : (enc._motionByEntity = new Map());

  // Smooth velocity steering replaces multi-block teleports. Model animation and physical motion now
  // share the same cadence, and a rare bounded recovery teleport is reserved for genuinely blocked actors.
  for (const ent of ents) {
    try {
      let cur = ent.location || enc.location;
      let target = players[0];
      let bestD = Infinity;
      for (const p of players) {
        const pl = p.location || { x: 0, y: 70, z: 0 };
        const d = Math.hypot(pl.x - cur.x, pl.z - cur.z);
        if (d < bestD) { bestD = d; target = p; }
      }
      const tgt = target.location || { x: 0, y: 70, z: 0 };
      const dx = tgt.x - cur.x;
      const dz = tgt.z - cur.z;
      const dist = Math.hypot(dx, dz) || 1;
      const desiredRange = enc.spec.id === "ramiel" ? 24 : (isFlying ? 15 : 8);
      const turnTarget = { x: tgt.x, y: tgt.y, z: tgt.z };

      const strafeDir = ((Math.floor(currentTick / 120) % 2) === 0) ? 1 : -1;
      const perpX = (-dz / dist) * strafeDir;
      const perpZ = (dx / dist) * strafeDir;
      let moveX = 0;
      let moveZ = 0;
      if (dist > desiredRange) {
        // Target displacement per 10-tick update, with a small side-step to avoid a rigid bee-line.
        const approach = dist > 30 ? (isFlying ? 1.30 : 1.0) : (isFlying ? 1.0 : 0.8);
        const radial = Math.min(approach, Math.max(0, dist - desiredRange * 0.55));
        moveX = (dx / dist) * radial + perpX * 0.12;
        moveZ = (dz / dist) * radial + perpZ * 0.12;
      } else {
        // Slow stable orbit per update instead of sudden multi-block strafing jumps.
        const orbit = (enc.spec.id === "ramiel" ? 0.60 : (isFlying ? 0.65 : 0.55));
        moveX = perpX * orbit;
        moveZ = perpZ * orbit;
      }

      // Track each physical Angel independently; only repeated near-zero displacement while commanded
      // to move counts as a collision lock. Recovery is measured in game ticks, not call count.
      let previousMotion = motionByEntity.get(ent);
      const commandedDistance = Math.hypot(moveX, moveZ);
      if (!previousMotion) {
        previousMotion = {
          position: { x: cur.x, y: cur.y, z: cur.z },
          tick: currentTick,
          stuckTicks: 0
        };
        motionByEntity.set(ent, previousMotion);
      } else {
        const elapsedTicks = Math.max(1, Math.min(20, currentTick - previousMotion.tick));
        const moved = Math.hypot(cur.x - previousMotion.position.x, cur.z - previousMotion.position.z);
        const blockedThreshold = Math.max(0.08, Math.min(0.25, commandedDistance * 0.25));
        previousMotion.stuckTicks = commandedDistance > 0.08 && moved < blockedThreshold
          ? Math.min(200, previousMotion.stuckTicks + elapsedTicks)
          : 0;
        previousMotion.position = { x: cur.x, y: cur.y, z: cur.z };
        previousMotion.tick = currentTick;
      }

      if (previousMotion.stuckTicks >= 100 && typeof ent.teleport === "function") {
        // A bounded recovery step is reserved for an actor blocked for five full seconds.
        const recoveryRadius = Math.max(8, desiredRange * 0.85);
        const recovery = {
          x: tgt.x + perpX * recoveryRadius,
          y: Number.isFinite(cur.y) ? cur.y : tgt.y,
          z: tgt.z + perpZ * recoveryRadius
        };
        try {
          ent.teleport(recovery, { facingLocation: tgt });
          cur = ent.location || recovery;
          previousMotion.stuckTicks = 0;
          previousMotion.position = { x: cur.x, y: cur.y, z: cur.z };
          previousMotion.tick = currentTick;
        } catch {}
      }

      const safeNx = Number.isFinite(cur.x + moveX) ? cur.x + moveX : (cur.x || 0);
      const safeNz = Number.isFinite(cur.z + moveZ) ? cur.z + moveZ : (cur.z || 0);
      const groundY = findGroundY(dim, safeNx, safeNz, tgt.y);
      const hoverHeight = enc.spec.id === "sahaquiel"
        ? Math.max(8, 28 - Math.min(20, Math.floor((currentTick % 600) / 30)))
        : (enc.spec.id === "ramiel" ? 18 : 14);
      const rawNy = isFlying ? groundY + hoverHeight : groundY;
      const safeNy = Number.isFinite(rawNy)
        ? Math.max(-58, Math.min(290, rawNy))
        : Math.max(-58, Math.min(290, Number.isFinite(tgt.y) ? tgt.y : 70));
      const yError = safeNy - (Number.isFinite(cur.y) ? cur.y : safeNy);
      const verticalVelocity = isFlying
        ? Math.max(-0.04, Math.min(0.04, yError * 0.01))
        : 0;
      const projectedY = Math.max(-58, Math.min(290, (Number.isFinite(cur.y) ? cur.y : safeNy) + verticalVelocity * 10));
      enc.location = {
        x: Math.round(safeNx),
        y: Math.round(projectedY),
        z: Math.round(safeNz)
      };

      // `applyImpulse` advances the actor continuously in Bedrock physics; fallback only moves <=0.45 blocks per update.
      steerEntitySmoothly(ent, {
        x: moveX / 10,
        y: verticalVelocity,
        z: moveZ / 10
      }, cur, turnTarget, { fallbackStep: 0.35, fallbackTicks: 10, maxTurnDegrees: 8 });
    } catch {}
  }

  syncAngelEntityHealth(dim, enc);

  // Always-Visible Boss HP Bar for ALL players (piloting HUD renders it too; non-pilots get it directly!)
  const bossBar = formatAngelBossBar(enc);
  for (const p of players) {
    try {
      if (!getPilotState(p).pilotingEvaId) {
        p.onScreenDisplay.setActionBar(bossBar);
      }
    } catch {}
  }

  // Signature Angel Attack every 4 seconds (80 ticks) — applies exact directional hit-zone damage (-60 Core / -40 Limb) to ALL piloted EVAs!
  let attacked = false;
  if (currentTick > 0 && currentTick % 80 === 0) {
    attacked = true;
    const attackLabel = enc.spec.id === "ramiel"
      ? "HYPER-POSITRON PARTICLE BEAM"
      : (enc.spec.id === "sachiel" ? "LIGHT-CROSS ENERGY BLAST" : `${enc.spec.name.toUpperCase()} SIGNATURE STRIKE`);
    broadcastSound("ngtimpact.sfx.at_field_deploy", { volume: 0.9, location: enc.location });
    const hitZones = ["core", "leftArm", "rightArm", "leftLeg", "rightLeg"];
    const hitZone = hitZones[Math.floor(currentTick / 80) % hitZones.length];
    const zoneDmg = hitZone === "core" ? 60 : 40;

    for (const p of players) {
      const pLoc = p.location || { x: 0, y: 70, z: 0 };
      const dist = Math.hypot((pLoc.x - enc.location.x), (pLoc.z - enc.location.z));
      if (dist <= (enc.spec.id === "ramiel" ? 64 : 42)) {
        const ps = getPilotState(p);
        if (ps.pilotingEvaId) {
          // Exact 1000 HP directional hit-zone damage (-40 limb / -60 core), battle wear, 3D limb severing & Lilith EVA-01 Berserk!
          const hitRes = damageEvaHull(p, ps.pilotingEvaId, zoneDmg, `${enc.spec.name} ${attackLabel}`, currentTick, hitZone);
          if (hitRes && hitRes.destroyed) {
            recordEvaDefeatedInBattle(p, ps.pilotingEvaId, { structural: 75, legs: 55, arms: 50 }, currentTick);
          }
        } else {
          p.sendMessage(`§c[${attackLabel}] §f${enc.spec.name} locked onto ${p.name}! §7(Board an EVA for armor protection!)`);
          try {
            if (typeof p.applyDamage === "function") {
              p.applyDamage(6);
            }
          } catch {}
        }
      }
    }
  }
  return { active: true, location: enc.location, attacked, bossBar };
}

/**
 * Spawns one of the 10 Angels with solo/duo AI partner scaling & NG+ modifiers.
 */
export function spawnAngelEncounter(angelNumberOrId, dimension, spawnLocation, options = {}) {
  const ws = getWorldState();
  const angelSpec = SPEC.angels.angels.find(
    a => a.number === Number(angelNumberOrId) || a.id === String(angelNumberOrId)
  );
  if (!angelSpec) return null;

  const campaignRequested = Boolean(options?.campaignProgression);
  let campaignMissionId = null;
  if (campaignRequested) {
    const schedule = ws.campaignSchedule;
    const now = Math.max(Number(ws.campaignClockTicks || 0), Number(options?.currentTick || 0));
    const expectedId = (SPEC.campaign?.angel_order || []).find(id => !(ws.angelsDefeated || []).includes(id));
    if (options?.campaignMissionId !== angelSpec.id || schedule?.nextAngelId !== angelSpec.id
      || angelSpec.id !== expectedId || now < Number(schedule?.nextAngelDueTick || 0)) return null;
    if (angelSpec.id === SPEC.campaign?.volcano_mission_id
      && (!schedule.volcanoMissionActive || !schedule.volcanoEvaId)) return null;
    campaignMissionId = angelSpec.id;
  }

  // Prevent duplicate encounters: if the SAME Angel is already active or preserved in recovery, reuse its exact HP!
  const existing = getActiveEncounter();
  if (campaignRequested && existing && existing.spec.id !== angelSpec.id) return null;
  if (existing && existing.spec.id === angelSpec.id && existing.hp > 0) {
    if (campaignMissionId) {
      existing.campaignMissionId = campaignMissionId;
      syncEncounterToWorldState();
    }
    if (existing.battleState === "PAUSED" && world.getAllPlayers().length > 0) {
      existing.battleState = "ACTIVE";
      syncEncounterToWorldState();
    }
    return existing;
  }

  const onlinePlayers = world.getAllPlayers();
  const isSolo = onlinePlayers.length <= 1;
  const hpMult = ws.ngPlus ? 1.5 : 1.0;
  const maxHp = Math.round(angelSpec.max_health * hpMult);
  const preserveHp =
    ws.recovery && ws.recovery.preservedAngelId === angelSpec.id && ws.recovery.preservedAngelHp > 0
      ? ws.recovery.preservedAngelHp
      : maxHp;
  const adaptation = computeAngelAdaptation(angelSpec);

  // Battle State Machine: PREPARATION -> ACTIVE (or PAUSED if zero players online)
  ws.battleState = "PREPARATION";
  saveWorldState(ws);

  const resolvedLoc = resolveAngelSpawnLocation(angelSpec, dimension, spawnLocation);
  activeEncounter = {
    spec: angelSpec,
    maxHp,
    hp: Math.min(maxHp, preserveHp),
    atFieldLayersRemaining: angelSpec.at_field_layers,
    atFieldNeutralized: false,
    battleState: onlinePlayers.length > 0 ? "ACTIVE" : "PAUSED",
    participatingPilotIds: onlinePlayers.map(p => p.id),
    defeatedEvaIds: [],
    rewardedPilotIds: [],
    splitAlphaHp: angelSpec.id === "israfel" ? Math.round(Math.min(maxHp, preserveHp) / 2) : 0,
    splitBetaHp: angelSpec.id === "israfel" ? Math.round(Math.min(maxHp, preserveHp) / 2) : 0,
    splitWindowTicks: isSolo ? 320 : 200,
    alphaDefeatedTick: -1,
    betaDefeatedTick: -1,
    sahaquielCaught: false,
    location: resolvedLoc,
    entityRef: null,
    campaignMissionId,
    adaptation,
    soloSupportActive: isSolo && angelSpec.is_hard_tier,
    halfHpAnnounced: preserveHp <= maxHp * 0.5,
    phase: ws.recovery?.preservedAngelId === angelSpec.id ? (ws.recovery.preservedBattlePhase || 1) : 1
  };

  ws.activeAngelId = angelSpec.id;
  ws.battleState = activeEncounter.battleState;
  saveWorldState(ws);
  syncEncounterToWorldState();
  appendCampaignEvent("encounter_start", `${angelSpec.name} engaged (${activeEncounter.hp}/${maxHp} HP)`, ws.campaignClockTicks);

  // PRE-BATTLE CITY RETRACTION + CENTRAL DOGMA ELEVATOR LAUNCH + PURE-BLACK GROUND UMBILICAL CABLES!
  retractCityUnderground(dimension);
  for (const p of onlinePlayers) {
    const pState = getPilotState(p);
    if (pState.pilotingEvaId && !pState.launchInProgress) {
      launchEvaFromCentralDogma(p, pState.pilotingEvaId, dimension);
    }
  }

  // Spawn entity cleanly snapped to ground (or hover height for flying Angels)
  try {
    if (dimension && dimension.spawnEntity) {
      activeEncounter.entityRef = dimension.spawnEntity(`ngtimpact:angel_${angelSpec.id}`, activeEncounter.location);
      syncAngelEntityHealth(dimension, activeEncounter);
    }
  } catch {
    // Safe in unloaded/mock dimension
  }

  triggerCutscene("CS-04", { angelName: `${angelSpec.name} (${angelSpec.designation})` });
  playBgmForAll("bgm_04_combat", 0.7);
  playSpatialAngelCue(angelSpec.id, activeEncounter.location);
  const patternMsg = angelSpec.is_angel === false
    ? `SEELE hostile force detected: ${angelSpec.name} (Mass-Production Evangelion Series — NOT an Angel)!`
    : `Pattern Blue confirmed! ${angelSpec.name} (${angelSpec.designation}) inbound on Tokyo-2!`;
  broadcastRadioTransmission("shigeru", "Shigeru Aoba", patternMsg, "§c");
  if (onlinePlayers.length > 0) {
    ritsukoPreBattleBriefing(onlinePlayers[0], angelSpec.id, ws.campaignClockTicks);
  }

  if (activeEncounter.soloSupportActive) {
    broadcastRadioTransmission("misato", "Misato Katsuragi", "Deploying NERV Autonomous Support Units to cover your flanks for solo operation!", "§b");
  }

  if (angelSpec.number === 7) {
    // Matarael strikes during SEELE Blackout!
    ws.blackoutRemainingSec = 300;
    saveWorldState(ws);
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "Emergency power only! Matarael is descending through the shafts — deploy Illumination Flares!", "§6");
  }

  if (angelSpec.number === 10) {
    // Canon Finale: Mass-Production S2-Engine EVA Squadron!
    ws.mpEvaFinalePhase = 1;
    saveWorldState(ws);
    broadcastRadioTransmission("shigeru", "Shigeru Aoba", "Multiple white bio-signatures dropping from altitude! They carry S2 Engines!", "§c");
    broadcastRadioTransmission("misato", "Misato Katsuragi", "Units 00 and 02 — launch FIRST and hold the perimeter! Unit 01 remains in reserve!", "§b");
  }

  return activeEncounter;
}

/**
 * Neutralizes the Angel's A.T. Field and records behavioral direction during Angels 1-5.
 */
export function neutralizeAngelAtField(player, direction = "N") {
  const enc = getActiveEncounter();
  if (!enc) return { ok: false };
  const ps = getPilotState(player);
  if (enc.spec.learning_role === "observe") {
    recordBehavioralObservation(direction, ps.equippedWeapon, "mid");
  }
  enc.atFieldLayersRemaining = Math.max(0, enc.atFieldLayersRemaining - 1);
  if (enc.atFieldLayersRemaining === 0 || enc.soloSupportActive) {
    enc.atFieldNeutralized = true;
    broadcastSound("ngtimpact.sfx.at_field_deploy", { volume: 0.9 });
    broadcastRadioTransmission("maya", "Maya Ibuki", `${enc.spec.name}'s A.T. Field neutralized! Core exposed!`, "§a");
    ritsukoWeaknessDiscovered(enc.spec.name, "A.T. Field collapsed — focus high-frequency strikes on exposed core!", getWorldState().campaignClockTicks);
  }
  syncEncounterToWorldState();
  return { ok: true, neutralized: enc.atFieldNeutralized };
}

/**
 * Applies EVA weapon damage to the active Angel, handling Spear of Longinus A.T. bypass,
 * Israfel simultaneous dual-kill, Sahaquiel catch, and MP-EVA Finale Phase 1 -> Phase 2!
 */
export function damageActiveAngel(player, rawDamage, weaponId, dimension, currentTick = 0) {
  if (!activeEncounter) return { hit: false };
  const ws = getWorldState();
  const spec = activeEncounter.spec;
  const isSpear = weaponId === "spear_of_longinus";

  if (spec.learning_role === "observe") {
    recordBehavioralObservation(null, weaponId, weaponId === "positron_rifle" ? "long" : "melee");
  }

  // Spear of Longinus bypasses all A.T. Fields & shatters cores
  let effectiveDamage = rawDamage;
  if (!activeEncounter.atFieldNeutralized && !isSpear) {
    effectiveDamage = 1; // A.T. Field nullifies normal attacks until neutralized!
  } else if (isSpear) {
    effectiveDamage = activeEncounter.hp;
    broadcastSound("ngtimpact.sfx.spear_deploy", { volume: 1.0 });
  }

  activeEncounter.hp = Math.max(0, activeEncounter.hp - effectiveDamage);
  syncAngelEntityHealth(dimension, activeEncounter);

  if (!activeEncounter.halfHpAnnounced && activeEncounter.hp <= activeEncounter.maxHp * 0.5 && activeEncounter.hp > 0) {
    activeEncounter.halfHpAnnounced = true;
    broadcastRadioTransmission("makoto", "Makoto Hyuga", `${spec.name} at 50% integrity! Keep pressing!`, "§b");

    // Canon Finale Phase 1 -> Phase 2 transition:
    // Eva-00 & Eva-02 fight first and are overwhelmed/wrecked by the S2-Engine EVAs;
    // Eva-01 deploys LAST and ascends suspended in the air!
    if (spec.number === 10 && ws.mpEvaFinalePhase === 1) {
      ws.mpEvaFinalePhase = 2;
      ws.evaArmorIntegrity.eva_unit_00 = 0;
      ws.evaArmorIntegrity.eva_unit_02 = 0;
      saveWorldState(ws);
      triggerCutscene("CS-13", {
        title: "UNITS 00 & 02 OVERWHELMED",
        subtitle: "The Mass-Production S2-Engine EVAs wreck Units 00 and 02. Launching Unit 01 LAST!"
      });
      broadcastRadioTransmission("misato", "Misato Katsuragi", "Units 00 and 02 are down! Launch Eva Unit 01 — it's all on you now!", "§c");
    }
  }

  // City destruction impact on heavy Angel counter-strikes
  if (effectiveDamage > 1 && activeEncounter.hp > 0 && dimension && (currentTick % 5 === 0)) {
    enqueueCityDestruction(dimension, activeEncounter.location, Math.min(18, spec.destruction_radius / 2), spec.name);
  }

  if (activeEncounter.hp <= 0) {
    const result = completeAngelVictory(player, dimension, currentTick);
    syncEncounterToWorldState();
    return result;
  }

  syncEncounterToWorldState();
  return { hit: true, remainingHp: activeEncounter.hp, atBypassed: isSpear };
}

/**
 * Resolves Israfel's twin split simultaneous kill check (within 10s multiplayer / 16s solo).
 */
export function resolveIsrafelTwinKill(half, currentTick) {
  if (!activeEncounter || activeEncounter.spec.id !== "israfel") return { ok: false };
  if (half === "alpha") {
    activeEncounter.splitAlphaHp = 0;
    activeEncounter.alphaDefeatedTick = currentTick;
  } else {
    activeEncounter.splitBetaHp = 0;
    activeEncounter.betaDefeatedTick = currentTick;
  }

  if (activeEncounter.alphaDefeatedTick >= 0 && activeEncounter.betaDefeatedTick >= 0) {
    const diff = Math.abs(activeEncounter.alphaDefeatedTick - activeEncounter.betaDefeatedTick);
    if (diff <= activeEncounter.splitWindowTicks) {
      activeEncounter.hp = 0;
      return { ok: true, simultaneous: true, deltaTicks: diff };
    }
    // Outside window -> surviving half regenerates the destroyed twin!
    activeEncounter.splitAlphaHp = Math.round(activeEncounter.maxHp / 2);
    activeEncounter.splitBetaHp = Math.round(activeEncounter.maxHp / 2);
    activeEncounter.alphaDefeatedTick = -1;
    activeEncounter.betaDefeatedTick = -1;
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "Timing missed! Israfel's surviving twin regenerated its other half!", "§c");
    return { ok: true, simultaneous: false, regenerated: true };
  }
  return { ok: true, simultaneous: false, awaitingOtherTwin: true };
}

/**
 * Angel 9 Moral Choice UI (Option A: Dummy System unanimous vs Option B: Refuse & Manual Duel).
 */
export function presentAngel9MoralChoice(player, onResolved) {
  const form = new ActionFormData()
    .title("§4╔ EMERGENCY VOTE — ANGEL 9 ╗")
    .body(
      "§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n" +
      "§bMISATO: §f\"If we activate the Dummy System, Unit 01 will tear that corrupted frame apart automatically.\"\n" +
      "§bRITSUKO: §f\"There is no other option. The telemetry numbers are clear.\"\n" +
      "§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n" +
      "§c[1] ACTIVATE DUMMY SYSTEM\n" +
      "§7Scripted brutal dismantle of Bardiel (+1 Guilt Trauma).\n\n" +
      "§a[2] REFUSE DUMMY SYSTEM\n" +
      "§7Extreme manual EVA duel (Zero guilt Trauma, +15 Misato Bond)."
    )
    .button("[1] Activate Dummy System", "textures/items/seele_keycard")
    .button("[2] Refuse — Manual Duel", "textures/items/at_shard");

  form.show(player).then(res => {
    const choice = (!res.canceled && res.selection === 0) ? "option_a_dummy" : "option_b_manual";
    const result = applyAngel9Choice(player, choice);
    if (onResolved) onResolved(result);
  }).catch(() => {
    const result = applyAngel9Choice(player, "option_b_manual");
    if (onResolved) onResolved(result);
  });
}

export function applyAngel9Choice(player, choice) {
  const ws = getWorldState();
  ws.angel9Choice = choice;
  saveWorldState(ws);

  if (choice === "option_a_dummy") {
    for (const p of world.getAllPlayers()) {
      tryAddTrauma(p, "dummy_system_guilt");
    }
    triggerCutscene("CS-23", {
      title: "DUMMY SYSTEM ACTIVATED",
      subtitle: "Unit 01 dismantles the corrupted frame with cold mechanical precision."
    });
  } else {
    for (const p of world.getAllPlayers()) {
      const ps = getPilotState(p);
      ps.bonds.misato = Math.min(100, (ps.bonds.misato || 0) + 15);
      savePilotState(p, ps);
    }
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "You chose the harder path. Manual combat authorization granted.", "§b");
  }
  return { choice };
}

export function completeAngelVictory(player, dimension, currentTick = 0) {
  const enc = getActiveEncounter();
  if (!enc) return null;
  const ws = getWorldState();
  const spec = enc.spec;

  // CRITICAL: Actually remove/despawn the physical defeated Angel entity from the Bedrock world!
  const targetDim = dimension || (player && player.dimension) || (world.getAllPlayers()[0] && world.getAllPlayers()[0].dimension);
  despawnAngelEntities(targetDim, spec.id);

  const campaignMissionId = enc.campaignMissionId === spec.id ? spec.id : null;
  const isAuthoredAngel = (SPEC.campaign?.angel_order || []).includes(spec.id);
  if (campaignMissionId && isAuthoredAngel && !ws.angelsDefeated.includes(spec.id)) {
    ws.angelsDefeated.push(spec.id);
  }
  if (campaignMissionId) completeCampaignMission(campaignMissionId, currentTick);
  ws.activeAngelId = null;
  ws.battleState = "VICTORY";
  // Clear any preserved recovery data for this defeated target
  if (ws.recovery && ws.recovery.preservedAngelId === spec.id) {
    ws.recovery.active = false;
    ws.recovery.preservedAngelId = null;
    ws.recovery.preservedAngelHp = 0;
    ws.recovery.preservedAngelMaxHp = 0;
    ws.recovery.earlyDeploymentApproved = false;
  }
  ws.seeleScenario = Math.min(23, ws.seeleScenario + 2);
  if (spec.number === 7) ws.blackoutRemainingSec = 0;

  // Award +10% Sync Rate to participating pilots ONCE (zero duplicate rewards on reconnect!)
  const rewarded = new Set(enc.rewardedPilotIds || []);
  for (const p of world.getAllPlayers()) {
    if (!rewarded.has(p.id)) {
      adjustSyncRate(p, 10);
      rewarded.add(p.id);
    }
  }
  enc.rewardedPilotIds = [...rewarded];

  if (spec.number === 8) {
    triggerCutscene("CS-22", {
      title: "SAHAQUIEL INTERCEPTED",
      subtitle: "Tokyo-2 cheers! Divine Artifact Analysis (Spear of Longinus) unlocked at MAGI!"
    });
  } else if (spec.number === 9 && ws.angel9Choice === "option_b_manual") {
    triggerCutscene("CS-24", {
      title: "THE HARDER PATH",
      subtitle: "Ritsuko: \"The numbers don't care. But I understand why.\""
    });
  } else if (spec.number === 10) {
    // Canon Finale Completion -> Eva Unit 01 ascends suspended in the air & triggers Act 4 LCL Void!
    ws.mpEvaFinalePhase = 2;
    ws.act = 4;
    ws.seeleScenario = 23;
    ws.battleState = "AFTERMATH";
    saveWorldState(ws);
    appendCampaignEvent("victory", `${spec.name} defeated — Act 4 Instrumentality initiated`, currentTick);
    ritsukoPostBattleAnalysis("victory", spec.id, currentTick);
    activeEncounter = null;
    syncEncounterToWorldState();
    triggerCutscene("CS-14", {
      title: "UNIT 01 SUSPENDED IN THE SKY",
      subtitle: "Encircled by the S2-Engine EVAs, Eva Unit 01 initiates Human Instrumentality..."
    });
    return { defeated: spec.id, triggerInstrumentality: true };
  } else {
    triggerCutscene("CS-05", { angelName: spec.name });
  }

  ws.battleState = "AFTERMATH";
  saveWorldState(ws);
  const storyAngelCount = (SPEC.campaign?.angel_order || []).filter(id => ws.angelsDefeated.includes(id)).length;
  appendCampaignEvent("victory", `${spec.name} neutralized (${storyAngelCount}/${(SPEC.campaign?.angel_order || []).length} authored Angel encounters complete)`, currentTick);
  ritsukoPostBattleAnalysis("victory", spec.id, currentTick);
  // Advance exact Survival Campaign Minecraft-Day Schedule (10-13d Shamshel, 10d Ramiel, 5d Volcano -> Firearms, 10d gaps, 20d Final Prep!)
  const nextSchedule = campaignMissionId && isAuthoredAngel
    ? scheduleNextCampaignAngel(spec.id, currentTick)
    : { scheduled: false, reason: "non_campaign_encounter" };
  const defeatedId = spec.id;
  activeEncounter = null;
  syncEncounterToWorldState();

  // POST-BATTLE AUTOMATIC RETURN TO CENTRAL DOGMA STANDS (PRESERVING EXACT HP, WEAR & SEVERED 3D LIMBS!) + CITY RE-EMERGENCE!
  returnEvasToCentralDogmaStands(targetDim);
  emergeCityToSurface(targetDim);

  return { defeated: defeatedId, triggerInstrumentality: false, totalDefeated: ws.angelsDefeated.length };
}

/**
 * Triggers a Lilith pilot emergency cutscene slot if Unit 01 takes a critical hit during an Angel fight.
 */
export function handlePilotCriticalHitInBattle(player, currentTick) {
  const ps = getPilotState(player);
  const angelNum = activeEncounter ? activeEncounter.spec.number : 1;
  if (ps.isLilithPilot) {
    return triggerLilithEmergencyHospitalSlot(player, angelNum, currentTick);
  }
  return { triggered: false };
}

// ===========================================================================
// ASYNCHRONOUS MULTIPLAYER BATTLE LIFECYCLE & 10-DAY TOTAL PARTY WIPE RECOVERY
// ===========================================================================

/**
 * Handles a player disconnecting at any time — including mid-Angel battle or mid-recovery.
 * Offline players NEVER take damage or lose equipment. If 0 participating pilots remain online,
 * the battle safely transitions ACTIVE -> PAUSED while preserving exact Angel HP & phase.
 */
export function handlePilotDisconnect(playerId, playerName, currentTick = 0) {
  const ws = getWorldState();
  const enc = getActiveEncounter();
  const remainingOnline = world.getAllPlayers().filter(p => p.id !== playerId);

  if (enc && enc.hp > 0 && enc.battleState === "ACTIVE") {
    const remainingPilots = remainingOnline.filter(p =>
      enc.participatingPilotIds.includes(p.id) || Boolean(getPilotState(p).pilotingEvaId)
    );
    if (remainingOnline.length === 0 || remainingPilots.length === 0) {
      enc.battleState = "PAUSED";
      ws.battleState = "PAUSED";
      syncEncounterToWorldState();
      appendCampaignEvent("battle_paused", `${playerName} disconnected — ${enc.spec.name} paused at ${enc.hp}/${enc.maxHp} HP`, currentTick);
      ritsukoPilotDisconnectUpdate(playerName, 0, currentTick);
      return { paused: true, remainingPilots: 0, preservedHp: enc.hp };
    }
    appendCampaignEvent("pilot_disconnect", `${playerName} disconnected mid-battle (${remainingPilots.length} pilot(s) active)`, currentTick);
    ritsukoPilotDisconnectUpdate(playerName, remainingPilots.length, currentTick);
    return { paused: false, remainingPilots: remainingPilots.length, preservedHp: enc.hp };
  }
  return { paused: false, remainingPilots: remainingOnline.length };
}

/**
 * Handles a returning or late-joining player reconnecting during standby, paused battle, active battle, or recovery.
 * Never resets campaign progress, never creates duplicate Angels, and delivers ONE concise missed-event briefing.
 */
export function handlePilotReconnect(player, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const enc = getActiveEncounter();

  let resumedBattle = false;
  if (enc && enc.hp > 0) {
    if (!enc.participatingPilotIds.includes(player.id)) {
      enc.participatingPilotIds.push(player.id);
    }
    if (enc.battleState === "PAUSED") {
      enc.battleState = "ACTIVE";
      ws.battleState = "ACTIVE";
      resumedBattle = true;
      appendCampaignEvent("battle_resumed", `${player.name} reconnected — resumed ${enc.spec.name} at ${enc.hp}/${enc.maxHp} HP`, currentTick);
    }
    syncEncounterToWorldState();
  }

  // Deliver concise missed-event briefing (does NOT replay old voice lines)
  const briefing = ritsukoReconnectBriefing(player, currentTick);
  if (ws.recovery.active) {
    ritsukoRecoveryGuidance(player, currentTick);
  }
  return {
    resumedBattle,
    battleState: ws.battleState,
    inRecovery: ws.recovery.active,
    preservedAngelId: ws.recovery.preservedAngelId || enc?.spec.id || null,
    preservedAngelHp: enc ? enc.hp : ws.recovery.preservedAngelHp,
    syncRateRestored: ps.syncRate,
    briefing
  };
}

/**
 * Explicit tactical retreat during battle — transitions ACTIVE -> RETREAT -> AFTERMATH while preserving Angel HP.
 */
export function requestTacticalRetreat(player, currentTick = 0) {
  const ws = getWorldState();
  const enc = getActiveEncounter();
  if (!enc || enc.hp <= 0) return { ok: false, reason: "no_active_battle" };
  enc.battleState = "RETREAT";
  ws.battleState = "RETREAT";
  ws.recovery.preservedAngelId = enc.spec.id;
  ws.recovery.preservedAngelHp = enc.hp;
  ws.recovery.preservedAngelMaxHp = enc.maxHp;
  ws.recovery.preservedBattlePhase = enc.phase;
  syncEncounterToWorldState();
  appendCampaignEvent("retreat", `${player.name} executed tactical retreat (${enc.spec.name} held at ${enc.hp} HP)`, currentTick);
  ws.battleState = "AFTERMATH";
  activeEncounter = null;
  syncEncounterToWorldState();
  return { ok: true, preservedAngelId: ws.recovery.preservedAngelId, preservedAngelHp: ws.recovery.preservedAngelHp };
}

/**
 * Records an EVA unit being defeated during an Angel battle.
 * - If other participating EVAs are still operational, combat continues!
 * - If EVERY participating EVA is defeated (Total Party Wipe), preserves the Angel at its EXACT
 *   remaining HP, preserves campaign & player progress, records persistent subsystem damage,
 *   and initiates the persistent 10-Minecraft-day Recovery Period!
 */
export function recordEvaDefeatedInBattle(player, evaId, battleDamage = {}, currentTick = 0) {
  const ws = getWorldState();
  const enc = getActiveEncounter();
  const cond = { ...getEvaCondition(evaId) };

  // Apply realistic battle-caused damage across subsystems (default severe wipe wear if unspecified)
  cond.structural = Math.max(0, Math.round(cond.structural - (battleDamage.structural ?? 65)));
  cond.legs = Math.max(0, Math.round(cond.legs - (battleDamage.legs ?? 55)));
  cond.arms = Math.max(0, Math.round(cond.arms - (battleDamage.arms ?? 50)));
  cond.weapons = Math.max(0, Math.round(cond.weapons - (battleDamage.weapons ?? 45)));
  cond.energy = Math.max(0, Math.round(cond.energy - (battleDamage.energy ?? 60)));
  cond.syncInstability = Math.max(0, Math.round(cond.syncInstability - (battleDamage.syncInstability ?? 40)));
  cond.defeated = true;
  saveEvaCondition(evaId, cond);

  // Safely eject the defeated pilot without resetting inventory/campaign
  const ps = getPilotState(player);
  ps.pilotingEvaId = null;
  ps.atFieldActive = false;
  savePilotState(player, ps);

  if (enc && !enc.defeatedEvaIds.includes(evaId)) {
    enc.defeatedEvaIds.push(evaId);
  }

  // Check if any other participating online pilot still has an active operational EVA
  const survivingPilots = world.getAllPlayers().filter(p => {
    const pState = getPilotState(p);
    if (!pState.pilotingEvaId) return false;
    const c = getEvaCondition(pState.pilotingEvaId);
    return !c.defeated;
  });

  if (survivingPilots.length > 0) {
    if (enc) syncEncounterToWorldState();
    appendCampaignEvent("eva_down", `${evaId} neutralized; ${survivingPilots.length} EVA(s) still holding the line`, currentTick);
    return {
      totalPartyWipe: false,
      survivingEvaCount: survivingPilots.length,
      battleState: enc ? enc.battleState : ws.battleState,
      evaCondition: cond
    };
  }

  // TOTAL PARTY WIPE DETECTED -> Preserve Angel & Campaign, Enter Persistent 10-Day Recovery Period!
  const targetId = enc ? enc.spec.id : (ws.activeAngelId || ws.recovery.preservedAngelId || "sachiel");
  const targetHp = enc ? enc.hp : (ws.recovery.preservedAngelHp || 500);
  const targetMaxHp = enc ? enc.maxHp : (ws.recovery.preservedAngelMaxHp || 600);
  const targetPhase = enc ? enc.phase : (ws.recovery.preservedBattlePhase || 1);

  ws.battleState = "DEFEAT";
  ws.recovery = {
    active: true,
    wipeCount: (ws.recovery.wipeCount || 0) + 1,
    startedAtCampaignTick: ws.campaignClockTicks,
    endsAtCampaignTick: ws.campaignClockTicks + RECOVERY_DURATION_TICKS,
    preservedAngelId: targetId,
    preservedAngelHp: targetHp,
    preservedAngelMaxHp: targetMaxHp,
    preservedBattlePhase: targetPhase,
    earlyDeploymentApproved: false,
    repairMissionsCompleted: 0,
    expiredHandled: false
  };
  // Suspend active battle without resetting the Angel's HP or campaign Act!
  activeEncounter = null;
  ws.activeEncounterSync = null;
  ws.battleState = "AFTERMATH";
  saveWorldState(ws);

  appendCampaignEvent(
    "total_party_wipe",
    `Total Party Wipe #${ws.recovery.wipeCount}! ${targetId} preserved at ${targetHp}/${targetMaxHp} HP. 10-day recovery active.`,
    currentTick
  );
  ritsukoPostBattleAnalysis("wipe", targetId, currentTick);
  ritsukoRecoveryGuidance(player, currentTick);

  return {
    totalPartyWipe: true,
    wipeCount: ws.recovery.wipeCount,
    recoveryActive: true,
    preservedAngelId: targetId,
    preservedAngelHp: targetHp,
    preservedAngelMaxHp: targetMaxHp,
    recoveryEndsAtTick: ws.recovery.endsAtCampaignTick,
    evaCondition: cond
  };
}

/**
 * Resumes the exact preserved Angel encounter from recovery (either after repairing OR deploying early).
 * NEVER resets the Angel to full health!
 */
export function resumePreservedEncounterFromRecovery(player, currentTick = 0) {
  const ws = getWorldState();
  const targetId = ws.recovery.preservedAngelId;
  if (!targetId || ws.recovery.preservedAngelHp <= 0) return null;

  const preservedHp = ws.recovery.preservedAngelHp;
  const preservedPhase = ws.recovery.preservedBattlePhase || 1;
  ws.recovery.active = false;
  ws.recovery.earlyDeploymentApproved = ws.campaignClockTicks < ws.recovery.endsAtCampaignTick;
  saveWorldState(ws);

  const enc = spawnAngelEncounter(targetId, player?.dimension, { x: 0, y: 80, z: 48 });
  if (enc) {
    enc.hp = Math.min(enc.maxHp, preservedHp);
    enc.phase = preservedPhase;
    enc.battleState = "ACTIVE";
    syncEncounterToWorldState();
  }
  appendCampaignEvent("recovery_redeploy", `Re-engaged ${targetId} at preserved ${preservedHp} HP`, currentTick);
  return enc;
}

/**
 * Advances the unified monotonic campaign clock (24,000 ticks = 1 Minecraft day; 240,000 = 10 days).
 * When the 10-day recovery window expires naturally, NERV automated emergency repairs restore
 * defeated units to 75% baseline operational status while STILL preserving the Angel's remaining HP!
 */
export function advanceRecoveryCampaignClock(deltaTicks, currentTick = 0) {
  if (!deltaTicks || deltaTicks <= 0) return { expired: false };
  const ws = getWorldState();
  ws.campaignClockTicks = (ws.campaignClockTicks || 0) + deltaTicks;

  if (ws.recovery.active && ws.campaignClockTicks >= ws.recovery.endsAtCampaignTick && !ws.recovery.expiredHandled) {
    ws.recovery.active = false;
    ws.recovery.expiredHandled = true;
    // NERV 10-day automated baseline recovery restores defeated EVAs to >= 75% operational readiness
    for (const eid of ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
      const c = getEvaCondition(eid);
      c.structural = Math.max(c.structural, 75);
      c.legs = Math.max(c.legs, 75);
      c.arms = Math.max(c.arms, 75);
      c.weapons = Math.max(c.weapons, 75);
      c.energy = Math.max(c.energy, 75);
      c.syncInstability = Math.max(c.syncInstability, 75);
      c.defeated = false;
      ws.evaCondition[eid] = c;
      ws.evaArmorIntegrity[eid] = c.structural;
    }
    saveWorldState(ws);
    appendCampaignEvent(
      "recovery_expired",
      `10-day recovery complete. EVAs restored to >=75% baseline; ${ws.recovery.preservedAngelId} still at ${ws.recovery.preservedAngelHp} HP.`,
      currentTick
    );
    return {
      expired: true,
      campaignClockTicks: ws.campaignClockTicks,
      preservedAngelId: ws.recovery.preservedAngelId,
      preservedAngelHp: ws.recovery.preservedAngelHp
    };
  }

  saveWorldState(ws);
  const ticksLeft = ws.recovery.active ? Math.max(0, ws.recovery.endsAtCampaignTick - ws.campaignClockTicks) : 0;
  return {
    expired: false,
    campaignClockTicks: ws.campaignClockTicks,
    ticksRemaining: ticksLeft,
    daysRemaining: Math.round((ticksLeft / 24000) * 100) / 100
  };
}

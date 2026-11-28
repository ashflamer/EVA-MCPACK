/**
 * State Manager — Persistent World & Pilot State via Bedrock 26.60 Dynamic Properties
 * Handles: Acts 0-4, Pre-Invasion Countdown, City Integrity, SEELE Scenarios 1-23,
 * Angel Behavioral Flag Registry, Lilith Bond + Multiplayer Softlock Fallback,
 * Sync Rate, Paced Trauma Tiers, Bond Scores, Specialities, NG+, & Accessibility Config.
 */

import { world } from "@minecraft/server";
import { SPEC } from "../data/specData.js";

const WORLD_KEY = "ngtimpact:world_state_v21";
const PLAYER_PREFIX = "ngtimpact:pilot_";

export function defaultWorldState() {
  return {
    act: 0, // 0=Antarctica Prologue, 1=Tokyo-2 & NERV, 2=Angel War, 3=Fracture/Finale, 4=Instrumentality
    ngPlus: false,
    ngPlusUnlocked: false,
    classifiedArchiveUnlocked: false,
    cityIntegrity: 100,
    cityBlocksInitial: 400,
    cityBlocksDestroyed: 0,
    cityBlocksRebuilt: 0,
    atProjectorsPowered: 0,
    watchtowersBuilt: 0,
    nervHqPowered: false,
    evaAssembled: { eva_unit_00: false, eva_unit_01: false, eva_unit_02: false },
    evaArmorIntegrity: { eva_unit_00: 100, eva_unit_01: 100, eva_unit_02: 100 },
    preInvasionCountdownSec: SPEC.quests.pre_invasion_countdown.default_cycles * SPEC.quests.pre_invasion_countdown.cycle_duration_seconds,
    operationalCycle: 1,
    operationalHour: 8,
    seeleScenario: 1,
    seeleCountdownVisible: false,
    blackoutRemainingSec: 0,
    monolithsFound: 0,
    angelsDefeated: [],
    activeAngelId: null,
    lilithPilotId: null,
    lilithPilotName: null,
    lilithPilotLastSeenTick: 0,
    lilithCustomRouteUnlocked: false,
    spearSacrificeComplete: false,
    spearCrafted: false,
    angel9Choice: null, // "option_a_dummy" | "option_b_manual"
    mpEvaFinalePhase: 0, // 0=inactive, 1=00&02 fighting/falling, 2=01 suspended ascent
    unlockedResearch: [],
    lockedResearchTimers: {},
    completedQuests: [],
    triggeredMonologues: [],
    behavioralFlags: {
      atfield_direction: "N",
      combat_range: "mid",
      defense_zone: "NE",
      cable_behavior: "steady",
      weapon_primary: "progressive_knife",
      berserk_frequency: 0,
      directionCounts: { N: 0, S: 0, E: 0, W: 0 },
      weaponCounts: {}
    },
    config: {
      reduceFlashes: false,
      reduceScreenShake: false,
      reduceStatic: false,
      lowEndMode: false,
      fullScaleEvas: false,
      subtitlesAlwaysOn: true
    }
  };
}

export function defaultPilotState(playerName) {
  return {
    name: playerName,
    contentWarningSeen: false,
    syncRate: 45,
    peakSyncRate: 45,
    traumaTier: 0,
    traumaGainedInAct: {},
    isLilithPilot: false,
    lilithResidueHeld: false,
    bonusHeartsGranted: false,
    hospitalCooldownUntilTick: 0,
    lclPulseScore: 0,
    lclLastSessionTick: 0,
    pilotingEvaId: null,
    equippedWeapon: "progressive_knife",
    umbilicalConnected: true,
    batteryTier: 1,
    batterySecondsLeft: 300,
    atFieldCharge: 100,
    atFieldActive: false,
    berserkRemainingSec: 0,
    syncSacrificed: false,
    specialities: [],
    bonds: {
      misato: 20,
      ritsuko: 15,
      makoto: 15,
      maya: 15,
      shigeru: 15,
      kaworu: 0
    },
    lclSession: {
      active: false,
      questionIds: [],
      answers: [],
      startedTick: 0,
      completed: false,
      passedThreshold: false,
      choseLive: null
    }
  };
}

let cachedWorldState = null;

export function getWorldState() {
  if (cachedWorldState) return cachedWorldState;
  try {
    const raw = world.getDynamicProperty(WORLD_KEY);
    if (typeof raw === "string" && raw.length > 0) {
      cachedWorldState = { ...defaultWorldState(), ...JSON.parse(raw) };
      return cachedWorldState;
    }
  } catch {
    // Recover gracefully if corrupted
  }
  cachedWorldState = defaultWorldState();
  saveWorldState(cachedWorldState);
  return cachedWorldState;
}

export function saveWorldState(state) {
  cachedWorldState = state;
  try {
    const serialized = JSON.stringify(state);
    if (serialized.length < 30000) {
      world.setDynamicProperty(WORLD_KEY, serialized);
    }
  } catch {
    // Non-fatal in mock or oversized scenarios
  }
}

export function resetWorldStateCache() {
  cachedWorldState = null;
}

export function getPilotState(player) {
  if (!player) return defaultPilotState("Unknown");
  const key = PLAYER_PREFIX + player.id;
  try {
    const raw = player.getDynamicProperty(key);
    if (typeof raw === "string" && raw.length > 0) {
      return { ...defaultPilotState(player.name), ...JSON.parse(raw) };
    }
  } catch {
    // Fallback to clean state
  }
  const fresh = defaultPilotState(player.name);
  savePilotState(player, fresh);
  return fresh;
}

export function savePilotState(player, state) {
  if (!player) return;
  try {
    player.setDynamicProperty(PLAYER_PREFIX + player.id, JSON.stringify(state));
  } catch {
    // Non-fatal
  }
}

/**
 * Adds a Trauma Tier with strict pacing guard:
 * - Regular Minecraft death NEVER adds trauma.
 * - Max +1 Trauma Tier per Act (so players never hit Tier 5 by mid-game).
 */
export function tryAddTrauma(player, reason) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const rules = SPEC.evas.trauma_rules;
  if (!rules.triggers.includes(reason)) return false;
  if (ps.traumaTier >= rules.max_tier) return false;

  const actKey = String(ws.act);
  const gainedThisAct = ps.traumaGainedInAct[actKey] || 0;
  if (gainedThisAct >= rules.max_increase_per_act) return false;

  ps.traumaTier = Math.min(rules.max_tier, ps.traumaTier + 1);
  ps.traumaGainedInAct[actKey] = gainedThisAct + 1;
  ps.syncRate = Math.max(ps.isLilithPilot ? 50 : 0, ps.syncRate - 3);
  savePilotState(player, ps);
  return true;
}

/**
 * Adjusts Sync Rate while enforcing Lilith floor (50%), Trauma Tier 2 cap (-10%), and 400% ceiling.
 */
export function adjustSyncRate(player, delta) {
  const ps = getPilotState(player);
  let effectiveDelta = delta;
  if (delta > 0 && ps.traumaTier >= 1) {
    effectiveDelta = delta * 0.95;
  }
  const minFloor = ps.isLilithPilot && !ps.syncSacrificed ? 50 : 0;
  const maxCap = ps.traumaTier >= 2 ? 360 : 400;
  ps.syncRate = Math.max(minFloor, Math.min(maxCap, Math.round((ps.syncRate + effectiveDelta) * 10) / 10));
  if (ps.syncRate > ps.peakSyncRate) ps.peakSyncRate = ps.syncRate;
  savePilotState(player, ps);
  return ps.syncRate;
}

/**
 * Reassigns Lilith Pilot cleanly (multiplayer softlock protection).
 */
export function assignLilithPilot(player, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  ws.lilithPilotId = player.id;
  ws.lilithPilotName = player.name;
  ws.lilithPilotLastSeenTick = currentTick;
  ps.isLilithPilot = true;
  ps.syncRate = Math.max(ps.syncRate, 70);
  ps.lilithResidueHeld = true;
  saveWorldState(ws);
  savePilotState(player, ps);
  return { ws, ps };
}

export function isLilithSoftlockFallbackAvailable(currentTick) {
  const ws = getWorldState();
  if (!ws.lilithPilotId) return true;
  const timeoutTicks = (SPEC.lilithRoute.softlock_fallback.offline_timeout_minutes || 45) * 60 * 20;
  return (currentTick - (ws.lilithPilotLastSeenTick || 0)) >= timeoutTicks;
}

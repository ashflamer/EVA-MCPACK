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

export const TICKS_PER_CAMPAIGN_DAY = 24000;
export const RECOVERY_DURATION_DAYS = 10;
export const RECOVERY_DURATION_TICKS = TICKS_PER_CAMPAIGN_DAY * RECOVERY_DURATION_DAYS; // 240,000 ticks

export function defaultEvaSubsystemCondition() {
  return {
    structural: 100,
    legs: 100,
    arms: 100,
    weapons: 100,
    energy: 100,
    syncInstability: 100,
    defeated: false,
    upgrades: []
  };
}

export function defaultWorldState() {
  return {
    act: 0, // 0=Antarctica Prologue, 1=Tokyo-2 & NERV, 2=Angel War, 3=Fracture/Finale, 4=Instrumentality
    campaignClockTicks: 0, // Unified monotonic Minecraft campaign clock (24,000 ticks/day)
    battleState: "IDLE", // IDLE | PREPARATION | ACTIVE | PAUSED | VICTORY | RETREAT | DEFEAT | AFTERMATH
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
    magiTerminalOnline: false,
    structuresBuilt: {
      antarctica: false,
      nervHq: false,
      tokyo2: false,
      terminalDogma: false,
      gaghielCarrier: false
    },
    hqOrigin: null,
    evaBayOrigin: null,
    centralDogmaHangarOrigin: null,
    terminalDogmaOrigin: null,
    volcanoOrigin: null,
    cityState: "SURFACED", // SURFACED | RETRACTING | RETRACTED | EMERGING
    umbilicalPowerPoints: [], // 3 ground power socket hubs, each carrying 3 solid-black umbilical cables (9 total)
    umbilicalAssignments: {}, // evaId -> { pointIndex, cableSlot, x, y, z, maxRange }
    generatedSectors: {},
    evaAssembled: { eva_unit_00: false, eva_unit_01: false, eva_unit_02: false },
    evaAssemblyJobs: {},
    evaHullHp: { eva_unit_00: 1000, eva_unit_01: 1000, eva_unit_02: 1000 },
    evaArmorIntegrity: { eva_unit_00: 100, eva_unit_01: 100, eva_unit_02: 100 },
    evaShutdown: { eva_unit_00: false, eva_unit_01: false, eva_unit_02: false },
    evaSeveredLimbs: {
      eva_unit_00: { leftArm: false, rightArm: false, leftLeg: false, rightLeg: false },
      eva_unit_01: { leftArm: false, rightArm: false, leftLeg: false, rightLeg: false },
      eva_unit_02: { leftArm: false, rightArm: false, leftLeg: false, rightLeg: false }
    },
    evaHitCounts: {
      eva_unit_00: { core: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 },
      eva_unit_01: { core: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 },
      eva_unit_02: { core: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 }
    },
    evaCondition: {
      eva_unit_00: defaultEvaSubsystemCondition(),
      eva_unit_01: defaultEvaSubsystemCondition(),
      eva_unit_02: defaultEvaSubsystemCondition()
    },
    recovery: {
      active: false,
      wipeCount: 0,
      startedAtCampaignTick: 0,
      endsAtCampaignTick: 0,
      preservedAngelId: null,
      preservedAngelHp: 0,
      preservedAngelMaxHp: 0,
      preservedBattlePhase: 1,
      earlyDeploymentApproved: false,
      repairMissionsCompleted: 0,
      expiredHandled: false
    },
    activeEncounterSync: null,
    discoveredLocations: ["antarctica_site"],
    eventSeq: 0,
    missedEventLog: [], // Capped last 20 significant campaign events for concise reconnect briefings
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
    antarcticaOrigin: null,
    tokyo2Origin: null,
    animeStory: {
      currentEpisode: 0,
      completedEpisodes: [],
      startedAsShinji: true
    },
    squadRoster: {
      shinji: null,
      rei: null,
      asuka: null
    },
    npcCoPilots: {
      eva_unit_00: true,
      eva_unit_01: false,
      eva_unit_02: true
    },
    unitCommands: {
      eva_unit_00: null,
      eva_unit_01: null,
      eva_unit_02: null
    },
    commonCommand: null,
    centralDogmaOrigin: null,
    secretTerminalDogmaOrigin: null,
    gaghielCarrierOrigin: null,
    storyCampaign: {
      currentMissionId: "antarctica_prologue",
      unlockedMissionIds: ["antarctica_prologue"],
      completedMissionIds: [],
      lastUpdatedTick: 0
    },
    campaignSchedule: {
      active: false,
      ready: false,
      readyAnnounced: false,
      stageIndex: 0,
      nextAngelId: null,
      nextAngelDueTick: 0,
      daysRemaining: 0,
      volcanoRadarAnnounced: false,
      volcanoMissionActive: false,
      volcanoEvaId: null,
      firearmsUnlocked: false,
      final20DayPrepActive: false,
      final20DayDueTick: 0
    },
    mpEvaFinale: {
      stage: 0,
      startedTick: 0,
      eva01DelayTicks: 6000,
      eva01DelayRemainingSec: 300,
      eva01Launched: false,
      eva02Impaled: false,
      eva00Overloaded: false,
      eva01LiftProgress: 0,
      mpEvasSpawned: 0,
      blackoutRemainingTicks: 0
    },
    campaignCompleted: false,
    finalTitleCardKey: null,
    config: {
      reduceFlashes: false,
      reduceScreenShake: false,
      reduceStatic: false,
      lowEndMode: false,
      fullScaleEvas: true,
      subtitlesAlwaysOn: true,
      suppressVanillaHostiles: true,
      infiniteWorldStreaming: false
    }
  };
}

export function defaultPilotState(playerName) {
  return {
    name: playerName,
    pilotCharacter: "shinji", // "shinji" (Third Child) | "rei" (First Child) | "asuka" (Second Child)
    sdatTrack: 25,
    lastSdatUseTick: -999,
    contentWarningSeen: false,
    joinedMidCampaign: false,
    audioVolume: 0.85,
    subtitlesEnabled: true,
    evaCameraMode: "panoramic_visor", // panoramic_visor | giant_orbit
    seenDialogueIds: [],
    lastSeenEventSeq: 0,
    chosenStrategy: "balanced", // aggressive | balanced | defensive | flank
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
    dummySessionsCompleted: 0,
    lastDummyTrainTick: -999,
    volcanoProgSuitEquipped: false,
    inRedLclRealm: false,
    personalEnding: null,
    pilotingEvaId: null,
    boardedAtTick: 0,
    missedRideChecks: 0,
    bondedEvaId: null, // EVA this player crafted or ran their 1st mission in (+Sync & performance affinity!)
    equippedWeapon: "progressive_knife",
    umbilicalConnected: true,
    batteryTier: 1,
    batterySecondsLeft: 300,
    atFieldCharge: 100,
    atFieldActive: false,
    atFieldRemainingSec: 0, // Holds A.T. Field barrier active for 2 full minutes (120s)!
    atFieldCooldownSec: 0,  // Short 15-second cooldown after A.T. Field ends!
    proneSniperActive: false, // TRUE strictly when EVA-00 aims Positron Sniper Rifle in prone/"sleeping" position!
    longinusCooldownSec: 0, // Recoil lockout after unleashing Spear of Longinus!
    berserkRemainingSec: 0,
    berserkAutonomous: false, // True when EVA-01 takes over autonomously (pilot has NO control!)
    launchInProgress: false,
    syncSacrificed: false,
    specialities: [],
    bonds: {
      misato: 20,
      ritsuko: 15,
      makoto: 15,
      maya: 15,
      shigeru: 15,
      kaworu: 0,
      gendo: 5,
      rei: 15,
      asuka: 10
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

function mergeWorldState(rawObj) {
  const def = defaultWorldState();
  const merged = { ...def, ...(rawObj || {}) };
  merged.recovery = { ...def.recovery, ...(rawObj?.recovery || {}) };
  merged.config = { ...def.config, ...(rawObj?.config || {}) };
  merged.campaignSchedule = { ...def.campaignSchedule, ...(rawObj?.campaignSchedule || {}) };
  merged.storyCampaign = { ...def.storyCampaign, ...(rawObj?.storyCampaign || {}) };
  if (!Array.isArray(merged.storyCampaign.unlockedMissionIds)) merged.storyCampaign.unlockedMissionIds = [...def.storyCampaign.unlockedMissionIds];
  if (!Array.isArray(merged.storyCampaign.completedMissionIds)) merged.storyCampaign.completedMissionIds = [];
  if (!rawObj?.storyCampaign) {
    const legacyMissionIds = (SPEC.campaign?.missions || [])
      .filter(mission => mission.completion === "angel_defeated" && (merged.angelsDefeated || []).includes(mission.angel_id))
      .map(mission => mission.id);
    if (merged.act > 0 && !legacyMissionIds.includes("antarctica_prologue")) legacyMissionIds.unshift("antarctica_prologue");
    merged.storyCampaign.completedMissionIds = [...new Set([...merged.storyCampaign.completedMissionIds, ...legacyMissionIds])];
  }
  merged.mpEvaFinale = { ...def.mpEvaFinale, ...(rawObj?.mpEvaFinale || {}) };
  merged.structuresBuilt = { ...def.structuresBuilt, ...(rawObj?.structuresBuilt || {}) };
  merged.evaAssemblyJobs = { ...(rawObj?.evaAssemblyJobs || {}) };
  merged.behavioralFlags = { ...def.behavioralFlags, ...(rawObj?.behavioralFlags || {}) };
  merged.evaHullHp = { ...def.evaHullHp, ...(rawObj?.evaHullHp || {}) };
  merged.evaShutdown = { ...def.evaShutdown, ...(rawObj?.evaShutdown || {}) };
  merged.umbilicalAssignments = { ...(rawObj?.umbilicalAssignments || {}) };
  if (!Array.isArray(merged.umbilicalPowerPoints)) merged.umbilicalPowerPoints = [];
  merged.evaSeveredLimbs = {
    eva_unit_00: { ...def.evaSeveredLimbs.eva_unit_00, ...(rawObj?.evaSeveredLimbs?.eva_unit_00 || {}) },
    eva_unit_01: { ...def.evaSeveredLimbs.eva_unit_01, ...(rawObj?.evaSeveredLimbs?.eva_unit_01 || {}) },
    eva_unit_02: { ...def.evaSeveredLimbs.eva_unit_02, ...(rawObj?.evaSeveredLimbs?.eva_unit_02 || {}) }
  };
  merged.evaHitCounts = {
    eva_unit_00: { ...def.evaHitCounts.eva_unit_00, ...(rawObj?.evaHitCounts?.eva_unit_00 || {}) },
    eva_unit_01: { ...def.evaHitCounts.eva_unit_01, ...(rawObj?.evaHitCounts?.eva_unit_01 || {}) },
    eva_unit_02: { ...def.evaHitCounts.eva_unit_02, ...(rawObj?.evaHitCounts?.eva_unit_02 || {}) }
  };
  merged.evaCondition = {
    eva_unit_00: { ...defaultEvaSubsystemCondition(), ...(rawObj?.evaCondition?.eva_unit_00 || {}) },
    eva_unit_01: { ...defaultEvaSubsystemCondition(), ...(rawObj?.evaCondition?.eva_unit_01 || {}) },
    eva_unit_02: { ...defaultEvaSubsystemCondition(), ...(rawObj?.evaCondition?.eva_unit_02 || {}) }
  };
  if (!Array.isArray(merged.discoveredLocations)) merged.discoveredLocations = ["antarctica_site"];
  if (!Array.isArray(merged.missedEventLog)) merged.missedEventLog = [];
  return merged;
}

export function getWorldState() {
  if (cachedWorldState) return cachedWorldState;
  try {
    const raw = world.getDynamicProperty(WORLD_KEY);
    if (typeof raw === "string" && raw.length > 0) {
      cachedWorldState = mergeWorldState(JSON.parse(raw));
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

export function appendCampaignEvent(kind, summary, tick = 0) {
  const ws = getWorldState();
  ws.eventSeq = (ws.eventSeq || 0) + 1;
  ws.missedEventLog.push({ seq: ws.eventSeq, tick, kind, summary });
  if (ws.missedEventLog.length > 20) {
    ws.missedEventLog = ws.missedEventLog.slice(-20);
  }
  saveWorldState(ws);
  return ws.eventSeq;
}

export function getEvaCondition(evaId) {
  const ws = getWorldState();
  if (!ws.evaCondition[evaId]) {
    ws.evaCondition[evaId] = defaultEvaSubsystemCondition();
    saveWorldState(ws);
  }
  return ws.evaCondition[evaId];
}

export function saveEvaCondition(evaId, cond) {
  const ws = getWorldState();
  ws.evaCondition[evaId] = { ...defaultEvaSubsystemCondition(), ...cond };
  ws.evaArmorIntegrity[evaId] = Math.round(ws.evaCondition[evaId].structural);
  saveWorldState(ws);
}

export function discoverLocation(locationId) {
  const ws = getWorldState();
  if (!ws.discoveredLocations.includes(locationId)) {
    ws.discoveredLocations.push(locationId);
    saveWorldState(ws);
    return true;
  }
  return false;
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

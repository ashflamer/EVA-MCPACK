/**
 * Story System — Acts 0-4, Playable Antarctica Prologue, Pre-Invasion Countdown,
 * 24 Side Quests, MAGI Research Tree, Spear of Longinus Sync Sacrifice (post-Angel 8),
 * SEELE Active Threat (Night Helicopter Patrols + Scenarios 1-23), & Configurable Lilith Route.
 */

import { world, system, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SPEC } from "../data/specData.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState,
  assignLilithPilot,
  isLilithSoftlockFallbackAvailable,
  discoverLocation,
  TICKS_PER_CAMPAIGN_DAY
} from "./stateManager.js";
import { broadcastRadioTransmission, playSoundSafe, playBgmForAll } from "./audioSystem.js";
import { triggerCutscene } from "./cutsceneSystem.js";
import {
  buildAntarcticaPrologueSite,
  buildNervHqAndTokyo2,
  buildGaghielCarrier,
  spawnStoryCharacter
} from "./worldBuilder.js";

const STORY_MISSIONS = Array.isArray(SPEC.campaign?.missions) ? SPEC.campaign.missions : [];
const STORY_MISSION_BY_ID = new Map(STORY_MISSIONS.map(mission => [mission.id, mission]));
const STORY_MISSION_BY_ANGEL_ID = new Map(
  STORY_MISSIONS.filter(mission => mission.angel_id).map(mission => [mission.angel_id, mission])
);
const CAMPAIGN_ANGEL_ORDER = Array.isArray(SPEC.campaign?.angel_order) ? SPEC.campaign.angel_order : [];
const CAMPAIGN_ANGEL_COUNT = CAMPAIGN_ANGEL_ORDER.length;

function ensureStoryCampaignState(ws) {
  if (!ws.storyCampaign || typeof ws.storyCampaign !== "object") {
    ws.storyCampaign = { currentMissionId: null, unlockedMissionIds: [], completedMissionIds: [], lastUpdatedTick: 0 };
  }
  if (!Array.isArray(ws.storyCampaign.unlockedMissionIds)) ws.storyCampaign.unlockedMissionIds = [];
  if (!Array.isArray(ws.storyCampaign.completedMissionIds)) ws.storyCampaign.completedMissionIds = [];
  return ws.storyCampaign;
}

function campaignNowTick(ws, suppliedTick = 0) {
  return Math.max(0, Number(ws?.campaignClockTicks || 0), Number(suppliedTick || 0));
}

function getCompletedCampaignAngelIds(ws) {
  const defeated = new Set(ws.angelsDefeated || []);
  const ledger = new Set(ensureStoryCampaignState(ws).completedMissionIds);
  return new Set(CAMPAIGN_ANGEL_ORDER.filter(id =>
    defeated.has(id) || ledger.has(STORY_MISSION_BY_ANGEL_ID.get(id)?.id)
  ));
}

function getExpectedCampaignAngelId(ws) {
  const completed = getCompletedCampaignAngelIds(ws);
  return CAMPAIGN_ANGEL_ORDER.find(id => !completed.has(id)) || null;
}

function isCampaignMissionComplete(mission, ws) {
  const ledger = ensureStoryCampaignState(ws).completedMissionIds;
  switch (mission?.completion) {
    case "second_impact_transition": return ws.act > 0 || ledger.includes(mission.id);
    case "nerv_hq_powered": return Boolean(ws.nervHqPowered && ws.magiTerminalOnline) || ledger.includes(mission.id);
    case "eva_unit_00_assembled": return Boolean(ws.evaAssembled?.eva_unit_00) || ledger.includes(mission.id);
    case "angel_defeated": return (ws.angelsDefeated || []).includes(mission.angel_id) || ledger.includes(mission.id);
    case "kaworu_bond_milestone": return (ws.completedQuests || []).includes("q22_kaworu_dialogue") || ledger.includes(mission.id);
    case "finale_launch": return Number(ws.mpEvaFinalePhase || 0) > 0 || ledger.includes(mission.id);
    case "finale_complete": return ledger.includes(mission.id) || Boolean(ws.campaignCompleted);
    case "campaign_complete": return Boolean(ws.campaignCompleted) || ledger.includes(mission.id);
    default: return ledger.includes(mission.id);
  }
}

function resolveCurrentCampaignMissionId(ws) {
  const finalePhase = Number(ws.mpEvaFinalePhase || 0);
  const finalAssaultComplete = ensureStoryCampaignState(ws).completedMissionIds.includes("mp_eva_s2_assault");
  if (ws.campaignCompleted || finalAssaultComplete || (ws.act >= 4 && finalePhase === 0)) return "instrumentality";
  if (finalePhase > 0) return "mp_eva_s2_assault";
  if (ws.act <= 0) return "antarctica_prologue";
  if (!ws.nervHqPowered || !ws.magiTerminalOnline) return "tokyo2_reconstruction";
  if (!ws.evaAssembled?.eva_unit_00) return "eva00_assembly";

  const activeId = ws.activeAngelId || ws.activeEncounterSync?.id;
  if (activeId) return STORY_MISSION_BY_ANGEL_ID.get(activeId)?.id || "mp_eva_s2_assault";

  const scheduledId = ws.campaignSchedule?.nextAngelId || getExpectedCampaignAngelId(ws);
  if (scheduledId === "mp_eva_s2_assault") {
    return ws.campaignSchedule?.final20DayPrepActive || ws.campaignSchedule?.active
      ? "final_preparations"
      : "mp_eva_s2_assault";
  }
  if (scheduledId) return STORY_MISSION_BY_ANGEL_ID.get(scheduledId)?.id || "final_preparations";
  return "sachiel";
}

function reconcileLegacyCampaignSchedule(ws) {
  const schedule = ws.campaignSchedule;
  if (!schedule || schedule.nextAngelId || !ws.evaAssembled?.eva_unit_00) return false;

  const now = campaignNowTick(ws);
  const expected = getExpectedCampaignAngelId(ws);
  const completed = getCompletedCampaignAngelIds(ws);
  if (expected) {
    schedule.nextAngelId = expected;
    schedule.stageIndex = Math.max(0, CAMPAIGN_ANGEL_ORDER.indexOf(expected));
    if (completed.size === 0 && expected === (SPEC.campaign?.initial_angel_id || "sachiel")) {
      const delayDays = Number(SPEC.campaign?.first_angel_delay_days || 10);
      schedule.active = true;
      schedule.ready = false;
      schedule.nextAngelDueTick = now + delayDays * TICKS_PER_CAMPAIGN_DAY;
      schedule.daysRemaining = delayDays;
    } else {
      schedule.active = false;
      schedule.ready = true;
      schedule.nextAngelDueTick = now;
      schedule.daysRemaining = 0;
    }
    schedule.readyAnnounced = false;
  } else {
    const prepDays = Number(SPEC.campaign?.final_preparation_days || 20);
    schedule.nextAngelId = "mp_eva_s2_assault";
    schedule.active = true;
    schedule.ready = false;
    schedule.final20DayPrepActive = true;
    schedule.final20DayDueTick = now + prepDays * TICKS_PER_CAMPAIGN_DAY;
    schedule.nextAngelDueTick = schedule.final20DayDueTick;
    schedule.daysRemaining = prepDays;
  }
  saveWorldState(ws);
  return true;
}

/** Records a campaign ledger event once; side-quest completion remains in `completedQuests`. */
export function completeCampaignMission(missionId, currentTick = 0) {
  const ws = getWorldState();
  const ledger = ensureStoryCampaignState(ws);
  if (!STORY_MISSION_BY_ID.has(missionId) || ledger.completedMissionIds.includes(missionId)) return false;
  ledger.completedMissionIds.push(missionId);
  ledger.lastUpdatedTick = campaignNowTick(ws, currentTick);
  saveWorldState(ws);
  return true;
}

export function setCampaignMissionCurrent(missionId, currentTick = 0) {
  const ws = getWorldState();
  if (!STORY_MISSION_BY_ID.has(missionId)) return false;
  const ledger = ensureStoryCampaignState(ws);
  const changed = ledger.currentMissionId !== missionId || !ledger.unlockedMissionIds.includes(missionId);
  ledger.currentMissionId = missionId;
  if (!ledger.unlockedMissionIds.includes(missionId)) ledger.unlockedMissionIds.push(missionId);
  ledger.lastUpdatedTick = campaignNowTick(ws, currentTick);
  if (changed) saveWorldState(ws);
  return changed;
}

export function getCampaignMissionTimeline() {
  const ws = getWorldState();
  const current = getCurrentStoryMission();
  const currentId = current?.id;
  const ledger = ensureStoryCampaignState(ws);
  return STORY_MISSIONS.map(mission => {
    const completed = isCampaignMissionComplete(mission, ws);
    const optionalUnlocked = Boolean(mission.optional && (
      (ws.angelsDefeated || []).includes(mission.unlock_after)
      || ledger.completedMissionIds.includes(STORY_MISSION_BY_ANGEL_ID.get(mission.unlock_after)?.id)
      || ws.campaignSchedule?.nextAngelId === "mp_eva_s2_assault"
    ));
    const status = completed ? "completed"
      : mission.id === currentId ? "current"
      : optionalUnlocked ? "optional"
      : "locked";
    return { ...mission, status };
  });
}

function isAnimeEpisodeUnlocked(episode, ws = getWorldState()) {
  if (!episode) return false;
  const completedEpisodes = ws.animeStory?.completedEpisodes || [];
  if (episode.ep === 0) {
    return ws.act === 0 || completedEpisodes.includes(0)
      || ensureStoryCampaignState(ws).completedMissionIds.includes("antarctica_prologue");
  }
  if (episode.angelId) {
    const mission = STORY_MISSION_BY_ANGEL_ID.get(episode.angelId);
    if (mission && isCampaignMissionComplete(mission, ws)) return true;
    if (ws.activeAngelId === episode.angelId || ws.activeEncounterSync?.id === episode.angelId) return true;
    if (ws.campaignSchedule?.nextAngelId !== episode.angelId) return false;
    if (episode.angelId === "mp_eva_s2_assault") {
      return Boolean(ws.campaignSchedule?.ready || Number(ws.mpEvaFinalePhase || 0) > 0);
    }
    return true; // The assigned chapter's scene may be replayed during its authored countdown.
  }
  if (episode.ep === 24) {
    return (ws.angelsDefeated || []).includes("bardiel_rogue")
      || ensureStoryCampaignState(ws).completedMissionIds.includes("kaworu_interlude")
      || ws.campaignSchedule?.nextAngelId === "mp_eva_s2_assault";
  }
  return false;
}

/**
 * ACT 0 — Playable Antarctica Expedition Prologue!
 * Players discover Adam's Egg in the Antarctic Lab, collect lab samples, and trigger Second Impact.
 */
export function startAntarcticaPrologue(dimension, origin) {
  const ws = getWorldState();
  ws.act = 0;
  setCampaignMissionCurrent("antarctica_prologue");
  saveWorldState(ws);
  buildAntarcticaPrologueSite(dimension, origin || { x: 0, y: 70, z: 0 });
  playBgmForAll("bgm_01_wasteland", 0.65);

  for (const p of world.getAllPlayers()) {
    p.sendMessage("§9[ACT 0 — ANTARCTICA EXPEDITION] §fInspect §eAdam's Egg§f inside the research vault and extract the lab samples.");
  }
  return { act: 0, stage: "antarctica_lab" };
}

export function triggerSecondImpactTransition(player) {
  const ws = getWorldState();
  if (ws.act > 0) return false;
  ws.act = 1;
  ws.seeleScenario = ws.ngPlus ? 5 : 2;
  completeQuest("q01_antarctic_samples");
  completeCampaignMission("antarctica_prologue");
  setCampaignMissionCurrent("tokyo2_reconstruction");
  saveWorldState(ws);

  triggerCutscene("CS-01", {
    title: "SECOND IMPACT",
    subtitle: "Adam's Egg awakens. Fifteen years later, you wake inside Central Dogma beneath Tokyo-2..."
  });

  // Build Tokyo-2, Underground Central Dogma (with ALL 6 NERV NPCs + Dummy Drones), Volcano & Secret Terminal Dogma
  // FAR, FAR AWAY (+2400, +2400 blocks) from Antarctica!
  if (player && player.dimension) {
    buildNervHqAndTokyo2(player.dimension, player.location || { x: 0, y: 70, z: 0 }, {
      survivalMode: true,
      farFromAntarctica: true
    });
  }
  const updatedWs = getWorldState();
  const spawnDest = updatedWs.centralDogmaOrigin || updatedWs.hqOrigin || { x: 2400, y: 46, z: 2414 };

  playBgmForAll("bgm_02_geofront", 0.65);

  for (const p of world.getAllPlayers()) {
    try {
      p.onScreenDisplay?.setTitle("§b§lACT 1 — TOKYO-2", {
        subtitle: "§7Underground Central Dogma — NERV Headquarters",
        fadeInDuration: 15,
        stayDuration: 80,
        fadeOutDuration: 20
      });
      p.teleport(spawnDest);
    } catch {}
    p.sendMessage(
      `§b[ACT 1 — UNDERGROUND CENTRAL DOGMA] §fYou have been transported far from Antarctica to §eUnderground Central Dogma§f beneath Tokyo-2 (${spawnDest.x}, ${spawnDest.y}, ${spawnDest.z})! Talk to all §b6 NERV NPCs§f around you, gather resources, craft tools & NERV machines, and build §eEVA-00§f first (triggers the 10-Minecraft-Day countdown to Angel 1)!`
    );
  }
  return true;
}

/**
 * Complete Survival Angel Campaign Calendar — Exact Minecraft-Day gaps from EVA-00 completion to Final 20-Day Prep!
 */
export const CAMPAIGN_ANGEL_SCHEDULE = CAMPAIGN_ANGEL_ORDER
  .map(id => {
    const mission = STORY_MISSION_BY_ANGEL_ID.get(id);
    if (!mission || mission.kind !== "angel") return null;
    const days = Math.max(0, Number(mission.days_after_previous || 0));
    return {
      id,
      missionId: mission.id,
      label: mission.title,
      minDays: days,
      maxDays: days,
      volcano: mission.spawn_anchor === "volcano",
      locationId: mission.location_id
    };
  })
  .filter(Boolean);

function getNextCampaignDays(scheduleEntry) {
  return Math.max(0, Number(scheduleEntry?.minDays || 0));
}

function announceCampaignMissionReady(mission, ws, currentTick = 0) {
  if (!mission || ws.campaignSchedule?.readyAnnounced) return false;
  ws.campaignSchedule.readyAnnounced = true;
  saveWorldState(ws);
  broadcastRadioTransmission(
    "misato",
    "Misato Katsuragi",
    `§c[STORY MISSION READY — ${mission.title}] §f${mission.briefing} Objective: ${mission.objective}`,
    "§c"
  );
  return true;
}

/**
 * Advances only the defeated campaign encounter that the authored schedule expected.
 * Admin/debug or spawn-egg encounters never call this progression path.
 */
export function scheduleNextCampaignAngel(defeatedAngelId, currentTick = 0, _rng = null) {
  const ws = getWorldState();
  const idx = CAMPAIGN_ANGEL_SCHEDULE.findIndex(entry => entry.id === defeatedAngelId);
  if (idx < 0) return { scheduled: false, reason: "not_campaign_angel" };

  const schedule = ws.campaignSchedule;
  const completed = getCompletedCampaignAngelIds(ws);
  const precedingClears = CAMPAIGN_ANGEL_ORDER.slice(0, idx).every(id => completed.has(id));
  if (!completed.has(defeatedAngelId) || (schedule?.nextAngelId && schedule.nextAngelId !== defeatedAngelId) || !precedingClears) {
    return { scheduled: false, reason: "out_of_order", expectedId: schedule?.nextAngelId || getExpectedCampaignAngelId(ws) };
  }

  const now = campaignNowTick(ws, currentTick);
  if (defeatedAngelId === "sachiel") {
    discoverLocation("terminal_dogma");
    broadcastRadioTransmission(
      "ritsuko",
      "Ritsuko Akagi",
      "Sachiel neutralized. Search Central Dogma's west bulkhead for the §dSecret Terminal Dogma entrance§f. Bring an Empty Glass Vial to Lilith to unlock EVA-01; Dummy System drones are available for Sync training.",
      "§b"
    );
  }

  if (defeatedAngelId === SPEC.campaign?.volcano_mission_id) {
    schedule.firearmsUnlocked = true;
    schedule.volcanoMissionActive = false;
    schedule.volcanoEvaId = null;
    if (!ws.unlockedResearch.includes("positron_optics")) ws.unlockedResearch.push("positron_optics");
    broadcastRadioTransmission(
      "misato",
      "Misato Katsuragi",
      "§a[ARMORY UNLOCKED] §fSandalphon's Mount Hakone operation is complete. NERV Heavy Firearms — Positron Rifle and Pallet Rifle — are now available.",
      "§a"
    );
  }

  schedule.active = false;
  schedule.ready = false;
  schedule.readyAnnounced = false;
  schedule.daysRemaining = 0;
  schedule.volcanoRadarAnnounced = false;
  schedule.volcanoMissionActive = false;
  schedule.volcanoEvaId = null;

  const nextIdx = idx + 1;
  if (nextIdx >= CAMPAIGN_ANGEL_SCHEDULE.length) {
    const prepDays = Number(SPEC.campaign?.final_preparation_days || 20);
    schedule.active = true;
    schedule.stageIndex = CAMPAIGN_ANGEL_SCHEDULE.length;
    schedule.nextAngelId = "mp_eva_s2_assault";
    schedule.nextAngelDueTick = now + prepDays * TICKS_PER_CAMPAIGN_DAY;
    schedule.daysRemaining = prepDays;
    schedule.final20DayPrepActive = true;
    schedule.final20DayDueTick = schedule.nextAngelDueTick;
    ws.act = Math.max(ws.act, 3);
    saveWorldState(ws);
    setCampaignMissionCurrent("final_preparations", now);
    const onlineDimension = world.getAllPlayers()[0]?.dimension;
    if (onlineDimension) spawnStoryCharacter(onlineDimension, "kaworu");
    broadcastRadioTransmission(
      "misato",
      "Misato Katsuragi",
      `§4[FINAL PREPARATION] §fThe nine authored Angel encounters are over. SEELE's Mass-Production Eva squadron is mobilizing. The assault is projected in §e${prepDays} Minecraft Days§f — repair, resupply, and ready Units 00, 01, and 02.`,
      "§4"
    );
    return { scheduled: true, final20DayPrep: true, days: prepDays, nextAngelId: "mp_eva_s2_assault" };
  }

  const next = CAMPAIGN_ANGEL_SCHEDULE[nextIdx];
  const chosenDays = getNextCampaignDays(next);
  schedule.active = true;
  schedule.stageIndex = nextIdx;
  schedule.nextAngelId = next.id;
  schedule.nextAngelDueTick = now + chosenDays * TICKS_PER_CAMPAIGN_DAY;
  schedule.daysRemaining = chosenDays;
  schedule.final20DayPrepActive = false;
  schedule.final20DayDueTick = 0;

  if (next.id === SPEC.campaign?.volcano_mission_id) discoverLocation("volcanic_site");
  if (next.id === SPEC.campaign?.naval_mission_id) {
    const onlineDimension = world.getAllPlayers()[0]?.dimension;
    if (onlineDimension) {
      buildGaghielCarrier(onlineDimension);
      spawnStoryCharacter(onlineDimension, "asuka");
    }
  }

  saveWorldState(ws);
  setCampaignMissionCurrent(next.missionId, now);
  broadcastRadioTransmission(
    "makoto",
    "Makoto Hyuga",
    next.volcano
      ? `§6[HAKONE CALDERA OPERATION] §fSandalphon's Pattern Blue is projected in §e${chosenDays} Minecraft Days§f. NERV authorizes one EVA in a D-Type Prog Suit for the descent.`
      : next.id === SPEC.campaign?.naval_mission_id
        ? `§b[RED SEA OPERATION] §fAsuka and the UN carrier group are assigned to ${next.label}. Gaghiel is projected in §e${chosenDays} Minecraft Days§f.`
        : `§e[CAMPAIGN COUNTDOWN] §fThe next authored Pattern Blue, ${next.label}, is projected in §e${chosenDays} Minecraft Days§f. Repair, craft, and train for this chapter.`,
    "§e"
  );
  return { scheduled: true, nextAngelId: next.id, days: chosenDays, volcano: next.volcano };
}

export function getCampaignSpawnLocation(angelId, dimension = null, fallback = null) {
  let ws = getWorldState();
  const mission = STORY_MISSION_BY_ANGEL_ID.get(angelId);
  if (!mission) return fallback || ws.hqOrigin || { x: 0, y: 70, z: 48 };

  if (mission.spawn_anchor === "carrier" && (!ws.gaghielCarrierOrigin || !ws.structuresBuilt?.gaghielCarrier)) {
    buildGaghielCarrier(dimension);
    ws = getWorldState();
  }
  const anchor = mission.spawn_anchor === "volcano"
    ? (ws.volcanoOrigin || ws.hqOrigin)
    : mission.spawn_anchor === "carrier"
      ? (ws.gaghielCarrierOrigin || ws.hqOrigin)
      : mission.spawn_anchor === "terminal_dogma"
        ? (ws.terminalDogmaOrigin || ws.secretTerminalDogmaOrigin || ws.hqOrigin)
        : (ws.hqOrigin || fallback);
  if (!anchor) return fallback || { x: 0, y: 70, z: 48 };

  const offset = Array.isArray(mission.spawn_offset) ? mission.spawn_offset : [0, 0, 0];
  return {
    x: Math.floor(Number(anchor.x || 0) + Number(offset[0] || 0)),
    y: Math.floor(Number(anchor.y || 70) + Number(offset[1] || 0)),
    z: Math.floor(Number(anchor.z || 0) + Number(offset[2] || 0))
  };
}

/**
 * Counts down authored arrivals, announces a ready mission, and waits for the player to deploy.
 * The timer never rolls a random Angel or starts a fight behind the player's back.
 */
export function tickCampaignScheduleSecond(_dimension, currentTick = 0, _callbacks = {}) {
  const ws = getWorldState();
  const schedule = ws.campaignSchedule;
  if (!schedule || !schedule.nextAngelId || ws.campaignCompleted) return { active: false };

  const now = campaignNowTick(ws, currentTick);
  const remainingTicks = Math.max(0, Number(schedule.nextAngelDueTick || 0) - now);
  if (schedule.active && remainingTicks > 0) {
    const daysLeft = Math.ceil(remainingTicks / TICKS_PER_CAMPAIGN_DAY);
    if (daysLeft !== schedule.daysRemaining) {
      schedule.daysRemaining = daysLeft;
      saveWorldState(ws);
    }
    return { active: true, nextAngelId: schedule.nextAngelId, daysRemaining: daysLeft };
  }

  if (remainingTicks > 0) return { active: Boolean(schedule.active), nextAngelId: schedule.nextAngelId, daysRemaining: schedule.daysRemaining };

  schedule.active = false;
  schedule.daysRemaining = 0;
  const dueId = schedule.nextAngelId;
  const mission = STORY_MISSION_BY_ANGEL_ID.get(dueId) || STORY_MISSION_BY_ID.get(dueId);
  if (dueId === SPEC.campaign?.volcano_mission_id) {
    if (!schedule.volcanoRadarAnnounced) {
      schedule.volcanoRadarAnnounced = true;
      discoverLocation("volcanic_site");
      broadcastRadioTransmission(
        "maya",
        "Maya Ibuki",
        "§6[VOLCANO RADAR ALERT] §fPattern Blue confirmed inside the Mount Hakone caldera. Sandalphon is maturing in the magma. Deploy one EVA in the D-Type Prog Suit to authorize the descent.",
        "§6"
      );
    }
    schedule.ready = Boolean(schedule.volcanoMissionActive && schedule.volcanoEvaId);
    saveWorldState(ws);
    setCampaignMissionCurrent(mission?.id || dueId, now);
    if (!schedule.ready) return { active: false, ready: false, awaitingVolcanoDeployment: true, missionId: mission?.id || null };
  } else {
    schedule.ready = true;
  }

  if (dueId === "mp_eva_s2_assault") {
    schedule.final20DayPrepActive = false;
    completeCampaignMission("final_preparations", now);
    setCampaignMissionCurrent("mp_eva_s2_assault", now);
  } else if (mission?.id) {
    setCampaignMissionCurrent(mission.id, now);
  }
  announceCampaignMissionReady(mission, ws, now);
  saveWorldState(ws);
  return { active: false, ready: true, nextAngelId: dueId, missionId: mission?.id || null };
}

/**
 * Launches only the next authored campaign encounter, and only after its authored arrival window.
 */
export function launchNextStoryMission(player, currentTick = 0, callbacks = {}) {
  if (!player?.dimension) return { ok: false, reason: "no_dimension" };
  const ws = getWorldState();
  const schedule = ws.campaignSchedule;
  if (ws.activeAngelId || ws.activeEncounterSync?.id) {
    return { ok: false, reason: "encounter_active", angelId: ws.activeAngelId || ws.activeEncounterSync?.id };
  }
  if (ws.recovery?.active) return { ok: false, reason: "recovery_active" };
  if (!ws.nervHqPowered || !ws.magiTerminalOnline) {
    player.sendMessage("§c[MAGI OFFLINE] §fRestore NERV HQ power and activate the MAGI Terminal before authorizing a story deployment.");
    return { ok: false, reason: "magi_offline" };
  }
  if (!ws.evaAssembled?.eva_unit_00) {
    player.sendMessage("§c[EVA-00 REQUIRED] §fAssemble EVA Unit-00 in the Creation Chamber before authorizing Angel missions.");
    return { ok: false, reason: "eva00_required" };
  }

  const dueId = schedule?.nextAngelId;
  if (!dueId) return { ok: false, reason: "campaign_not_ready", mission: getCurrentStoryMission() };
  const now = campaignNowTick(ws, currentTick);
  const dueTick = Number(schedule.nextAngelDueTick || 0);
  const expectedId = getExpectedCampaignAngelId(ws);
  if (schedule.active && now < dueTick) {
    const daysRemaining = Math.ceil((dueTick - now) / TICKS_PER_CAMPAIGN_DAY);
    player.sendMessage(`§6[MISSION NOT YET DUE] §fMAGI projects ${dueId} in §e${daysRemaining} Minecraft day(s)§f. Use the interval to repair and prepare.`);
    return { ok: false, reason: "not_due", daysRemaining, dueId };
  }
  if (now < dueTick) {
    const daysRemaining = Math.ceil((dueTick - now) / TICKS_PER_CAMPAIGN_DAY);
    player.sendMessage(`§6[MISSION NOT YET DUE] §fMAGI projects ${dueId} in §e${daysRemaining} Minecraft day(s)§f. Use the interval to repair and prepare.`);
    return { ok: false, reason: "not_due", daysRemaining, dueId };
  }

  if (dueId === "mp_eva_s2_assault") {
    if (expectedId) return { ok: false, reason: "out_of_order", expectedId, dueId };
    const missingEvas = ["eva_unit_00", "eva_unit_01", "eva_unit_02"].filter(evaId => !ws.evaAssembled?.[evaId]);
    if (missingEvas.length > 0) {
      player.sendMessage(`§6[FINAL PREPARATION] §fAssemble all three EVA units before the SEELE assault: ${missingEvas.join(", ")}.`);
      return { ok: false, reason: "final_evas_unassembled", missingEvas };
    }
    if (typeof callbacks.onLaunchFinale !== "function") return { ok: false, reason: "finale_handler_missing" };
    const mission = STORY_MISSION_BY_ID.get("mp_eva_s2_assault");
    if (!mission) return { ok: false, reason: "mission_not_found", dueId };
    schedule.active = false;
    schedule.ready = false;
    schedule.readyAnnounced = false;
    schedule.final20DayPrepActive = false;
    schedule.final20DayDueTick = 0;
    schedule.daysRemaining = 0;
    saveWorldState(ws);
    completeCampaignMission("final_preparations", now);
    setCampaignMissionCurrent(mission.id, now);
    player.sendMessage(`§4[${mission.title}] §f${mission.objective}`);
    announceCampaignMissionReady(mission, ws, now);
    const location = getCampaignSpawnLocation(dueId, player.dimension, player.location);
    let launchResult = null;
    try { launchResult = callbacks.onLaunchFinale(player.dimension, now, location, mission); } catch {}
    if (!launchResult || launchResult.ok === false) {
      schedule.ready = true;
      saveWorldState(ws);
      return { ok: false, reason: "finale_launch_failed", missionId: mission.id };
    }
    return { ok: true, launchedFinale: true, missionId: mission.id, launchResult };
  }

  if (dueId !== expectedId) return { ok: false, reason: "out_of_order", expectedId, dueId };
  const mission = STORY_MISSION_BY_ANGEL_ID.get(dueId);
  if (!mission) return { ok: false, reason: "mission_not_found", dueId };
  if (dueId === SPEC.campaign?.volcano_mission_id && (!schedule.volcanoMissionActive || !schedule.volcanoEvaId)) {
    player.sendMessage("§6[VOLCANO DEPLOYMENT REQUIRED] §fChoose one assembled EVA-01 or EVA-02 and equip its D-Type Prog Suit before launching Sandalphon.");
    return { ok: false, reason: "volcano_suit_required", missionId: mission.id };
  }
  if (typeof callbacks.onSpawnAngel !== "function") return { ok: false, reason: "encounter_handler_missing", missionId: mission.id };

  if (dueId === SPEC.campaign?.naval_mission_id) {
    const carrier = buildGaghielCarrier(player.dimension);
    if (carrier?.built === false) return { ok: false, reason: "carrier_build_failed" };
    spawnStoryCharacter(player.dimension, "asuka");
  }
  const location = getCampaignSpawnLocation(dueId, player.dimension, player.location);
  schedule.active = false;
  schedule.ready = false;
  schedule.readyAnnounced = false;
  schedule.daysRemaining = 0;
  saveWorldState(ws);
  setCampaignMissionCurrent(mission.id, now);
  player.sendMessage(`§c[STORY DEPLOYMENT — ${mission.title}] §f${mission.objective}`);
  announceCampaignMissionReady(mission, ws, now);

  let encounter = null;
  try {
    encounter = callbacks.onSpawnAngel(dueId, player.dimension, location, {
      campaignProgression: true,
      campaignMissionId: mission.id,
      currentTick: now
    });
  } catch {}
  if (!encounter) {
    schedule.ready = true;
    saveWorldState(ws);
    player.sendMessage("§c[DEPLOYMENT FAILED] §fNERV could not establish the encounter. The mission remains ready to retry.");
    return { ok: false, reason: "encounter_spawn_failed", missionId: mission.id };
  }
  return { ok: true, missionId: mission.id, angelId: dueId, location, encounter };
}

/**
 * Operational 24-Hour Cycle Clock & Pre-Invasion Readiness Countdown (resolves day/night contradiction!).
 */
export function tickOperationalClockAndSeele(dimension) {
  const ws = getWorldState();
  // Advance 1 operational hour every minute of real play
  ws.operationalHour = (ws.operationalHour + 1) % 24;
  if (ws.operationalHour === 0) {
    ws.operationalCycle += 1;
    // Misato 80+ Bond passive +1% sync per operational cycle
    for (const p of world.getAllPlayers()) {
      const ps = getPilotState(p);
      if ((ps.bonds.misato || 0) >= 80) {
        ps.syncRate = Math.min(ps.traumaTier >= 2 ? 360 : 400, ps.syncRate + 1);
        savePilotState(p, ps);
      }
    }
  }

  // Pre-Invasion Readiness Countdown during Act 1
  if (ws.act === 1 && ws.preInvasionCountdownSec > 0) {
    ws.preInvasionCountdownSec = Math.max(0, ws.preInvasionCountdownSec - 60);
    if (ws.preInvasionCountdownSec === 0) {
      const ready = ws.nervHqPowered && ws.evaAssembled.eva_unit_00;
      if (ready) {
        ws.act = 2;
        broadcastRadioTransmission("makoto", "Makoto Hyuga", "Pre-invasion countdown complete. Long-range radar detects Pattern Blue approaching Tokyo-2!", "§c");
      } else {
        ws.preInvasionCountdownSec = 180; // Readiness grace extension so players aren't softlocked
        broadcastRadioTransmission("misato", "Misato Katsuragi", "Warning: NERV HQ power or Eva Unit 00 still incomplete! Holding defensive alert — finish preparations now!", "§6");
      }
    }
  }

  // SEELE Night Watch Helicopter Patrol (after Angel 3, or Day 1 in NG+)
  const heliActive = ws.ngPlus || ws.angelsDefeated.length >= 3;
  if (heliActive && ws.operationalHour === 22 && ws.operationalCycle % 3 === 0) {
    spawnSeeleHelicopterPatrol(dimension);
  }

  // SEELE Scenario 20 Warning
  if (ws.seeleScenario === 20) {
    broadcastRadioTransmission("misato", "Misato Katsuragi", "They're almost ready. Scenario 20 reached — whatever SEELE is planning is coming soon.", "§c");
  }

  saveWorldState(ws);
}

export function spawnSeeleHelicopterPatrol(dimension) {
  const ws = getWorldState();
  // Ritsuko 50+ Bond pre-warns players!
  for (const p of world.getAllPlayers()) {
    const ps = getPilotState(p);
    if ((ps.bonds.ritsuko || 0) >= 50) {
      p.sendMessage("§b[RITSUKO PRE-WARNING] §fUnmarked black rotor craft entering Tokyo-2 airspace! Intercept it before it taps the MAGI!");
    }
  }
  try {
    if (dimension && dimension.spawnEntity) {
      dimension.spawnEntity("ngtimpact:seele_helicopter", { x: 35, y: 110, z: -35 });
    }
  } catch {
    // Safe fallback
  }
  triggerCutscene("CS-12", { title: "SEELE RECON PATROL", subtitle: "Unmarked black helicopter scanning Tokyo-2 MAGI relays" });
  return { spawned: true, cycle: ws.operationalCycle };
}

export function onSeeleHelicopterEscaped() {
  const ws = getWorldState();
  if (ws.unlockedResearch.length > 0) {
    const victim = ws.unlockedResearch[ws.unlockedResearch.length - 1];
    ws.lockedResearchTimers[victim] = 48; // 48 operational hours
    saveWorldState(ws);
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", `SEELE accessed our network externally! Research node '${victim}' compromised for 48 hours.`, "§c");
    return victim;
  }
  return null;
}

/**
 * Lilith Sample Collection via Empty Sample Vial (never a mineable ore!)
 * Supports configurable custom route hook + multiplayer softlock fallback.
 */
export function collectLilithSample(player, currentTick = 0, options = {}) {
  const ws = getWorldState();
  const route = SPEC.lilithRoute;
  const defaultOk = ws.angelsDefeated.length >= route.default_route.required_angels_defeated
    && ws.unlockedResearch.includes(route.default_route.required_research);
  const customOk = ws.lilithCustomRouteUnlocked;
  // Survival Secret Terminal Dogma Route: unlocked once Angel 1 (Sachiel) is defeated and player uses a Glass Vial on Lilith!
  const secretVialOk = Boolean(options?.viaGlassVial) && ws.angelsDefeated.length >= 1;

  if (!defaultOk && !customOk && !secretVialOk) {
    player.sendMessage("§c[TERMINAL DOGMA SEALED] §fDefeat Angel 1 (Sachiel) and bring a crafted Glass Vial (Empty Sample Vial) through the Secret Terminal Dogma Entrance — or unlock Level 4 Clearance at MAGI!");
    return { ok: false, reason: "locked" };
  }

  if (ws.lilithPilotId && ws.lilithPilotId !== player.id && !isLilithSoftlockFallbackAvailable(currentTick)) {
    player.sendMessage(`§c[LILITH BOND ACTIVE] §f${ws.lilithPilotName} is already bonded to Eva Unit 01.`);
    return { ok: false, reason: "already_bonded" };
  }

  assignLilithPilot(player, currentTick);
  triggerCutscene("CS-08", {
    title: "LILITH SAMPLE EXTRACTED",
    subtitle: "Yui: \"You've found me.\""
  });
  for (const p of world.getAllPlayers()) {
    p.sendMessage(`§d[CHOSEN PILOT] §f${player.name} has been bonded as the Pilot of Eva Unit 01.`);
  }
  return { ok: true, pilot: player.name };
}

/**
 * Spear of Longinus Sync Sacrifice (Fixed Contradiction: available after Angel 8!)
 * Drops Lilith pilot's Sync Rate to 0%, consumes Lilith Sample Residue, and unlocks Spear crafting.
 */
export function performSpearSyncSacrifice(player) {
  const ws = getWorldState();
  const ps = getPilotState(player);

  if (!ps.isLilithPilot) {
    player.sendMessage("§c[REJECTED] §fOnly the Lilith Pilot (Eva Unit 01) can perform the Sync Sacrifice.");
    return { ok: false, reason: "not_lilith_pilot" };
  }
  if (ws.angelsDefeated.length < 8 || !ws.unlockedResearch.includes("divine_artifact_analysis")) {
    player.sendMessage("§c[REQUIREMENT] §fDefeat Angel 8 (Sahaquiel) and complete 'Divine Artifact Analysis' at MAGI first.");
    return { ok: false, reason: "prereq_missing" };
  }

  ps.syncRate = 0;
  ps.syncSacrificed = true;
  ps.lilithResidueHeld = false;
  savePilotState(player, ps);

  ws.spearSacrificeComplete = true;
  completeQuest("q24_spear_preparation");
  saveWorldState(ws);

  playSoundSafe(player, "ngtimpact.sfx.sync_sacrifice_tear", { volume: 1.0 });
  triggerCutscene("CS-21", {
    title: "SYNC SACRIFICE COMPLETE",
    subtitle: "Yui: \"You gave something up to carry that lance. I'll hold the weight for you.\""
  });
  return { ok: true, newSyncRate: 0, spearUnlocked: true };
}

export function unlockResearchNode(player, nodeId) {
  const ws = getWorldState();
  const node = SPEC.quests.research_tree.find(n => n.id === nodeId);
  if (!node) return { ok: false, reason: "unknown_node" };
  if (ws.unlockedResearch.includes(nodeId)) return { ok: true, alreadyUnlocked: true };
  if (ws.lockedResearchTimers[nodeId] > 0) return { ok: false, reason: "seele_compromised" };

  for (const pre of node.prereq) {
    if (!ws.unlockedResearch.includes(pre)) {
      return { ok: false, reason: `missing_prereq:${pre}` };
    }
  }

  ws.unlockedResearch.push(nodeId);
  if (nodeId === "seele_scenario_analyst") ws.seeleCountdownVisible = true;
  saveWorldState(ws);
  playSoundSafe(player, "ngtimpact.sfx.magi_consensus", { volume: 0.9 });
  player.sendMessage(`§b[MAGI CONSENSUS] §fResearch unlocked: §e${node.name} §7(${node.unlocks})`);
  return { ok: true, node };
}

export function completeQuest(questId) {
  const ws = getWorldState();
  if (!ws.completedQuests.includes(questId)) {
    ws.completedQuests.push(questId);
    if (questId === "q22_kaworu_dialogue") completeCampaignMission("kaworu_interlude");
    saveWorldState(ws);
    return true;
  }
  return false;
}

export const SURVIVAL_STORY_MISSIONS = STORY_MISSIONS;

export function getCurrentStoryMission() {
  const ws = getWorldState();
  ensureStoryCampaignState(ws);
  reconcileLegacyCampaignSchedule(ws);

  const missionId = resolveCurrentCampaignMissionId(ws);
  const mission = STORY_MISSION_BY_ID.get(missionId) || STORY_MISSIONS[0];
  if (!mission) return null;
  setCampaignMissionCurrent(mission.id, ws.campaignClockTicks || 0);

  // Reconcile fact-based milestones into the saved story ledger (safe for migrated worlds too).
  let changed = false;
  const ledger = ensureStoryCampaignState(ws);
  for (const candidate of STORY_MISSIONS) {
    if (!isCampaignMissionComplete(candidate, ws)) continue;
    if (!ledger.completedMissionIds.includes(candidate.id)) {
      ledger.completedMissionIds.push(candidate.id);
      changed = true;
    }
  }
  if (changed) saveWorldState(ws);

  const angelsCompleted = getCompletedCampaignAngelIds(ws).size;
  const daysRemaining = ws.campaignSchedule?.active
    ? Math.max(0, Number(ws.campaignSchedule.daysRemaining || 0))
    : 0;
  return {
    ...mission,
    progress: {
      angelsCompleted,
      angelCount: CAMPAIGN_ANGEL_COUNT,
      daysRemaining,
      missionReady: Boolean(ws.campaignSchedule?.ready),
      encounterActive: Boolean(ws.activeAngelId || ws.activeEncounterSync?.id),
      hqPowered: Boolean(ws.nervHqPowered),
      magiOnline: Boolean(ws.magiTerminalOnline)
    }
  };
}

export function openStoryCampaignDialog(player, onTriggerNextAngel = null, onOpenWorldMap = null, onDeployVolcano = null) {
  const ws = getWorldState();
  const m = getCurrentStoryMission();
  if (!m) return null;
  const timeline = getCampaignMissionTimeline();
  const completedCount = timeline.filter(entry => entry.status === "completed").length;
  const hq = ws.hqOrigin ? `(${ws.hqOrigin.x}, ${ws.hqOrigin.y}, ${ws.hqOrigin.z})` : "Not established";
  const bay = ws.evaBayOrigin ? `(${ws.evaBayOrigin.x}, ${ws.evaBayOrigin.y}, ${ws.evaBayOrigin.z})` : "Awaiting the NERV build";
  const campaignDays = m.progress.daysRemaining > 0
    ? `\n§6MAGI countdown: §e${m.progress.daysRemaining} Minecraft day(s)`
    : m.progress.missionReady ? "\n§aMAGI: mission window open — deployment is authorized."
    : "";
  const objectiveLine = m.kind === "angel" && m.progress.encounterActive
    ? "§cPATTERN BLUE ENGAGED — support your active EVA encounter."
    : m.objective;
  const isMissionLaunchable = ["angel", "final_prep", "finale"].includes(m.kind);

  const form = new ActionFormData()
    .title(`§c╔ CHAPTER ${m.chapter || 0} — ${m.title} ╗`)
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§bTRANSMISSION FROM: §f${String(m.speaker || "NERV").toUpperCase()}\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
      `§f${m.briefing}\n\n` +
      `§e▶ ACTIVE OBJECTIVE:\n§a${objectiveLine}\n` +
      `${campaignDays}\n\n` +
      `§8────────────────────────────────────\n` +
      `§7Story milestones: §a${completedCount}/${STORY_MISSIONS.length} §8| §7Angel encounters: §e${m.progress.angelsCompleted}/${m.progress.angelCount} §8| §7Final enemy: §dSEELE MP-EVA (not an Angel)\n` +
      `§7NERV HQ: §f${hq} §8| §7EVA Bay: §f${bay}\n` +
      `§7HQ Power: ${m.progress.hqPowered ? "§aONLINE" : "§cOFFLINE"} §8| §7MAGI: ${m.progress.magiOnline ? "§aONLINE" : "§cOFFLINE"}`
    )
    .button(isMissionLaunchable ? "▶ Launch Current Story Mission" : "▶ Continue Current Objective", m.icon || "textures/items/nerv_field_guide")
    .button("Open Chapter Timeline", "textures/items/nerv_field_guide")
    .button("World Map & Fast Travel", "textures/items/seele_document");

  if (m.angel_id === SPEC.campaign?.volcano_mission_id) {
    form.button("Equip D-Type Prog Suit — Assign One EVA", "textures/items/eva_coolant_module");
  }

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      if (isMissionLaunchable && typeof onTriggerNextAngel === "function") {
        onTriggerNextAngel(player);
      } else {
        player.sendMessage(`§e[CURRENT OBJECTIVE] §f${m.objective}`);
      }
    } else if (res.selection === 1) {
      const lines = getCampaignMissionTimeline().map(entry => {
        const tag = entry.status === "completed" ? "§a[DONE]"
          : entry.status === "current" ? "§e[NOW]"
          : entry.status === "optional" ? "§d[OPTIONAL]"
          : "§8[LOCKED]";
        return `${tag} §f${entry.title}`;
      });
      player.sendMessage(`§9=== STORY CAMPAIGN — ${completedCount}/${STORY_MISSIONS.length} MILESTONES ===\n${lines.join("\n")}`);
    } else if (res.selection === 2 && typeof onOpenWorldMap === "function") {
      onOpenWorldMap(player);
    } else if (res.selection === 2) {
      player.sendMessage("§b[WORLD MAP] §fOpen the NERV Operations Manual to select a discovered fast-travel destination.");
    } else if (res.selection === 3 && m.angel_id === SPEC.campaign?.volcano_mission_id) {
      if (typeof onDeployVolcano === "function") onDeployVolcano(player);
      else player.sendMessage("§6[VOLCANO OPERATION] §fUse the NERV Operations Manual to assign one EVA-01 or EVA-02 with a D-Type Prog Suit.");
    }
  }).catch(() => {});
  return m;
}

/**
 * MAGI Supercomputer Terminal Menu (@minecraft/server-ui ActionFormData)
 * Provides Research Tree, 24 Side Quests, Personnel Bond Records, SEELE Countdown,
 * Spear Sacrifice, and In-World Classified Archive Terminal (Bedrock parity!).
 */
export function openMagiTerminalMenu(player, openArchiveFn) {
  const ws = getWorldState();
  if (!ws.nervHqPowered) {
    player?.sendMessage("§c[MAGI OFFLINE] §fRestore NERV HQ power with an Umbilical Power Station before activating the MAGI Terminal.");
    return { ok: false, reason: "hq_power_required" };
  }
  if (!ws.magiTerminalOnline) {
    ws.magiTerminalOnline = true;
    saveWorldState(ws);
    player?.sendMessage("§b[MAGI ONLINE] §fMelchior-1, Balthasar-2, and Casper-3 accept the pilot's credentials.");
  }
  const ps = getPilotState(player);
  const seeleLine = ws.seeleCountdownVisible
    ? `§cSEELE Countdown: Scenario ${ws.seeleScenario} / 23`
    : "§8SEELE Countdown: [CLASSIFIED — Complete Scenario Analyst]";
  const finaleComplete = Number(ws.mpEvaFinalePhase || 0) >= 2
    || ensureStoryCampaignState(ws).completedMissionIds.includes("mp_eva_s2_assault");
  const finaleStatus = finaleComplete ? "COMPLETE" : Number(ws.mpEvaFinalePhase || 0) > 0 ? "IN PROGRESS" : "PENDING";

  const form = new ActionFormData()
    .title("§6╔ MAGI SUPERCOMPUTER ╗")
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§bMELCHIOR-1 §8| §bBALTHASAR-2 §8| §bCASPER-3\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§fAct: §e${ws.act} §8| §fTokyo-2: §a${ws.cityIntegrity}% §8| §fStory Angels: §c${getCompletedCampaignAngelIds(ws).size}/${CAMPAIGN_ANGEL_COUNT} §8| §fSEELE Finale: §d${finaleStatus}\n` +
      `${seeleLine}\n` +
      `§fResearch: §b${ws.unlockedResearch.length}/${SPEC.quests.research_tree.length} §8| §fQuests: §e${ws.completedQuests.length}/24`
    )
    .button("Research Tree", "textures/items/sync_crystal")
    .button("NERV Missions (24)", "textures/items/nerv_field_guide")
    .button("Personnel Bonds", "textures/items/crystallized_lcl")
    .button("Spear Sync Sacrifice", "textures/items/spear_of_longinus")
    .button(ws.classifiedArchiveUnlocked ? "Classified Archive [OPEN]" : "Classified Archive [LOCKED]", "textures/items/seele_document");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      const nextLocked = SPEC.quests.research_tree.find(n => !ws.unlockedResearch.includes(n.id));
      if (nextLocked) unlockResearchNode(player, nextLocked.id);
      else player.sendMessage("§a[MAGI] §fAll research nodes unlocked!");
    } else if (res.selection === 1) {
      const summary = SPEC.quests.side_quests.slice(0, 8)
        .map(q => `${ws.completedQuests.includes(q.id) ? "§a[DONE]" : "§e[OPEN]"} §f${q.title}: §7${q.objective}`)
        .join("\n");
      player.sendMessage(`§9=== NERV MISSION LOG (${ws.completedQuests.length}/24) ===\n${summary}`);
    } else if (res.selection === 2) {
      const b = ps.bonds;
      player.sendMessage(
        `§9=== PERSONNEL RECORDS ===\n` +
        `§fMisato: §b${b.misato}/100 §8| §fRitsuko: §b${b.ritsuko}/100 §8| §fMakoto: §b${b.makoto}/100\n` +
        `§fMaya: §b${b.maya}/100 §8| §fShigeru: §b${b.shigeru}/100 §8| §fKaworu: §d${b.kaworu}/100`
      );
    } else if (res.selection === 3) {
      performSpearSyncSacrifice(player);
    } else if (res.selection === 4 && openArchiveFn) {
      openArchiveFn(player);
    }
  }).catch(() => {});
}

// ===========================================================================
// SHINJI IKARI IDENTITY & FULL EPISODE-BY-EPISODE ANIME STORYLINE ENGINE
// ===========================================================================

export const PILOT_PERSONAS = {
  shinji: {
    id: "shinji",
    name: "Shinji Ikari",
    designation: "Third Child",
    unitId: "eva_unit_01",
    unitName: "EVA Unit-01 (Test Type)",
    plugsuitItem: "ngtimpact:plugsuit_standard",
    plugsuitIcon: "textures/items/plugsuit_standard",
    color: "§d",
    motto: "I mustn't run away. I mustn't run away. I mustn't run away!"
  },
  rei: {
    id: "rei",
    name: "Rei Ayanami",
    designation: "First Child",
    unitId: "eva_unit_00",
    unitName: "EVA Unit-00 (Prototype)",
    plugsuitItem: "ngtimpact:plugsuit_rei",
    plugsuitIcon: "textures/items/plugsuit_rei",
    color: "§b",
    motto: "If I die, I can be replaced... No. I am myself."
  },
  asuka: {
    id: "asuka",
    name: "Asuka Langley Soryu",
    designation: "Second Child",
    unitId: "eva_unit_02",
    unitName: "EVA Unit-02 (Production Model)",
    plugsuitItem: "ngtimpact:plugsuit_asuka",
    plugsuitIcon: "textures/items/plugsuit_asuka",
    color: "§c",
    motto: "Anta baka?! Watch how a real Evangelion pilot fights!"
  }
};

export const ANIME_EPISODES = [
  {
    ep: 0,
    jp: "序章・セカンドインパクト",
    title: "PROLOGUE: SECOND IMPACT (ANTARCTICA, 2000)",
    angelId: null,
    bgm: "bgm_01_wasteland",
    objective: "Touch Adam's Egg in Antarctica (or open Gendo's Letter to jump straight into Episode 01 as Shinji Ikari!).",
    beats: [
      { delay: 0,  speaker: "§9NERV ARCHIVE", text: "September 13, 2000 — Antarctica. Humanity uncovered the First Angel, Adam." },
      { delay: 40, speaker: "§dShinji Ikari", text: "\"A dream of red ice... Fifteen years later, Father finally sent me a single letter: 'COME.'\"" }
    ]
  },
  {
    ep: 1,
    jp: "第壱話　使徒、襲来",
    title: "EPISODE 01: ANGEL ATTACK",
    angelId: "sachiel",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    objective: "Wear Shinji's Plugsuit 01, board EVA Unit-01 in Central Dogma Cage 01, launch to Tokyo-2, and defeat Sachiel!",
    beats: [
      { delay: 0,   speaker: "§9Misato Katsuragi", text: "\"Sorry to keep you waiting, Shinji! Hang on — the Third Angel just breached Tokyo-2's defense line!\"" },
      { delay: 45,  speaker: "§6Commander Gendo Ikari", text: "\"It's been three years, Shinji. Pilot Evangelion Unit-01 — or leave.\"" },
      { delay: 90,  speaker: "§bRei Ayanami", text: "\"...I will pilot it, Commander.\" (Wounded Rei is wheeled forward beside the cage...)" },
      { delay: 135, speaker: "§dShinji Ikari", text: "\"I mustn't run away... I mustn't run away! I'll do it — I'll pilot Unit-01!\"" },
      { delay: 175, speaker: "§9Misato Katsuragi", text: "\"Entry Plug inserted! LCL flooding — A10 nerve connection stable! EVANGELION UNIT-01 — LAUNCH!\"" }
    ]
  },
  {
    ep: 3,
    jp: "第参話　鳴らない、電話",
    title: "EPISODE 03: A TRANSFER (SHAMSHEL)",
    angelId: "shamshel",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    objective: "Close the distance with the Progressive Knife and sever Shamshel's twin plasma whips before your battery runs dry!",
    beats: [
      { delay: 0,  speaker: "§9Misato Katsuragi", text: "\"Shinji, Shamshel is descending over the ridge! Draw your Progressive Knife — don't freeze up!\"" },
      { delay: 50, speaker: "§dShinji Ikari", text: "\"My classmates are down there... I have to stop this thing myself!\"" }
    ]
  },
  {
    ep: 6,
    jp: "第陸話　決戦、第2新東京市",
    title: "EPISODE 06: OPERATION YASHIMA (RAMIEL)",
    angelId: "ramiel",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    grantWeapon: "positron_rifle",
    objective: "All of Japan's power grid is routed to your Positron Rifle! Fire through Ramiel's crystalline core while Rei shields you in EVA-00!",
    beats: [
      { delay: 0,  speaker: "§9Misato Katsuragi", text: "\"Operation Yashima begins now! Every watt of power across Japan is flowing into your Positron Rifle, Shinji!\"" },
      { delay: 50, speaker: "§bRei Ayanami", text: "\"Don't worry, Ikari-kun. EVA-00 will hold the shield. Take the shot.\"" },
      { delay: 95, speaker: "§dShinji Ikari", text: "\"Target locked... Firing Positron Beam!\"" }
    ]
  },
  {
    ep: 8,
    jp: "第捌話　アスカ、来日",
    title: "EPISODE 08: ASUKA STRIKES! (GAGHIEL)",
    angelId: "gaghiel",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_02",
    objective: "Second Child Asuka Langley Soryu arrives with EVA-02! Hunt down the Red Sea Leviathan Gaghiel!",
    beats: [
      { delay: 0,  speaker: "§cAsuka Langley Soryu", text: "\"Anta baka?! You're the Third Child? Move over — EVA-02 is the first real combat Evangelion!\"" },
      { delay: 50, speaker: "§dShinji Ikari", text: "\"Wait, Asuka — its jaws are right underneath us!\"" }
    ]
  },
  {
    ep: 9,
    jp: "第玖話　瞬間、心、重ねて",
    title: "EPISODE 09: BOTH OF YOU, DANCE! (ISRAFEL)",
    angelId: "israfel",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    objective: "Israfel splits into twin Angels! Synchronize your rhythm with Asuka and shatter BOTH cores within 60 seconds!",
    beats: [
      { delay: 0,  speaker: "§9Misato Katsuragi", text: "\"62 seconds of choreography — hit both halves of Israfel together or it regenerates!\"" },
      { delay: 45, speaker: "§cAsuka Langley Soryu", text: "\"Don't mess up my timing, Shinji! On three — JUMP!\"" }
    ]
  },
  {
    ep: 10,
    jp: "第拾話　マグマダイバー",
    title: "EPISODE 10: MAGMADIVER (MT. HAKONE VOLCANO)",
    angelId: "sandalphon",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_02",
    objective: "Descend into Mt. Hakone's lava caldera and neutralize Sandalphon before it reaches full thermal maturity!",
    beats: [
      { delay: 0,  speaker: "§bRitsuko Akagi", text: "\"Thermal pressure rising inside Mt. Hakone! Deploy into the caldera — strike while its armor is cooling!\"" },
      { delay: 45, speaker: "§cAsuka Langley Soryu", text: "\"Heat expands, cold contracts! Shinji, toss me that Progressive Knife!\"" }
    ]
  },
  {
    ep: 11,
    jp: "第拾壱話　静止した闇の中で",
    title: "EPISODE 11: THE DAY TOKYO-2 STOOD STILL (MATARAEL)",
    angelId: "matarael",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    grantWeapon: "pallet_rifle",
    objective: "NERV HQ is in total blackout! Grab the Pallet Rifle and shoot straight up into Matarael's central acid eye!",
    beats: [
      { delay: 0,  speaker: "§bRitsuko Akagi", text: "\"All external power cut! Manual launch only — Matarael is melting through the Central Dogma shaft!\"" },
      { delay: 45, speaker: "§dShinji Ikari", text: "\"Rei, Asuka — cover me! I've got the Pallet Rifle lined up!\"" }
    ]
  },
  {
    ep: 12,
    jp: "第拾弐話　奇跡の価値は",
    title: "EPISODE 12: SHE SAID, 'DON'T MAKE OTHERS SUFFER' (SAHAQUIEL)",
    angelId: "sahaquiel",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    objective: "Sahaquiel is falling from orbit like a living bomb! Sprint across Tokyo-2, raise your A.T. Field, and catch it before impact!",
    beats: [
      { delay: 0,  speaker: "§9Misato Katsuragi", text: "\"All three EVAs — sprint at maximum speed! Catch Sahaquiel with your bare hands and rip open its core!\"" },
      { delay: 45, speaker: "§dShinji Ikari", text: "\"Running as fast as I can... A.T. FIELD FULL POWER — CATCH IT!\"" }
    ]
  },
  {
    ep: 18,
    jp: "第拾八話　命の選択を",
    title: "EPISODE 18: AMBIVALENCE (INFECTED UNIT-03 / BARDIEL)",
    angelId: "bardiel_rogue",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    objective: "An Angel hijacked EVA Unit-03 — and a pilot is still trapped inside! Confront Bardiel as Gendo prepares the Dummy System.",
    beats: [
      { delay: 0,   speaker: "§dShinji Ikari", text: "\"I can't fight it — there's a person inside that Entry Plug! Father, please!\"" },
      { delay: 50,  speaker: "§6Commander Gendo Ikari", text: "\"Cut Unit-01's pilot circuit. Switch to the Dummy System.\"" },
      { delay: 95,  speaker: "§dShinji Ikari", text: "\"NO! STOP IT! FATHER — STOP IT!!\"" }
    ]
  },
  {
    ep: 24,
    jp: "第弐拾四話　最後のシ者",
    title: "EPISODE 24: THE BEGINNING AND THE END (KAWORU)",
    angelId: null,
    bgm: "bgm_02_geofront",
    objective: "Descend into Secret Terminal Dogma to meet Kaworu Nagisa before Lilith — then prepare for SEELE's final assault!",
    beats: [
      { delay: 0,  speaker: "§5Kaworu Nagisa", text: "\"You're finally here, Shinji. Come — let us see what waits at the bottom of Terminal Dogma.\"" },
      { delay: 55, speaker: "§5Kaworu Nagisa", text: "\"No... that isn't Adam. That is Lilith! Thank you, Shinji — I was born to meet you.\"" },
      { delay: 105, speaker: "§dShinji Ikari", text: "\"Kaworu... why did it have to be you...?\"" }
    ]
  },
  {
    ep: 26,
    jp: "終劇　AIR / まごころを、君に",
    title: "END OF EVANGELION: AIR / SINCERELY YOURS",
    angelId: "mp_eva_s2_assault",
    bgm: "bgm_04_angel_battle",
    autoDeployEva: "eva_unit_01",
    grantWeapon: "spear_of_longinus",
    objective: "SEELE's Mass-Production S2 EVAs have descended! Defend Tokyo-2, ascend into Third Impact, and face Human Instrumentality!",
    beats: [
      { delay: 0,  speaker: "§4SEELE COUNCIL", text: "\"Deploy the Mass-Production S2-Engine series. Begin the Rite of Human Instrumentality.\"" },
      { delay: 50, speaker: "§9Misato Katsuragi", text: "\"Shinji — you are the only one left who can still pilot Unit-01. Live, Shinji... please!\"" },
      { delay: 95, speaker: "§dShinji Ikari", text: "\"Mother... Unit-01... lend me your strength one last time!\"" }
    ]
  }
];

export function getPilotPersona(player) {
  const ps = getPilotState(player);
  return PILOT_PERSONAS[ps.pilotCharacter] || PILOT_PERSONAS.shinji;
}

export const PERSONA_BY_UNIT = {
  eva_unit_01: "shinji",
  eva_unit_00: "rei",
  eva_unit_02: "asuka"
};

/**
 * Synchronizes the 1-to-3 Player + AI NPC Co-Pilot Squad Matrix!
 * - 1 human player  -> Player 1 = Shinji (EVA-01); Rei (EVA-00) & Asuka (EVA-02) = Autonomous AI NPC Co-Pilots
 * - 2 human players -> Player 1 = Shinji (EVA-01), Player 2 = Rei (EVA-00); Asuka (EVA-02) = Autonomous AI NPC Co-Pilot
 * - 3 human players -> Player 1 = Shinji (EVA-01), Player 2 = Rei (EVA-00), Player 3 = Asuka (EVA-02) (All Human!)
 */
export function syncSquadNpcFill() {
  const ws = getWorldState();
  if (!ws.squadRoster) ws.squadRoster = { shinji: null, rei: null, asuka: null };
  if (!ws.npcCoPilots) ws.npcCoPilots = { eva_unit_00: true, eva_unit_01: false, eva_unit_02: true };

  const onlinePlayers = world.getAllPlayers ? world.getAllPlayers() : [];
  const onlineById = new Map(onlinePlayers.map(p => [p.id, p]));
  const order = ["shinji", "rei", "asuka"];

  // Clear stale offline player claims so NPC co-pilots seamlessly step in when someone leaves
  for (const role of order) {
    const pid = ws.squadRoster[role];
    if (pid && !onlineById.has(pid)) {
      ws.squadRoster[role] = null;
    }
  }

  // Ensure every online player holds their persona slot cleanly (Player 1 -> Shinji, Player 2 -> Rei, Player 3 -> Asuka)
  for (const p of onlinePlayers) {
    const ps = getPilotState(p);
    let role = order.find(r => ws.squadRoster[r] === p.id);
    if (!role) {
      if (ps.pilotCharacter && order.includes(ps.pilotCharacter) && !ws.squadRoster[ps.pilotCharacter]) {
        role = ps.pilotCharacter;
      } else {
        role = order.find(r => !ws.squadRoster[r]) || ps.pilotCharacter || "shinji";
      }
      if (!ws.squadRoster[role]) ws.squadRoster[role] = p.id;
    }
    if (ps.pilotCharacter !== role) {
      ps.pilotCharacter = role;
      ps.bondedEvaId = PILOT_PERSONAS[role].unitId;
      savePilotState(p, ps);
    }
  }

  // Any unfilled Child slot automatically gets an active AI NPC Co-Pilot in their EVA!
  const npcUnits = [];
  const roles = {};
  for (const role of order) {
    const unitId = PILOT_PERSONAS[role].unitId;
    const holderId = ws.squadRoster[role];
    const isHuman = Boolean(holderId && onlineById.has(holderId));
    ws.npcCoPilots[unitId] = !isHuman;
    if (!isHuman) npcUnits.push(unitId);
    roles[role] = {
      unitId,
      controller: isHuman ? "human" : "npc",
      playerId: isHuman ? holderId : null,
      playerName: isHuman ? onlineById.get(holderId).name : `${PILOT_PERSONAS[role].name.split(" ")[0]} (AI NPC)`
    };
  }
  saveWorldState(ws);
  return { humanCount: onlinePlayers.length, roles, npcUnits };
}

/**
 * Automatic 1-to-3 Player Co-Op Squad Assignment on Join (with AI NPC fill for remaining slots):
 * - Player 1 -> Shinji Ikari (Third Child — EVA-01 + Shinji Plugsuit 01)
 * - Player 2 -> Rei Ayanami (First Child — EVA-00 + Rei Plugsuit 00) — replaces AI NPC Rei!
 * - Player 3 -> Asuka Langley Soryu (Second Child — EVA-02 + Asuka Plugsuit 02) — replaces AI NPC Asuka!
 */
export function assignSquadPersonaOnJoin(player) {
  const ws = getWorldState();
  if (!ws.squadRoster) ws.squadRoster = { shinji: null, rei: null, asuka: null };
  const order = ["shinji", "rei", "asuka"];
  const onlinePlayers = world.getAllPlayers ? world.getAllPlayers() : [player];
  const onlineIds = new Set(onlinePlayers.map(p => p.id));

  // Release any offline claims first so joining players cleanly fill Shinji -> Rei -> Asuka
  for (const id of order) {
    if (ws.squadRoster[id] && !onlineIds.has(ws.squadRoster[id])) {
      ws.squadRoster[id] = null;
    }
  }

  let assignedId = order.find(id => ws.squadRoster[id] === player.id);
  if (!assignedId) {
    assignedId = order.find(id => !ws.squadRoster[id]);
  }
  if (!assignedId) {
    assignedId = order[Math.max(0, onlinePlayers.length - 1) % order.length];
  } else {
    ws.squadRoster[assignedId] = player.id;
    saveWorldState(ws);
  }

  const ps = getPilotState(player);
  ps.pilotCharacter = assignedId;
  ps.bondedEvaId = PILOT_PERSONAS[assignedId].unitId;
  savePilotState(player, ps);
  syncSquadNpcFill();
  return PILOT_PERSONAS[assignedId];
}

export function setPilotPersona(player, personaId, grantSuit = true) {
  if (!PILOT_PERSONAS[personaId]) return false;
  const ws = getWorldState();
  if (!ws.squadRoster) ws.squadRoster = { shinji: null, rei: null, asuka: null };
  for (const k of ["shinji", "rei", "asuka"]) {
    if (ws.squadRoster[k] === player.id) ws.squadRoster[k] = null;
  }
  ws.squadRoster[personaId] = player.id;
  saveWorldState(ws);

  const ps = getPilotState(player);
  ps.pilotCharacter = personaId;
  ps.bondedEvaId = PILOT_PERSONAS[personaId].unitId;
  savePilotState(player, ps);
  syncSquadNpcFill();

  const persona = PILOT_PERSONAS[personaId];
  if (grantSuit) {
    try {
      const inv = player.getComponent("minecraft:inventory")?.container;
      if (inv) inv.addItem(new ItemStack(persona.plugsuitItem, 1));
    } catch {}
  }
  player.sendMessage(`${persona.color}[PILOT IDENTITY] §fYou are now playing as ${persona.color}§l${persona.name} §7(${persona.designation} — ${persona.unitName})§f!`);
  player.sendMessage(`§7"${persona.motto}"`);
  return true;
}

/**
 * Resolves the single human player currently controlling a specific EVA unit (if any).
 * Returns null if that EVA is currently operated by an AI NPC Co-Pilot.
 */
export function findHumanPilotForUnit(unitId) {
  const onlinePlayers = world.getAllPlayers ? world.getAllPlayers() : [];
  // Priority 1: Human physically piloting that exact EVA
  for (const p of onlinePlayers) {
    if (getPilotState(p).pilotingEvaId === unitId) return p;
  }
  // Priority 2: Human assigned to that EVA's Child persona
  const role = PERSONA_BY_UNIT[unitId];
  if (role) {
    const ws = getWorldState();
    const rosterPid = ws.squadRoster?.[role];
    if (rosterPid) {
      const matched = onlinePlayers.find(p => p.id === rosterPid);
      if (matched) return matched;
    }
    for (const p of onlinePlayers) {
      if (getPilotState(p).pilotCharacter === role) return p;
    }
  }
  return null;
}

/**
 * STRICTLY PRIVATE Individual EVA Tactical Command!
 * When >1 EVA is deployed (human OR AI NPC), each EVA receives its own private command for its own progress.
 * - If controlled by a human: delivered EXCLUSIVELY to that pilot (NEVER shown to any other player!).
 * - If controlled by an AI NPC: stored internally for the AI NPC EVA to execute silently without leaking to human players!
 */
export function dispatchUnitCommand(unitId, commandSpec, currentTick = 0) {
  const ws = getWorldState();
  if (!ws.unitCommands) ws.unitCommands = { eva_unit_00: null, eva_unit_01: null, eva_unit_02: null };
  const role = PERSONA_BY_UNIT[unitId] || "shinji";
  const persona = PILOT_PERSONAS[role];
  const cmd = {
    id: commandSpec.id || `cmd_${unitId}_${currentTick}`,
    unitId,
    role,
    title: commandSpec.title || "TACTICAL OBJECTIVE",
    orderText: commandSpec.orderText || "Hold combat vector and engage target.",
    tactic: commandSpec.tactic || "assault", // sniper_overwatch | core_assault | flank_intercept | shield_support
    progress: Number.isFinite(commandSpec.progress) ? commandSpec.progress : 0,
    target: commandSpec.target || 100,
    completed: false,
    issuedTick: currentTick
  };
  ws.unitCommands[unitId] = cmd;
  saveWorldState(ws);

  const recipient = findHumanPilotForUnit(unitId);
  if (recipient && !ws.npcCoPilots?.[unitId]) {
    const unitTag = unitId.replace("eva_unit_", "UNIT-");
    recipient.sendMessage(
      `§b§l[PRIVATE ORDER — ${unitTag}] §f${cmd.title}: §e${cmd.orderText} §7(Progress: ${cmd.progress}/${cmd.target}%)`
    );
    playSoundSafe(recipient, "ngtimpact.sfx.radio_crackle", { volume: 0.45 });
    try {
      recipient.onScreenDisplay?.setActionBar(`§b[PRIVATE ${unitTag}] §f${cmd.title} §8(${cmd.progress}%)`);
    } catch {}
    return { unitId, controller: "human", recipientId: recipient.id, recipientName: recipient.name, command: cmd };
  }
  // AI NPC Co-Pilot silently accepts & executes its private command — NOT shown to other players!
  return { unitId, controller: "npc", recipientId: null, recipientName: `${persona.name.split(" ")[0]} (AI NPC)`, command: cmd };
}

/**
 * Advances a single EVA's private individual command progress (notifying ONLY that EVA's own human pilot if human!).
 */
export function advanceUnitCommandProgress(unitId, deltaProgress = 25, currentTick = 0) {
  const ws = getWorldState();
  const cmd = ws.unitCommands?.[unitId];
  if (!cmd || cmd.completed) return null;
  cmd.progress = Math.min(cmd.target || 100, (cmd.progress || 0) + Math.max(1, deltaProgress));
  const justCompleted = cmd.progress >= (cmd.target || 100);
  if (justCompleted) {
    cmd.completed = true;
    cmd.completedTick = currentTick;
  }
  saveWorldState(ws);

  const recipient = findHumanPilotForUnit(unitId);
  if (recipient && !ws.npcCoPilots?.[unitId]) {
    const unitTag = unitId.replace("eva_unit_", "UNIT-");
    if (justCompleted) {
      recipient.sendMessage(`§a§l[PRIVATE ORDER COMPLETE — ${unitTag}] §f${cmd.title} §a(100%) — Outstanding work, ${PILOT_PERSONAS[cmd.role]?.name.split(" ")[0] || recipient.name}!`);
      playSoundSafe(recipient, "ngtimpact.sfx.magi_consensus", { volume: 0.55 });
    } else {
      try {
        recipient.onScreenDisplay?.setActionBar(`§b[PRIVATE ${unitTag}] §f${cmd.title} §a(${cmd.progress}%)`);
      } catch {}
    }
  }
  return { unitId, progress: cmd.progress, completed: cmd.completed };
}

/**
 * COMMON SQUAD-WIDE COMMAND — delivered simultaneously to ALL deployed human players AND synced to ALL AI NPC EVAs!
 */
export function broadcastCommonCommand(commandSpec, currentTick = 0) {
  const ws = getWorldState();
  const cmd = {
    id: commandSpec.id || `common_${currentTick}`,
    title: commandSpec.title || "ALL UNITS — SYNCHRONIZED MANEUVER",
    orderText: commandSpec.orderText || "All EVAs converge on target and synchronize A.T. Fields!",
    maneuver: commandSpec.maneuver || "converge_core", // sync_at_field | converge_core | yashima_formation | regroup_dogma
    issuedTick: currentTick
  };
  ws.commonCommand = cmd;
  saveWorldState(ws);

  const onlinePlayers = world.getAllPlayers ? world.getAllPlayers() : [];
  const deliveredToPlayerIds = [];
  for (const p of onlinePlayers) {
    deliveredToPlayerIds.push(p.id);
    p.sendMessage(`§6§l[COMMON SQUAD ORDER — ALL UNITS] §e${cmd.title}: §f${cmd.orderText}`);
    playSoundSafe(p, "ngtimpact.sfx.alert_klaxon", { volume: 0.55 });
    try {
      p.onScreenDisplay?.setTitle(`§6§lALL UNITS: ${cmd.title}`, {
        subtitle: `§f${cmd.orderText}`,
        fadeInDuration: 6,
        stayDuration: 55,
        fadeOutDuration: 14
      });
    } catch {}
  }

  const syncedNpcUnits = ["eva_unit_00", "eva_unit_01", "eva_unit_02"].filter(u => Boolean(ws.npcCoPilots?.[u]));
  return { deliveredToPlayerIds, syncedNpcUnits, command: cmd };
}

/**
 * Automatically dispatches distinct PRIVATE Individual Orders to each deployed EVA whenever >1 EVA is active!
 */
export function assignMultiEvaEpisodeCommands(ep, currentTick = 0) {
  const squad = syncSquadNpcFill();
  const epLabel = ep?.title || "ANGEL INTERCEPT";
  const results = {};
  results.eva_unit_01 = dispatchUnitCommand("eva_unit_01", {
    id: `ep${ep?.ep ?? 1}_u01`,
    title: "UNIT-01 VANGUARD CORE STRIKE",
    orderText: `Engage ${ep?.angelId ? ep.angelId.toUpperCase() : "hostile"} head-on with Progressive Knife & breach the S2 Core! (${epLabel})`,
    tactic: "core_assault",
    progress: 0,
    target: 100
  }, currentTick);
  results.eva_unit_00 = dispatchUnitCommand("eva_unit_00", {
    id: `ep${ep?.ep ?? 1}_u00`,
    title: "UNIT-00 SNIPER OVERWATCH & SHIELD",
    orderText: `Hold 20m range with Positron Rifle, suppress target A.T. Field & shield Unit-01's blind spot!`,
    tactic: "sniper_overwatch",
    progress: 0,
    target: 100
  }, currentTick);
  results.eva_unit_02 = dispatchUnitCommand("eva_unit_02", {
    id: `ep${ep?.ep ?? 1}_u02`,
    title: "UNIT-02 HIGH-SPEED FLANK INTERCEPT",
    orderText: `Circle the target's right flank at full speed and sever its limbs to expose the Core!`,
    tactic: "flank_intercept",
    progress: 0,
    target: 100
  }, currentTick);
  return { squad, results };
}

/**
 * Ensures ALL requested EVA units stand ready on the Central Dogma / Tokyo-2 Launch Bays!
 * Labels clearly whether each EVA is assigned to a Human Pilot or AI NPC Co-Pilot!
 */
export function ensureSquadEvasReady(dimension, ws, evaIds = ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
  if (!dimension) return [];
  const squad = syncSquadNpcFill();
  const latestWs = getWorldState();
  const bay = latestWs.hqOrigin || latestWs.centralDogmaOrigin || { x: 0, y: 70, z: 0 };
  const offsets = {
    eva_unit_00: { dx: -10, dz: 18, role: "rei",    base: "§bEVA UNIT-00 (REI" },
    eva_unit_01: { dx: 0,   dz: 18, role: "shinji", base: "§dEVA UNIT-01 (SHINJI" },
    eva_unit_02: { dx: 10,  dz: 18, role: "asuka",  base: "§cEVA UNIT-02 (ASUKA" }
  };
  const ready = [];
  for (const eid of evaIds) {
    if (!latestWs.evaAssembled?.[eid]) continue;
    const off = offsets[eid] || { dx: 6, dz: 18, role: "shinji", base: eid };
    const isNpc = Boolean(squad.roles[off.role]?.controller === "npc");
    const tag = `${off.base}${isNpc ? " — AI)" : ")"}`;
    try {
      const evaType = `ngtimpact:${eid}`;
      const existing = dimension.getEntities({ type: evaType });
      if (existing && existing.length > 0) {
        existing[0].nameTag = tag;
        ready.push(eid);
        continue;
      }
      const spawned = dimension.spawnEntity(evaType, { x: bay.x + off.dx, y: bay.y + 1, z: bay.z + off.dz });
      if (spawned) {
        spawned.nameTag = tag;
        ready.push(eid);
      }
    } catch {}
  }
  saveWorldState(latestWs);
  return ready;
}

/**
 * Rallies ALL connected co-op squad members together to Central Dogma and deploys all 3 EVAs side-by-side!
 */
export function rallyCoopSquadToCentralDogma(initiator, includeAllThreeEvas = true, requestedEvaIds = null) {
  let ws = getWorldState();
  if (!ws.structuresBuilt.tokyo2 && initiator && initiator.dimension) {
    buildNervHqAndTokyo2(initiator.dimension, initiator.location || { x: 0, y: 70, z: 0 }, {
      survivalMode: true,
      farFromAntarctica: true
    });
    ws = getWorldState();
  }
  const dogma = ws.centralDogmaOrigin || ws.hqOrigin || initiator?.location || { x: 0, y: 70, z: 0 };
  const allPlayers = world.getAllPlayers ? world.getAllPlayers() : (initiator ? [initiator] : []);
  allPlayers.forEach((p, idx) => {
    try {
      p.teleport({ x: dogma.x + (idx - 1) * 2, y: dogma.y + 1, z: dogma.z });
      p.sendMessage(`§b[NERV CO-OP SQUAD RALLY] §fAll Evangelion Pilots assembled in §eCentral Dogma§f — manufactured units are on the launch bays${(ws.evaAssembled || {}).eva_unit_00 ? ", including Unit-00" : ""}${(ws.evaAssembled || {}).eva_unit_01 ? ", including Unit-01" : ""}${(ws.evaAssembled || {}).eva_unit_02 ? ", including Unit-02" : ""}.`);
    } catch {}
  });
  const assembledEvas = Object.keys(ws.evaAssembled || {}).filter(evaId => ws.evaAssembled[evaId]);
  const evaIds = Array.isArray(requestedEvaIds)
    ? requestedEvaIds.filter(evaId => assembledEvas.includes(evaId))
    : assembledEvas;
  const spawnedEvas = includeAllThreeEvas && initiator?.dimension && evaIds.length
    ? ensureSquadEvasReady(initiator.dimension, ws, evaIds)
    : [];
  return { ralliedCount: allPlayers.length, spawnedEvas };
}

/**
 * Shinji Ikari's iconic SDAT Cassette Player (Track 25 <-> 26)
 * Calms trauma, plays atmospheric anime audio, displays Shinji's monologue, and boosts Sync Focus!
 */
export function useSdatPlayer(player, currentTick = 0) {
  const ps = getPilotState(player);
  const persona = getPilotPersona(player);
  ps.sdatTrack = ps.sdatTrack === 25 ? 26 : 25;
  ps.lastSdatUseTick = currentTick;
  if (ps.traumaTier > 0) ps.traumaTier = Math.max(0, ps.traumaTier - 1);
  ps.syncRate = Math.min(100, (ps.syncRate || 45) + 5);
  savePilotState(player, ps);

  playSoundSafe(player, "ngtimpact.music.bgm_02_geofront", { volume: 0.55 });
  try {
    player.addEffect("speed", 20 * 15, { amplifier: 0 });
    player.addEffect("regeneration", 20 * 8, { amplifier: 0 });
  } catch {}
  try {
    player.onScreenDisplay?.setActionBar(`§b♪ SDAT TRACK ${ps.sdatTrack} §8| §f${persona.name}: §7"${persona.motto}" §8| §aSync ${ps.syncRate}%`);
  } catch {}
  player.sendMessage(`§b[🎧 SDAT PLAYER — TRACK ${ps.sdatTrack}] §f${persona.color}${persona.name}§f puts on headphones... §7"${persona.motto}" §a(Trauma calmed, Sync → ${ps.syncRate}%)`);
  return { track: ps.sdatTrack, syncRate: ps.syncRate, traumaTier: ps.traumaTier };
}

/**
 * Plays a full scripted Neon Genesis Evangelion Anime Episode (Title Card + Japanese/English Subtitle +
 * Multi-Beat Character Dialogue + Full Co-Op Squad Teleport & All-3-EVA Launch Readiness + Episode Angel)!
 */
export function playAnimeEpisode(player, episodeNum, _spawnAngelFn = null) {
  const ep = ANIME_EPISODES.find(entry => entry.ep === episodeNum);
  if (!ep) return { ok: false, reason: "episode_not_found", episode: episodeNum };
  const ws = getWorldState();
  const ps = getPilotState(player);
  const currentMission = getCurrentStoryMission();
  if (!isAnimeEpisodeUnlocked(ep, ws)) {
    player?.sendMessage(
      `§c[CHAPTER LOCKED] §f${ep.title} is not available yet. Current assignment: §e${currentMission?.title || "NERV briefing unavailable"}§f. The Episode Select is a replay journal; it cannot skip the campaign.`
    );
    return { ok: false, reason: "episode_locked", episode: ep.ep, currentMissionId: currentMission?.id || null };
  }

  if (!ws.animeStory) ws.animeStory = { currentEpisode: 0, completedEpisodes: [], startedAsShinji: true };
  if (!Array.isArray(ws.animeStory.completedEpisodes)) ws.animeStory.completedEpisodes = [];
  ws.animeStory.currentEpisode = ep.ep;
  if (!ws.animeStory.completedEpisodes.includes(ep.ep)) ws.animeStory.completedEpisodes.push(ep.ep);
  saveWorldState(ws);

  const allPlayers = world.getAllPlayers ? world.getAllPlayers() : (player ? [player] : []);
  const isCoop = allPlayers.length >= 2;
  const squad = syncSquadNpcFill();
  const npcSummary = squad.npcUnits.length > 0
    ? `AI co-pilots on standby in ${squad.npcUnits.map(unit => unit.replace("eva_unit_", "Unit-")).join(" and ")}`
    : "Human pilot squad online";

  // Episode Select is a presentation/replay surface only: it never assembles EVAs, teleports players,
  // changes Acts, grants weapons, or spawns an Angel. Campaign deployments use the gated NERV mission board.
  playBgmForAll(ep.bgm || "bgm_02_geofront", 0.70);
  for (const pilot of allPlayers) {
    try {
      pilot.camera?.fade({ fadeColor: { red: 0.02, green: 0.02, blue: 0.05 }, fadeTime: { fadeInTime: 0.35, holdTime: 1.0, fadeOutTime: 0.65 } });
      pilot.onScreenDisplay?.setTitle(`§f§l${ep.jp}`, {
        subtitle: `§6${ep.title}`,
        fadeInDuration: 10,
        stayDuration: 85,
        fadeOutDuration: 20
      });
    } catch {}
    pilot.sendMessage("§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    pilot.sendMessage(`§f§l${ep.jp}  §8//  §6§l${ep.title}`);
    pilot.sendMessage(`§e[CHAPTER OBJECTIVE] §f${ep.objective}`);
    pilot.sendMessage(`§b[CAMPAIGN JOURNAL] §7${npcSummary} — replay only; use the NERV Mission Briefing to deploy.`);
    pilot.sendMessage("§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  }

  for (const beat of ep.beats || []) {
    const emitBeat = () => {
      for (const pilot of world.getAllPlayers()) {
        pilot.sendMessage(`${beat.speaker}§r: §f${beat.text}`);
        playSoundSafe(pilot, "ngtimpact.sfx.cutscene_sting", { volume: 0.4 });
      }
    };
    if (beat.delay <= 0) emitBeat();
    else {
      try { system.runTimeout(emitBeat, beat.delay); } catch { emitBeat(); }
    }
  }

  return {
    ok: true,
    episode: ep.ep,
    title: ep.title,
    angelId: ep.angelId,
    persona: ps.pilotCharacter,
    coopSquad: isCoop,
    replayOnly: true
  };
}

/**
 * Opens the NERV Pilot Story Journal & Co-Op Squad Command Menu (triggered by Gendo's Summons Letter!).
 * Shows live 3-Child Co-Op Roster (Shinji / Rei / Asuka), personalized Plugsuit/EVA launch, Squad Rally,
 * SDAT Cassette Player, and Full 12-Episode Select!
 */
export function openShinjiStoryJournal(player, spawnAngelFn = null, boardEvaFn = null, openCampaignFn = null) {
  const squad = syncSquadNpcFill();
  const ws = getWorldState();
  const ps = getPilotState(player);
  const persona = getPilotPersona(player);
  const curEpNum = ws.animeStory?.currentEpisode ?? 0;
  const rememberedEp = ANIME_EPISODES.find(e => e.ep === curEpNum) || ANIME_EPISODES[0];
  const campaignMission = getCurrentStoryMission();
  const missionEpisode = campaignMission?.angel_id
    ? ANIME_EPISODES.find(episode => episode.angelId === campaignMission.angel_id)
    : campaignMission?.id === "antarctica_prologue" ? ANIME_EPISODES.find(episode => episode.ep === 0)
    : campaignMission?.id === "kaworu_interlude" ? ANIME_EPISODES.find(episode => episode.ep === 24)
    : null;
  const curEp = missionEpisode || rememberedEp;

  // Build live 3-Child Squad Roster line (shows exact Human vs AI NPC Co-Pilot fill!)
  const onlinePlayers = world.getAllPlayers ? world.getAllPlayers() : [player];
  const rosterSlots = ["shinji", "rei", "asuka"].map(cid => {
    const pp = PILOT_PERSONAS[cid];
    const slot = squad.roles[cid];
    return `${pp.color}${pp.name.split(" ")[0]}§7: ${slot?.controller === "human" ? "§f" + slot.playerName : "§aAI NPC"}`;
  }).join(" §8| ");

  // STRICTLY PRIVATE: Show ONLY THIS player's own unit command (NEVER another unit's private order!)
  const myUnitId = ps.pilotingEvaId || persona.unitId;
  const myPrivateCmd = ws.unitCommands?.[myUnitId];
  const privateOrderLine = myPrivateCmd
    ? `§bPrivate Order (${myUnitId.replace("eva_unit_", "U-")}): §f${myPrivateCmd.title} §a(${myPrivateCmd.progress}%)`
    : `§7Private Order: §8Standby (auto-issued when >1 EVA deploys)`;
  const commonOrderLine = ws.commonCommand
    ? `§6Common Order: §e${ws.commonCommand.title}`
    : "";

  const form = new ActionFormData()
    .title(`§6╔ NEON GENESIS EVANGELION — ${persona.name.toUpperCase()} ╗`)
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§fPilot: ${persona.color}§l${persona.name} §7(${persona.designation})\n` +
      `§fAssigned Unit: §e${persona.unitName} §8| §fSync: §a${ps.syncRate}%\n` +
      `§f3-EVA Squad: ${rosterSlots}\n` +
      `${privateOrderLine}\n` +
      `${commonOrderLine ? commonOrderLine + "\n" : ""}` +
      `§fCurrent Campaign: §6${campaignMission?.title || curEp.title}\n` +
      `§f${campaignMission?.objective || curEp.objective}\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§eChapter scenes are replays only; deployment order and timing are controlled by the NERV campaign board.`
    )
    .button(missionEpisode
      ? `▶ PLAY CHAPTER SCENE: Ep.${missionEpisode.ep} — ${missionEpisode.title}`
      : "📡 OPEN CURRENT NERV CAMPAIGN BRIEFING", "textures/items/gendo_letter")
    .button(`⚡ Equip ${persona.name.split(" ")[0]}'s Plugsuit + Prog Knife`, persona.plugsuitIcon)
    .button(`🤖 Launch / Board ${persona.unitName.split(" ")[1] || "EVA"} NOW`, "textures/items/eva_ctrl_primary_strike")
    .button(`🎧 Play SDAT Cassette (Track ${ps.sdatTrack || 25})`, "textures/items/sdat_player")
    .button("📜 Unlocked Chapter Scene Replays", "textures/items/nerv_field_guide")
    .button("👤 Switch Child (Shinji / Rei / Asuka)", "textures/items/sync_crystal")
    .button("👥 Rally Squad & Deploy Manufactured EVAs", "textures/items/eva_ctrl_radio_panel")
    .button("📡 Broadcast Common Squad Order (All EVAs)", "textures/items/eva_ctrl_at_field")
    .button("🗺 Story Campaign & Mission Board", "textures/items/seele_document");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      if (missionEpisode) playAnimeEpisode(player, missionEpisode.ep, spawnAngelFn);
      else if (typeof openCampaignFn === "function") openCampaignFn(player);
      else player.sendMessage(`§e[CURRENT OBJECTIVE] §f${campaignMission?.objective || "Open the NERV Operations Manual for your mission."}`);
    } else if (res.selection === 1) {
      try {
        const inv = player.getComponent("minecraft:inventory")?.container;
        if (inv) {
          inv.addItem(new ItemStack(persona.plugsuitItem, 1));
          inv.addItem(new ItemStack("ngtimpact:progressive_knife", 1));
        }
      } catch {}
      player.sendMessage(`§b[NERV LOCKER] §fEquipped ${persona.color}${persona.name}'s Plugsuit§f & §eProgressive Knife (PKN-01C)§f! Put the Plugsuit into your Chest Armor slot!`);
    } else if (res.selection === 2) {
      const latestWs = getWorldState();
      const assembledEvas = Object.keys(latestWs.evaAssembled || {}).filter(evaId => latestWs.evaAssembled[evaId]);
      if (assembledEvas.length === 0) {
        player.sendMessage("§c[NO EVA ASSEMBLED] §fComplete the EVA Assembly Core objective before attempting to board or launch a unit.");
      } else {
        if (player.dimension) ensureSquadEvasReady(player.dimension, latestWs, assembledEvas);
        if (typeof boardEvaFn === "function") boardEvaFn(player);
        else player.sendMessage(`§b[NERV] §fManufactured units ready: ${assembledEvas.join(", ")}. Use an EVA to board.`);
      }
    } else if (res.selection === 3) {
      useSdatPlayer(player, ws.campaignClockTicks || 0);
    } else if (res.selection === 4) {
      const epForm = new ActionFormData()
        .title("§6╔ ANIME EPISODE SELECT (EP.00 – EoE) ╗")
        .body("§fOnly reached campaign chapters can be replayed. Locked chapters cannot change the campaign's encounter order or spawn an enemy.");
      for (const e of ANIME_EPISODES) {
        const unlocked = isAnimeEpisodeUnlocked(e, getWorldState());
        epForm.button(`${unlocked ? "§a[UNLOCKED]" : "§8[LOCKED]"} Ep.${String(e.ep).padStart(2, "0")}: ${e.title.replace(/^EPISODE \d+:\s*|^PROLOGUE:\s*/, "")}`, "textures/items/gendo_letter");
      }
      epForm.show(player).then(epRes => {
        if (epRes.canceled || epRes.selection === undefined) return;
        const chosen = ANIME_EPISODES[epRes.selection];
        if (chosen) playAnimeEpisode(player, chosen.ep, spawnAngelFn);
      }).catch(() => {});
    } else if (res.selection === 5) {
      const charForm = new ActionFormData()
        .title("§b╔ SELECT EVANGELION PILOT IDENTITY ╗")
        .body("§fChoose which Child you are playing as (unfilled slots auto-filled by AI NPC Co-Pilots!):")
        .button("Shinji Ikari — Third Child (EVA-01)", "textures/items/plugsuit_standard")
        .button("Rei Ayanami — First Child (EVA-00)", "textures/items/plugsuit_rei")
        .button("Asuka Langley Soryu — Second Child (EVA-02)", "textures/items/plugsuit_asuka");
      charForm.show(player).then(cRes => {
        if (cRes.canceled) return;
        const ids = ["shinji", "rei", "asuka"];
        if (ids[cRes.selection]) setPilotPersona(player, ids[cRes.selection], true);
      }).catch(() => {});
    } else if (res.selection === 6) {
      const assembledEvas = Object.keys(getWorldState().evaAssembled || {}).filter(evaId => getWorldState().evaAssembled[evaId]);
      if (assembledEvas.length === 0) player.sendMessage("§c[NO EVA ASSEMBLED] §fManufacture an EVA before squad rally deployment.");
      else rallyCoopSquadToCentralDogma(player, true, assembledEvas);
    } else if (res.selection === 7) {
      const cmdForm = new ActionFormData()
        .title("§6╔ NERV COMMON SQUAD COMMANDS (ALL EVAs) ╗")
        .body("§fBroadcast a synchronized order simultaneously to ALL deployed EVAs (Human + AI NPC Co-Pilots):")
        .button("ALL UNITS: Synchronize A.T. Field!", "textures/items/eva_ctrl_at_field")
        .button("ALL UNITS: Converge Fire on Angel Core!", "textures/items/eva_ctrl_primary_strike")
        .button("ALL UNITS: Operation Yashima Formation!", "textures/items/positron_rifle")
        .button("ALL UNITS: Regroup at Central Dogma!", "textures/items/eva_ctrl_radio_panel");
      cmdForm.show(player).then(cRes => {
        if (cRes.canceled) return;
        const presets = [
          { id: "sync_at", title: "SYNCHRONIZE A.T. FIELD", orderText: "All deployed EVAs expand A.T. Fields simultaneously to neutralize incoming blast!", maneuver: "sync_at_field" },
          { id: "converge", title: "CONVERGE ON ANGEL CORE", orderText: "Units 00, 01 & 02 execute simultaneous crossfire on the Angel's S2 Core!", maneuver: "converge_core" },
          { id: "yashima", title: "OPERATION YASHIMA FORMATION", orderText: "Unit-00 shield forward, Unit-01 sniper charge, Unit-02 flank guard!", maneuver: "yashima_formation" },
          { id: "regroup", title: "REGROUP AT CENTRAL DOGMA", orderText: "All units disengage and return immediately to Central Dogma Launch Bays!", maneuver: "regroup_dogma" }
        ];
        if (presets[cRes.selection]) {
          broadcastCommonCommand(presets[cRes.selection], ws.campaignClockTicks || 0);
        }
      }).catch(() => {});
    } else if (res.selection === 8) {
      if (typeof openCampaignFn === "function") openCampaignFn(player);
      else player.sendMessage("§b[STORY CAMPAIGN] §fOpen the NERV Operations Manual for the authored mission board.");
    }
  }).catch(() => {});
  return { episode: curEp.ep, persona: persona.id, squadSize: onlinePlayers.length, npcUnits: squad.npcUnits };
}


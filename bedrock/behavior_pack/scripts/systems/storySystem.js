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
  TICKS_PER_CAMPAIGN_DAY
} from "./stateManager.js";
import { broadcastRadioTransmission, playSoundSafe, playBgmForAll } from "./audioSystem.js";
import { triggerCutscene } from "./cutsceneSystem.js";
import { buildAntarcticaPrologueSite, buildNervHqAndTokyo2 } from "./worldBuilder.js";

/**
 * ACT 0 — Playable Antarctica Expedition Prologue!
 * Players discover Adam's Egg in the Antarctic Lab, collect lab samples, and trigger Second Impact.
 */
export function startAntarcticaPrologue(dimension, origin) {
  const ws = getWorldState();
  ws.act = 0;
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
export const CAMPAIGN_ANGEL_SCHEDULE = [
  { id: "sachiel",    label: "Angel 1 — Sachiel",                              minDays: 10, maxDays: 10, volcano: false },
  { id: "shamshel",   label: "Angel 2 — Shamshel (Flying Tentacle Angel)",     minDays: 10, maxDays: 13, volcano: false },
  { id: "ramiel",     label: "Angel 3 — Ramiel (Flying Laser Angel)",          minDays: 10, maxDays: 10, volcano: false },
  { id: "gaghiel",    label: "Angel 4 — Volcano Leviathan (Whale Monster)",    minDays: 5,  maxDays: 5,  volcano: true  },
  { id: "israfel",    label: "Angel 5 — Israfel (2-Core Twin Angel)",          minDays: 10, maxDays: 10, volcano: false },
  { id: "matarael",   label: "Angel 6 — Matarael (Spider Angel)",              minDays: 10, maxDays: 10, volcano: false },
  { id: "sahaquiel",  label: "Angel 7 — Sahaquiel (Falling Atmosphere Angel)", minDays: 10, maxDays: 10, volcano: false },
  { id: "bardiel",    label: "Angel 8 — Bardiel (Corrupted EVA)",              minDays: 10, maxDays: 10, volcano: false },
  { id: "sandalphon", label: "Angel 9 — Kaworu / Tabris (Human-Like Angel)",   minDays: 10, maxDays: 10, volcano: false }
];

/**
 * Schedules the next Angel in the Survival Campaign (or the 20-Minecraft-Day Final Preparation countdown!)
 */
export function scheduleNextCampaignAngel(defeatedAngelId, currentTick = 0, rng = Math.random) {
  const ws = getWorldState();
  const idx = CAMPAIGN_ANGEL_SCHEDULE.findIndex(s => s.id === defeatedAngelId);
  if (idx < 0) return { scheduled: false };

  // Special Post-Angel 1 Unlock: Secret Terminal Dogma Entrance + Glass Vial -> Lilith -> EVA-01 + Dummy System!
  if (defeatedAngelId === "sachiel") {
    broadcastRadioTransmission(
      "ritsuko",
      "Ritsuko Akagi",
      "Angel 1 neutralized! Search Central Dogma's west bulkhead for the §dSecret Entrance to Terminal Dogma§f — craft a §eGlass Vial (Empty Sample Vial)§f, collect §cLilith's Sample§f to unlock §dEVA-01§f, and train on the §bDummy System Drones (+10% Sync)§f!",
      "§b"
    );
  }

  // Special Volcano Victory Reward: Unlock NERV Positron Sniper Rifle & Pallet Rifle!
  if (defeatedAngelId === "gaghiel") {
    ws.campaignSchedule.firearmsUnlocked = true;
    ws.campaignSchedule.volcanoMissionActive = false;
    ws.campaignSchedule.volcanoEvaId = null;
    if (!ws.unlockedResearch.includes("positron_optics")) ws.unlockedResearch.push("positron_optics");
    broadcastRadioTransmission(
      "misato",
      "Misato Katsuragi",
      "§a[ARMORY UNLOCKED] §fVolcano Leviathan eliminated! NERV Heavy Firearms — §ePositron Sniper Rifle§f & §ePallet Rifle§f — are now unlocked for crafting and combat!",
      "§a"
    );
  }

  const nextIdx = idx + 1;
  if (nextIdx >= CAMPAIGN_ANGEL_SCHEDULE.length) {
    // All 9 pre-finale Angels defeated -> Start the 20-Minecraft-Day Final Preparation Window!
    const prepDays = 20;
    ws.campaignSchedule.active = true;
    ws.campaignSchedule.stageIndex = nextIdx;
    ws.campaignSchedule.nextAngelId = "mp_eva_s2_assault";
    ws.campaignSchedule.final20DayPrepActive = true;
    ws.campaignSchedule.final20DayDueTick = currentTick + prepDays * TICKS_PER_CAMPAIGN_DAY;
    ws.campaignSchedule.nextAngelDueTick = ws.campaignSchedule.final20DayDueTick;
    ws.campaignSchedule.daysRemaining = prepDays;
    ws.act = Math.max(ws.act, 3);
    saveWorldState(ws);
    broadcastRadioTransmission(
      "misato",
      "Misato Katsuragi",
      "§4[FINAL 20-DAY PREPARATION] §fAll Angels fallen — SEELE's Mass-Production S2 EVAs are mobilizing! You have §e20 Minecraft Days§f to gather intel, train on Dummy Systems, craft armor & replacement limbs, and ready EVA-00, EVA-01 & EVA-02!",
      "§4"
    );
    return { scheduled: true, final20DayPrep: true, days: prepDays, nextAngelId: "mp_eva_s2_assault" };
  }

  const next = CAMPAIGN_ANGEL_SCHEDULE[nextIdx];
  const span = Math.max(0, next.maxDays - next.minDays);
  const chosenDays = next.minDays + (span > 0 ? Math.floor(rng() * (span + 1)) : 0);
  ws.campaignSchedule.active = true;
  ws.campaignSchedule.stageIndex = nextIdx;
  ws.campaignSchedule.nextAngelId = next.id;
  ws.campaignSchedule.nextAngelDueTick = currentTick + chosenDays * TICKS_PER_CAMPAIGN_DAY;
  ws.campaignSchedule.daysRemaining = chosenDays;
  ws.campaignSchedule.volcanoRadarAnnounced = false;
  saveWorldState(ws);

  broadcastRadioTransmission(
    "makoto",
    "Makoto Hyuga",
    next.volcano
      ? `§6[5-DAY REST PERIOD] §fMAGI forecasts §e${chosenDays} Minecraft Days§f of calm before seismic anomalies begin near Mt. Hakone Volcano. Repair EVAs and practice with Dummy Systems!`
      : `§e[CAMPAIGN COUNTDOWN] §fNext Pattern Blue (§c${next.label}§f) projected in §e${chosenDays} Minecraft Days§f. Repair limbs, craft gear, and boost Sync Rate (+10%/session)!`,
    "§e"
  );
  return { scheduled: true, nextAngelId: next.id, days: chosenDays, volcano: next.volcano };
}

/**
 * Per-second campaign calendar ticker — updates days remaining, announces Volcano Radar Alert,
 * spawns due Angels, or launches the 3-S2-MP-EVA Grand Finale after the 20-day prep window!
 */
export function tickCampaignScheduleSecond(dimension, currentTick = 0, callbacks = {}) {
  const ws = getWorldState();
  const sched = ws.campaignSchedule;
  if (!sched || !sched.active || !sched.nextAngelId || ws.campaignCompleted) {
    return { active: false };
  }

  const remainingTicks = Math.max(0, (sched.nextAngelDueTick || 0) - currentTick);
  const daysLeft = Math.ceil(remainingTicks / TICKS_PER_CAMPAIGN_DAY);
  if (daysLeft !== sched.daysRemaining) {
    sched.daysRemaining = daysLeft;
    saveWorldState(ws);
  }

  if (remainingTicks > 0) {
    return { active: true, nextAngelId: sched.nextAngelId, daysRemaining: daysLeft };
  }

  const dueId = sched.nextAngelId;
  sched.active = false;
  saveWorldState(ws);

  if (dueId === "gaghiel" && !sched.volcanoRadarAnnounced) {
    sched.volcanoRadarAnnounced = true;
    saveWorldState(ws);
    broadcastRadioTransmission(
      "maya",
      "Maya Ibuki",
      "§6[VOLCANO RADAR ALERT!] §fPattern Blue detected deep inside §cMt. Hakone Volcano§f — a whale-like Angel is maturing in the magma! §eOnly 1 EVA (EVA-01 or EVA-02)§f wearing the §6Volcano Prog Suit§f may descend!",
      "§6"
    );
  }

  if (dueId === "mp_eva_s2_assault") {
    sched.final20DayPrepActive = false;
    saveWorldState(ws);
    if (typeof callbacks.onLaunchFinale === "function") {
      callbacks.onLaunchFinale(dimension, currentTick);
    }
    return { active: false, launchedFinale: true };
  }

  if (typeof callbacks.onSpawnAngel === "function") {
    const loc = (dueId === "gaghiel" && ws.volcanoOrigin) ? ws.volcanoOrigin : (ws.hqOrigin || { x: 2400, y: 70, z: 2400 });
    callbacks.onSpawnAngel(dueId, dimension, loc);
  }
  return { active: false, spawnedAngelId: dueId };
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
    saveWorldState(ws);
    return true;
  }
  return false;
}

export const SURVIVAL_STORY_MISSIONS = [
  {
    id: "ep1_antarctica",
    episode: 1,
    title: "EPISODE 01: THE ICE VAULT",
    speaker: "Dr. Ritsuko Akagi",
    briefing: "Antarctica, Ground Zero. Strange bio-readings are pulsing inside the Expedition Dome. Walk inside and interact with Adam's Egg — if we don't secure 3x Adam Samples before resonance peaks, Second Impact will reshape the world!",
    objective: "Enter the Antarctica Dome (near spawn) & interact with Adam's Egg.",
    icon: "textures/items/adam_sample"
  },
  {
    id: "ep2_report_nerv",
    episode: 2,
    title: "EPISODE 02: WELCOME TO TOKYO-2",
    speaker: "Misato Katsuragi",
    briefing: "Fifteen years after Second Impact, NERV HQ stands above the Geofront. All 6 NERV officers are waiting inside the Pyramid. Report to Misato, Ritsuko & Maya, and begin gathering the 7 Evangelion ores from underground!",
    objective: "Visit NERV HQ Pyramid, talk to Misato/Ritsuko, and craft an Umbilical Power Station.",
    icon: "textures/items/nerv_field_guide"
  },
  {
    id: "ep3_power_hq",
    episode: 3,
    title: "EPISODE 03: AWAKEN THE MAGI",
    speaker: "Maya Ibuki",
    briefing: "Without geo-thermal power and MAGI supercomputer consensus, we can't track incoming Angels! Craft and place the Umbilical Power Station, MAGI Terminal, and LCL Tank inside NERV HQ.",
    objective: "Place an Umbilical Power Station & MAGI Terminal inside NERV HQ.",
    icon: "textures/items/sync_crystal"
  },
  {
    id: "ep4_forge_eva",
    episode: 4,
    title: "EPISODE 04: BIRTH OF AN EVANGELION",
    speaker: "Dr. Ritsuko Akagi",
    briefing: "Power is online! Now head east into the towering 54-block Restraint Cage Hangar. Craft & place the EVA Assembly Core on the reinforced launch pad, then manufacture your first 49-block Evangelion unit!",
    objective: "Place EVA Assembly Core in Cage Bay & assemble Eva Unit 00, 01, or 02.",
    icon: "textures/items/eva_ctrl_primary_strike"
  },
  {
    id: "ep5_first_angel",
    episode: 5,
    title: "EPISODE 05: PATTERN BLUE!",
    speaker: "Shigeru Aoba",
    briefing: "RED ALERT! All sirens sound across Tokyo-2! The 3rd Angel, Sachiel, is advancing on NERV HQ! Board your EVA Entry Plug, deploy your A.T. Field, and shatter its core with your Progressive Knife or Positron Rifle!",
    objective: "Board your EVA & defeat your first Angel (Sachiel)!",
    icon: "textures/items/at_shard"
  },
  {
    id: "ep6_terminal_dogma",
    episode: 6,
    title: "EPISODE 06: SECRET OF TERMINAL DOGMA",
    speaker: "Kaworu Nagisa",
    briefing: "Two Angels have fallen, yet SEELE watches from the shadows. Unlock Level 4 Clearance at MAGI, descend the ladder shaft beneath NERV HQ to Terminal Dogma, and extract a Lilith Sample to bond with Eva Unit 01!",
    objective: "Defeat 2 Angels, unlock Level 4 Clearance, & interact with Lilith with an Empty Vial.",
    icon: "textures/items/lilith_sample"
  },
  {
    id: "ep7_spear_sacrifice",
    episode: 7,
    title: "EPISODE 07: THE LANCE OF LONGINUS",
    speaker: "Misato Katsuragi",
    briefing: "Eight Angels defeated. SEELE's final scenario is nearly complete. Unlock Divine Artifact Analysis at MAGI, perform the Sync Sacrifice as Unit 01's pilot, and forge the Spear of Longinus!",
    objective: "Defeat 8 Angels, perform Sync Sacrifice at MAGI, & forge the Spear of Longinus.",
    icon: "textures/items/spear_of_longinus"
  },
  {
    id: "ep8_instrumentality",
    episode: 8,
    title: "EPISODE 08: HUMAN INSTRUMENTALITY",
    speaker: "Voice of Instrumentality",
    briefing: "White wings darken the sky above Tokyo-2. The Mass-Production S2-Engine EVAs descend. Survive the final battle, enter the Pitch-Black LCL Void, and answer the 5 questions honestly to decide the fate of humanity!",
    objective: "Defeat the Final S2-Engine EVA Squadron & complete the LCL Void Ending!",
    icon: "textures/items/crystallized_lcl"
  }
];

export function getCurrentStoryMission() {
  const ws = getWorldState();
  const anyEvaBuilt = Boolean(ws.evaAssembled?.eva_unit_00 || ws.evaAssembled?.eva_unit_01 || ws.evaAssembled?.eva_unit_02);
  if (ws.act === 0 && !ws.completedQuests.includes("q01_antarctic_samples")) return SURVIVAL_STORY_MISSIONS[0];
  if (!ws.nervHqPowered && ws.angelsDefeated.length === 0) return SURVIVAL_STORY_MISSIONS[2];
  if (!anyEvaBuilt && ws.angelsDefeated.length === 0) return SURVIVAL_STORY_MISSIONS[3];
  if (ws.angelsDefeated.length < 1) return SURVIVAL_STORY_MISSIONS[4];
  if (ws.angelsDefeated.length < 2 || !ws.lilithPilotId) return SURVIVAL_STORY_MISSIONS[5];
  if (ws.angelsDefeated.length < 8 || !ws.spearSacrificeComplete) return SURVIVAL_STORY_MISSIONS[6];
  return SURVIVAL_STORY_MISSIONS[7];
}

export function openStoryCampaignDialog(player, onTriggerNextAngel = null) {
  const ws = getWorldState();
  const m = getCurrentStoryMission();
  const hq = ws.hqOrigin ? `(${ws.hqOrigin.x}, ${ws.hqOrigin.y}, ${ws.hqOrigin.z})` : "Near Spawn";
  const bay = ws.evaBayOrigin ? `(${ws.evaBayOrigin.x}, ${ws.evaBayOrigin.y}, ${ws.evaBayOrigin.z})` : "East of NERV HQ";

  const form = new ActionFormData()
    .title(`§c╔ ${m.title} ╗`)
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§bTRANSMISSION FROM: §f${m.speaker.toUpperCase()}\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
      `§f"${m.briefing}"\n\n` +
      `§e▶ ACTIVE OBJECTIVE:\n§a${m.objective}\n\n` +
      `§8────────────────────────────────────\n` +
      `§7NERV HQ: §f${hq} §8| §7EVA Bay: §f${bay}\n` +
      `§7Angels Defeated: §e${ws.angelsDefeated.length}/10 §8| §7HQ Power: ${ws.nervHqPowered ? "§aONLINE" : "§cOFFLINE"}`
    )
    .button("Roger That — Continue", m.icon)
    .button("Sound Red Alert (Next Angel)", "textures/items/eva_ctrl_primary_strike")
    .button("View All 8 Episodes", "textures/items/nerv_field_guide");

  form.show(player).then(res => {
    if (res.canceled || res.selection === 0) return;
    if (res.selection === 1) {
      if (typeof onTriggerNextAngel === "function") {
        onTriggerNextAngel(player);
      } else {
        player.sendMessage("§c[RED ALERT] §fUse the NERV Operations Manual → 'Deploy Next Angel' when your EVA is ready!");
      }
    } else if (res.selection === 2) {
      const list = SURVIVAL_STORY_MISSIONS.map(ep =>
        `${ep.episode < m.episode ? "§a[DONE]" : (ep.episode === m.episode ? "§e[NOW]" : "§8[LOCK]")} §f${ep.title}`
      ).join("\n");
      player.sendMessage(`§9=== EVANGELION SURVIVAL STORY CAMPAIGN ===\n${list}`);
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
  const ps = getPilotState(player);
  const seeleLine = ws.seeleCountdownVisible
    ? `§cSEELE Countdown: Scenario ${ws.seeleScenario} / 23`
    : "§8SEELE Countdown: [CLASSIFIED — Complete Scenario Analyst]";

  const form = new ActionFormData()
    .title("§6╔ MAGI SUPERCOMPUTER ╗")
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§bMELCHIOR-1 §8| §bBALTHASAR-2 §8| §bCASPER-3\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§fAct: §e${ws.act} §8| §fTokyo-2: §a${ws.cityIntegrity}% §8| §fAngels: §c${ws.angelsDefeated.length}/10\n` +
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

/**
 * Automatic 3-Pilot Co-Op Squad Assignment on Join:
 * - Player 1 -> Shinji Ikari (Third Child — EVA-01 + Shinji Plugsuit 01)
 * - Player 2 -> Rei Ayanami (First Child — EVA-00 + Rei Plugsuit 00)
 * - Player 3 -> Asuka Langley Soryu (Second Child — EVA-02 + Asuka Plugsuit 02)
 * - Player 4+ cycles cleanly and can still switch anytime via Gendo's Letter!
 */
export function assignSquadPersonaOnJoin(player) {
  const ws = getWorldState();
  if (!ws.squadRoster) ws.squadRoster = { shinji: null, rei: null, asuka: null };
  const order = ["shinji", "rei", "asuka"];

  // Keep existing slot if rejoining
  let assignedId = order.find(id => ws.squadRoster[id] === player.id);
  if (!assignedId) {
    // Take first unclaimed slot (preferring Shinji -> Rei -> Asuka)
    assignedId = order.find(id => !ws.squadRoster[id]);
  }
  if (!assignedId) {
    const allOnline = world.getAllPlayers ? world.getAllPlayers() : [];
    assignedId = order[Math.max(0, allOnline.length - 1) % order.length];
  } else {
    ws.squadRoster[assignedId] = player.id;
    saveWorldState(ws);
  }

  const ps = getPilotState(player);
  ps.pilotCharacter = assignedId;
  ps.bondedEvaId = PILOT_PERSONAS[assignedId].unitId;
  savePilotState(player, ps);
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
 * Ensures the requested EVA units (or ALL 3 EVAs in Co-Op!) stand ready on the Central Dogma / Tokyo-2 Launch Bays!
 */
export function ensureSquadEvasReady(dimension, ws, evaIds = ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
  if (!dimension) return [];
  const bay = ws.hqOrigin || ws.centralDogmaOrigin || { x: 0, y: 70, z: 0 };
  const offsets = {
    eva_unit_00: { dx: -10, dz: 18, tag: "§bEVA UNIT-00 (REI)" },
    eva_unit_01: { dx: 0,   dz: 18, tag: "§dEVA UNIT-01 (SHINJI)" },
    eva_unit_02: { dx: 10,  dz: 18, tag: "§cEVA UNIT-02 (ASUKA)" }
  };
  const ready = [];
  for (const eid of evaIds) {
    ws.evaAssembled[eid] = true;
    try {
      const evaType = `ngtimpact:${eid}`;
      const existing = dimension.getEntities({ type: evaType });
      if (existing && existing.length > 0) {
        ready.push(eid);
        continue;
      }
      const off = offsets[eid] || { dx: 6, dz: 18, tag: eid };
      const spawned = dimension.spawnEntity(evaType, { x: bay.x + off.dx, y: bay.y + 1, z: bay.z + off.dz });
      if (spawned) {
        spawned.nameTag = off.tag;
        ready.push(eid);
      }
    } catch {}
  }
  saveWorldState(ws);
  return ready;
}

/**
 * Rallies ALL connected co-op squad members together to Central Dogma and deploys all 3 EVAs side-by-side!
 */
export function rallyCoopSquadToCentralDogma(initiator, includeAllThreeEvas = true) {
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
      p.sendMessage("§b[NERV CO-OP SQUAD RALLY] §fAll Evangelion Pilots assembled in §eCentral Dogma§f — Units 00, 01 & 02 are fueled and ready on the launch bays!");
    } catch {}
  });
  const spawnedEvas = includeAllThreeEvas && initiator?.dimension
    ? ensureSquadEvasReady(initiator.dimension, ws, ["eva_unit_00", "eva_unit_01", "eva_unit_02"])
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
export function playAnimeEpisode(player, episodeNum, spawnAngelFn = null) {
  const ep = ANIME_EPISODES.find(e => e.ep === episodeNum) || ANIME_EPISODES[1];
  const ws = getWorldState();
  const ps = getPilotState(player);
  if (!ws.animeStory) ws.animeStory = { currentEpisode: 0, completedEpisodes: [], startedAsShinji: true };
  ws.animeStory.currentEpisode = ep.ep;
  if (ep.ep >= 1 && ws.act === 0) ws.act = 1;
  if (ep.ep >= 3 && ws.act < 2) ws.act = 2;
  if (ep.ep >= 24 && ws.act < 3) ws.act = 3;
  if (ep.autoDeployEva) {
    ws.evaAssembled[ep.autoDeployEva] = true;
    ws.evaAssembled.eva_unit_01 = true;
  }
  saveWorldState(ws);

  // If jumping straight to Episode 1+ before Tokyo-2 is built, build Tokyo-2 & Central Dogma immediately!
  if (ep.ep >= 1 && !ws.structuresBuilt.tokyo2 && player && player.dimension) {
    buildNervHqAndTokyo2(player.dimension, player.location || { x: 0, y: 70, z: 0 }, {
      survivalMode: true,
      farFromAntarctica: true
    });
  }
  const latestWs = getWorldState();
  const allPlayers = world.getAllPlayers ? world.getAllPlayers() : (player ? [player] : []);
  const isCoop = allPlayers.length >= 2;

  // Ensure the ENTIRE squad stands together in Central Dogma with matching Plugsuits & EVAs ready!
  const dogma = latestWs.centralDogmaOrigin || latestWs.hqOrigin || player.location || { x: 0, y: 70, z: 0 };
  if (ep.ep >= 1 && player && player.dimension) {
    const dim = player.dimension;
    // Teleport ALL online squad members together to Central Dogma if anyone is far away
    allPlayers.forEach((p, idx) => {
      try {
        const loc = p.location || { x: 0, y: 70, z: 0 };
        const distSq = (loc.x - dogma.x) ** 2 + (loc.z - dogma.z) ** 2;
        if (distSq > 160 * 160) {
          p.teleport({ x: dogma.x + (idx - 1) * 2, y: dogma.y + 1, z: dogma.z });
        }
      } catch {}
    });

    // In 2+ player Co-Op, spawn ALL 3 EVAs (00, 01, 02) side-by-side so every Child launches together!
    const targetEvas = isCoop
      ? ["eva_unit_00", "eva_unit_01", "eva_unit_02"]
      : (ep.autoDeployEva ? [ep.autoDeployEva] : []);
    if (targetEvas.length > 0) {
      ensureSquadEvasReady(dim, latestWs, targetEvas);
    }

    // Equip EVERY online pilot with their Child's matching wearable Plugsuit & Episode signature weapon!
    for (const p of allPlayers) {
      const pPersona = getPilotPersona(p);
      try {
        const inv = p.getComponent("minecraft:inventory")?.container;
        if (inv) {
          let hasPlugsuit = false;
          let hasWpn = !ep.grantWeapon;
          const size = typeof inv.size === "number" ? inv.size : 0;
          for (let i = 0; i < size; i++) {
            const item = inv.getItem(i);
            if (!item) continue;
            if (item.typeId === pPersona.plugsuitItem || item.typeId === "ngtimpact:plugsuit_eva01") hasPlugsuit = true;
            if (ep.grantWeapon && item.typeId === `ngtimpact:${ep.grantWeapon}`) hasWpn = true;
          }
          if (!hasPlugsuit) inv.addItem(new ItemStack(pPersona.plugsuitItem, 1));
          if (!hasWpn && ep.grantWeapon) inv.addItem(new ItemStack(`ngtimpact:${ep.grantWeapon}`, 1));
        }
      } catch {}
    }
  }

  // Authentic Neon Genesis Evangelion Anime Episode Title Card (Japanese + English + BGM + Sting!)
  playBgmForAll(ep.bgm || "bgm_02_geofront", 0.70);
  for (const p of allPlayers) {
    try {
      p.camera?.fade({ fadeColor: { red: 0.02, green: 0.02, blue: 0.05 }, fadeTime: { fadeInTime: 0.35, holdTime: 1.0, fadeOutTime: 0.65 } });
      p.onScreenDisplay?.setTitle(`§f§l${ep.jp}`, {
        subtitle: `§6${ep.title}`,
        fadeInDuration: 10,
        stayDuration: 85,
        fadeOutDuration: 20
      });
    } catch {}
    p.sendMessage(`§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    p.sendMessage(`§f§l${ep.jp}  §8//  §6§l${ep.title}`);
    p.sendMessage(`§e[OBJECTIVE] §f${ep.objective}`);
    if (isCoop) {
      p.sendMessage(`§b[CO-OP SQUAD ACTIVE] §fAll 3 EVAs (§b00§f, §d01§f, §c02§f) are deployed on the launch bays for your squad!`);
    }
    p.sendMessage(`§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  }

  // Timed Multi-Beat Anime Scripted Dialogue
  for (const beat of ep.beats) {
    const emitBeat = () => {
      for (const p of world.getAllPlayers()) {
        p.sendMessage(`${beat.speaker}§r: §f${beat.text}`);
        playSoundSafe(p, "ngtimpact.sfx.cutscene_sting", { volume: 0.4 });
      }
    };
    if (beat.delay <= 0) emitBeat();
    else {
      try { system.runTimeout(emitBeat, beat.delay); } catch { emitBeat(); }
    }
  }

  // Spawn the Episode's Angel if applicable!
  if (ep.angelId && typeof spawnAngelFn === "function" && player && player.dimension) {
    const spawnPos = latestWs.hqOrigin
      ? { x: latestWs.hqOrigin.x + 28, y: latestWs.hqOrigin.y + 4, z: latestWs.hqOrigin.z + 32 }
      : { x: (player.location?.x || 0) + 28, y: (player.location?.y || 70) + 4, z: (player.location?.z || 0) + 32 };
    const triggerSpawn = () => {
      try { spawnAngelFn(player.dimension, ep.angelId, spawnPos); } catch {}
    };
    try { system.runTimeout(triggerSpawn, 60); } catch { triggerSpawn(); }
  }

  // Special Episode 24: Guide entire squad directly to Kaworu & Lilith in Terminal Dogma!
  if (ep.ep === 24 && latestWs.terminalDogmaOrigin) {
    allPlayers.forEach((p, idx) => {
      try {
        p.teleport({ x: latestWs.terminalDogmaOrigin.x + (idx - 1), y: latestWs.terminalDogmaOrigin.y + 1, z: latestWs.terminalDogmaOrigin.z - 4 });
      } catch {}
    });
  }

  return { episode: ep.ep, title: ep.title, angelId: ep.angelId, persona: ps.pilotCharacter, coopSquad: isCoop };
}

/**
 * Opens the NERV Pilot Story Journal & Co-Op Squad Command Menu (triggered by Gendo's Summons Letter!).
 * Shows live 3-Child Co-Op Roster (Shinji / Rei / Asuka), personalized Plugsuit/EVA launch, Squad Rally,
 * SDAT Cassette Player, and Full 12-Episode Select!
 */
export function openShinjiStoryJournal(player, spawnAngelFn = null, boardEvaFn = null) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const persona = getPilotPersona(player);
  const curEpNum = ws.animeStory?.currentEpisode ?? 0;
  const curEp = ANIME_EPISODES.find(e => e.ep === curEpNum) || ANIME_EPISODES[0];
  const curIdx = ANIME_EPISODES.findIndex(e => e.ep === curEp.ep);
  const nextEp = ANIME_EPISODES[Math.min(ANIME_EPISODES.length - 1, curIdx + 1)];

  // Build live Co-Op Squad Roster line
  const onlinePlayers = world.getAllPlayers ? world.getAllPlayers() : [player];
  const rosterSlots = ["shinji", "rei", "asuka"].map(cid => {
    const match = onlinePlayers.find(op => getPilotState(op).pilotCharacter === cid);
    const pp = PILOT_PERSONAS[cid];
    return `${pp.color}${pp.name.split(" ")[0]}§7: §f${match ? match.name : "Open"}`;
  }).join(" §8| ");

  const form = new ActionFormData()
    .title(`§6╔ NEON GENESIS EVANGELION — ${persona.name.toUpperCase()} ╗`)
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§fPilot: ${persona.color}§l${persona.name} §7(${persona.designation})\n` +
      `§fAssigned Unit: §e${persona.unitName} §8| §fSync: §a${ps.syncRate}%\n` +
      `§fCo-Op Squad (${onlinePlayers.length}): ${rosterSlots}\n` +
      `§fCurrent Episode: §6${curEp.jp}\n` +
      `§f${curEp.title}\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§eObjective: §f${curEp.objective}\n\n` +
      `§7"${persona.motto}"`
    )
    .button(`▶ PLAY NEXT: Ep.${nextEp.ep} — ${nextEp.title.split(":")[1]?.trim() || nextEp.title}`, "textures/items/gendo_letter")
    .button(`⚡ Equip ${persona.name.split(" ")[0]}'s Plugsuit + Prog Knife`, persona.plugsuitIcon)
    .button(`🤖 Launch / Board ${persona.unitName.split(" ")[1] || "EVA"} NOW`, "textures/items/eva_ctrl_primary_strike")
    .button(`🎧 Play SDAT Cassette (Track ${ps.sdatTrack || 25})`, "textures/items/sdat_player")
    .button("📜 Episode Select (Ep. 01 – End of Eva)", "textures/items/nerv_field_guide")
    .button("👤 Switch Child (Shinji / Rei / Asuka)", "textures/items/sync_crystal")
    .button("👥 Rally Co-Op Squad & Deploy All 3 EVAs", "textures/items/eva_ctrl_radio_panel");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      playAnimeEpisode(player, nextEp.ep, spawnAngelFn);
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
      if (player.dimension) ensureSquadEvasReady(player.dimension, getWorldState(), [persona.unitId]);
      if (typeof boardEvaFn === "function") boardEvaFn(player);
      else playAnimeEpisode(player, Math.max(1, curEpNum), spawnAngelFn);
    } else if (res.selection === 3) {
      useSdatPlayer(player, ws.campaignClockTicks || 0);
    } else if (res.selection === 4) {
      const epForm = new ActionFormData()
        .title("§6╔ ANIME EPISODE SELECT (EP.00 – EoE) ╗")
        .body("§fChoose any iconic Neon Genesis Evangelion episode to play its cutscene, dialogue & Angel battle:");
      for (const e of ANIME_EPISODES) {
        epForm.button(`Ep.${String(e.ep).padStart(2, "0")}: ${e.title.replace(/^EPISODE \d+:\s*|^PROLOGUE:\s*/, "")}`, "textures/items/gendo_letter");
      }
      epForm.show(player).then(epRes => {
        if (epRes.canceled || epRes.selection === undefined) return;
        const chosen = ANIME_EPISODES[epRes.selection];
        if (chosen) playAnimeEpisode(player, chosen.ep, spawnAngelFn);
      }).catch(() => {});
    } else if (res.selection === 5) {
      const charForm = new ActionFormData()
        .title("§b╔ SELECT EVANGELION PILOT IDENTITY ╗")
        .body("§fChoose which Child you are playing as (auto-grants your matching 3D wearable Plugsuit!):")
        .button("Shinji Ikari — Third Child (EVA-01)", "textures/items/plugsuit_standard")
        .button("Rei Ayanami — First Child (EVA-00)", "textures/items/plugsuit_rei")
        .button("Asuka Langley Soryu — Second Child (EVA-02)", "textures/items/plugsuit_asuka");
      charForm.show(player).then(cRes => {
        if (cRes.canceled) return;
        const ids = ["shinji", "rei", "asuka"];
        if (ids[cRes.selection]) setPilotPersona(player, ids[cRes.selection], true);
      }).catch(() => {});
    } else if (res.selection === 6) {
      rallyCoopSquadToCentralDogma(player, true);
    }
  }).catch(() => {});
  return { episode: curEp.ep, persona: persona.id, squadSize: onlinePlayers.length };
}


/**
 * Story System — Acts 0-4, Playable Antarctica Prologue, Pre-Invasion Countdown,
 * 24 Side Quests, MAGI Research Tree, Spear of Longinus Sync Sacrifice (post-Angel 8),
 * SEELE Active Threat (Night Helicopter Patrols + Scenarios 1-23), & Configurable Lilith Route.
 */

import { world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SPEC } from "../data/specData.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState,
  assignLilithPilot,
  isLilithSoftlockFallbackAvailable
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
    subtitle: "Adam's Egg awakens. Fifteen years later, you wake near Tokyo-2..."
  });
  // Survival Act 1 builds the Custom Tokyo-2 / Volcano / Terminal Dogma world landmarks & hollow NERV HQ shell —
  // Survival players mine ores, craft & place their own NERV machines, EVA Assembly Core, EVAs & weapons!
  if (player && player.dimension) {
    buildNervHqAndTokyo2(player.dimension, player.location || { x: 0, y: 70, z: 0 }, { survivalMode: true });
  }
  for (const p of world.getAllPlayers()) {
    p.sendMessage("§b[ACT 1 — TOKYO-2 & NERV] §fNERV HQ, Tokyo-2 Towers, EVA Manufacturing Bay & Terminal Dogma are initializing nearby! Mine ores, craft EVA components, and assemble your first giant EVA at the Assembly Core!");
  }
  return true;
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
export function collectLilithSample(player, currentTick = 0) {
  const ws = getWorldState();
  const route = SPEC.lilithRoute;
  const defaultOk = ws.angelsDefeated.length >= route.default_route.required_angels_defeated
    && ws.unlockedResearch.includes(route.default_route.required_research);
  const customOk = ws.lilithCustomRouteUnlocked;

  if (!defaultOk && !customOk) {
    player.sendMessage("§c[TERMINAL DOGMA SEALED] §fDefeat 2 Angels and complete Level 4 Clearance research at MAGI (or unlock custom Lilith route).");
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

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

/**
 * MAGI Supercomputer Terminal Menu (@minecraft/server-ui ActionFormData)
 * Provides Research Tree, 24 Side Quests, Personnel Bond Records, SEELE Countdown,
 * Spear Sacrifice, and In-World Classified Archive Terminal (Bedrock parity!).
 */
export function openMagiTerminalMenu(player, openArchiveFn) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const seeleLine = ws.seeleCountdownVisible
    ? `SEELE Countdown: Scenario ${ws.seeleScenario} / 23`
    : "SEELE Countdown: [CLASSIFIED — Complete Scenario Analyst]";

  const form = new ActionFormData()
    .title("MAGI SUPERCOMPUTER TERMINAL")
    .body(
      `Act ${ws.act} | Tokyo-2 Integrity: ${ws.cityIntegrity}% | Angels Defeated: ${ws.angelsDefeated.length}/10\n` +
      `${seeleLine}\nResearch Unlocked: ${ws.unlockedResearch.length}/${SPEC.quests.research_tree.length} | Quests: ${ws.completedQuests.length}/24`
    )
    .button("Research Tree (Melchior / Balthasar / Casper)")
    .button("Active & Completed Quests (24 Missions)")
    .button("Personnel Bond Records")
    .button("Spear of Longinus — Sync Sacrifice")
    .button(ws.classifiedArchiveUnlocked ? "Classified Archive Reading Room [UNLOCKED]" : "Classified Archive [LOCKED — Beat True End]");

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

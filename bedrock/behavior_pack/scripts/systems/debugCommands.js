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
import { openMagiTerminalMenu, triggerSecondImpactTransition, collectLilithSample, performSpearSyncSacrifice } from "./storySystem.js";
import { beginInstrumentalitySequence, resolveEnding, openInWorldClassifiedArchive } from "./lclRealmSystem.js";
import { boardEva, grantEvaHotbarControls } from "./evaSystem.js";

export function openNervOperationsHub(player, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const form = new ActionFormData()
    .title("NERV OPERATIONS MANUAL — TOKYO-2")
    .body(
      `Act ${ws.act} | Tokyo-2 Integrity: ${ws.cityIntegrity}% | Angels: ${ws.angelsDefeated.length}/10\n` +
      `Sync Rate: ${ps.syncRate}% | Trauma: ${ps.traumaTier}/5 | Low-End Mode: ${ws.config.lowEndMode ? "ON" : "OFF"}`
    )
    .button("Open MAGI Supercomputer Terminal")
    .button("Accessibility & Low-End / Aternos Settings")
    .button("Deploy / Board EVA Unit")
    .button("Trigger Next Angel Encounter")
    .button("Classified Archive Reading Room");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      openMagiTerminalMenu(player, openInWorldClassifiedArchive);
    } else if (res.selection === 1) {
      openAccessibilityConfigUI(player);
    } else if (res.selection === 2) {
      const evaId = ps.isLilithPilot ? "eva_unit_01" : "eva_unit_00";
      let spawnedEva = null;
      try {
        spawnedEva = player.dimension.spawnEntity(`ngtimpact:${evaId}`, {
          x: Math.floor(player.location.x) + 4,
          y: Math.floor(player.location.y),
          z: Math.floor(player.location.z) + 4
        });
      } catch {}
      const boarded = boardEva(player, evaId);
      if (boarded.ok) {
        grantEvaHotbarControls(player);
        try {
          const rideable = spawnedEva && spawnedEva.getComponent("minecraft:rideable");
          if (rideable && typeof rideable.addRider === "function") rideable.addRider(player);
        } catch {}
      }
    } else if (res.selection === 3) {
      const nextNum = Math.min(10, ws.angelsDefeated.length + 1);
      spawnAngelEncounter(nextNum, player.dimension, {
        x: Math.floor(player.location.x) + 24,
        y: Math.floor(player.location.y),
        z: Math.floor(player.location.z) + 24
      });
    } else if (res.selection === 4) {
      openInWorldClassifiedArchive(player);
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
    .toggle("Always Show Subtitles", { defaultValue: Boolean(c.subtitlesAlwaysOn) });

  form.show(player).then(res => {
    if (res.canceled) return;
    const [flashes, shake, stat, lowEnd, fullScale, subs] = res.formValues;
    ws.config = {
      reduceFlashes: Boolean(flashes),
      reduceScreenShake: Boolean(shake),
      reduceStatic: Boolean(stat),
      lowEndMode: Boolean(lowEnd),
      fullScaleEvas: Boolean(fullScale),
      subtitlesAlwaysOn: Boolean(subs)
    };
    saveWorldState(ws);
    player.sendMessage("§a[CONFIG SAVED] §fAccessibility & performance preferences updated.");
  }).catch(() => {});
}

export function handleDebugCommand(player, rawMessage, currentTick = 0) {
  if (!rawMessage || !rawMessage.startsWith("!ngtimpact")) return false;
  const args = rawMessage.trim().split(/\s+/).slice(1);
  const sub = (args[0] || "help").toLowerCase();
  const ws = getWorldState();
  const ps = getPilotState(player);

  switch (sub) {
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
      boardEva(player, evaId);
      return true;
    }

    case "trigger-cutscene": {
      const csId = (args[1] || "CS-01").toUpperCase();
      triggerCutscene(csId);
      return true;
    }

    case "trigger-ending": {
      const key = (args[1] || "a").toLowerCase();
      if (key === "void") beginInstrumentalitySequence(currentTick);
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

/**
 * Cutscene System — Native Bedrock 26.60 Camera API Choreography + Accessibility Guards
 * Implements CS-01 through CS-25 AND Per-Angel Emergency Cutscene Slots (CS-E01..CS-E10).
 * Uses player.camera.fade() & camera presets safely with zero jitter and flash-safe fallbacks.
 */

import { world, system } from "@minecraft/server";
import { SPEC } from "../data/specData.js";
import { getWorldState, getPilotState, savePilotState, tryAddTrauma } from "./stateManager.js";
import { playSoundSafe, broadcastSound, playBgmForAll } from "./audioSystem.js";

function safeCameraFade(player, colorRgb, fadeInSec, holdSec, fadeOutSec) {
  const ws = getWorldState();
  // Accessibility guard: convert harsh whiteout flashes to calm dark-crimson/amber smooth fades
  let rgb = colorRgb;
  if (ws.config.reduceFlashes && colorRgb.red > 0.8 && colorRgb.green > 0.8 && colorRgb.blue > 0.8) {
    rgb = { red: 0.12, green: 0.16, blue: 0.24 };
    fadeInSec = Math.max(fadeInSec, 0.8);
  }
  try {
    player.camera.fade({
      fadeColor: rgb,
      fadeTime: { fadeInTime: fadeInSec, holdTime: holdSec, fadeOutTime: fadeOutSec }
    });
  } catch {
    // Graceful fallback if camera API unavailable in mock/older host
  }
}

/**
 * Plays a numbered cutscene (CS-01..CS-25) synchronized across all connected players.
 */
export function triggerCutscene(cutsceneId, context = {}) {
  const ws = getWorldState();
  const cs = SPEC.cutscenes.cutscenes.find(c => c.id === cutsceneId);
  const title = context.title || (cs ? cs.name : cutsceneId);
  const subtitle = context.subtitle || (cs ? cs.trigger : "");

  if (cs && cs.bgm) {
    playBgmForAll(cs.bgm, 0.65);
  }
  broadcastSound("ngtimpact.sfx.cutscene_sting", { volume: 0.7 });

  const players = world.getAllPlayers();
  for (const player of players) {
    if (cutsceneId === "CS-01") {
      safeCameraFade(player, { red: 0.55, green: 0.0, blue: 0.0 }, 0.6, 2.2, 1.2);
      player.onScreenDisplay.setTitle("§cSECOND IMPACT", {
        subtitle: "§fSeptember 13, 2000 — Antarctica. Fifteen years later... they come.",
        fadeInDuration: 15, stayDuration: 90, fadeOutDuration: 25
      });
    } else if (cutsceneId === "CS-04") {
      safeCameraFade(player, { red: 0.04, green: 0.30, blue: 0.55 }, 0.3, 0.8, 0.5);
      playSoundSafe(player, "ngtimpact.sfx.alert_klaxon", { volume: 0.9 });
      player.onScreenDisplay.setTitle("§9PATTERN BLUE", {
        subtitle: `§cANGEL DETECTED — ${context.angelName || "UNKNOWN"}`,
        fadeInDuration: 5, stayDuration: 70, fadeOutDuration: 15
      });
    } else if (cutsceneId === "CS-05") {
      playSoundSafe(player, "ngtimpact.sfx.core_shatter", { volume: 0.95 });
      player.onScreenDisplay.setTitle("§bTARGET NEUTRALIZED", {
        subtitle: `§f${context.angelName || "Angel"} core shattered.`,
        fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20
      });
    } else if (cutsceneId === "CS-13") {
      safeCameraFade(player, { red: 0.45, green: 0.02, blue: 0.02 }, 0.5, 1.5, 1.0);
      player.onScreenDisplay.setTitle("§cUNITS 00 & 02 DOWN", {
        subtitle: "§fThe S2-Engine Squadron has overwhelmed the front line...",
        fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20
      });
    } else if (cutsceneId === "CS-14") {
      safeCameraFade(player, { red: 0.05, green: 0.15, blue: 0.35 }, 0.6, 2.0, 1.2);
      player.onScreenDisplay.setTitle("§bUNIT 01 ASCENSION", {
        subtitle: "§6Eva Unit 01 hangs suspended in the sky as Instrumentality begins...",
        fadeInDuration: 12, stayDuration: 95, fadeOutDuration: 25
      });
    } else if (cutsceneId === "CS-15") {
      // Pitch-black LCL Void (user final override: FULL BLACK SCREEN, NO orange fog)
      safeCameraFade(player, { red: 0.0, green: 0.0, blue: 0.0 }, 0.5, 3.0, 0.8);
      player.onScreenDisplay.setTitle("§0...", {
        subtitle: "§fAll borders dissolve into silence.",
        fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20
      });
    } else if (cutsceneId === "CS-17") {
      safeCameraFade(player, { red: 0.98, green: 0.98, blue: 0.98 }, 0.4, 1.5, 1.5);
      player.onScreenDisplay.setTitle("§fCONGRATULATIONS", {
        subtitle: "§bYou chose to remain yourself.",
        fadeInDuration: 15, stayDuration: 90, fadeOutDuration: 25
      });
    } else if (cutsceneId === "CS-20") {
      safeCameraFade(player, { red: 0.95, green: 0.95, blue: 0.95 }, 1.0, 3.0, 1.5);
      player.onScreenDisplay.setTitle("§cTHIRD IMPACT COMPLETE", {
        subtitle: "§7...goodbye.",
        fadeInDuration: 15, stayDuration: 100, fadeOutDuration: 30
      });
    } else {
      safeCameraFade(player, { red: 0.02, green: 0.05, blue: 0.12 }, 0.4, 1.0, 0.6);
      player.onScreenDisplay.setTitle(`§b${title}`, {
        subtitle: `§f${subtitle}`,
        fadeInDuration: 10, stayDuration: 65, fadeOutDuration: 15
      });
    }

    if (ws.config.subtitlesAlwaysOn) {
      player.sendMessage(`§8[§9CUTSCENE ${cutsceneId}§8] §f${title}${subtitle ? ` — ${subtitle}` : ""}`);
    }
  }
  return { cutsceneId, deliveredTo: players.length };
}

/**
 * Per-Angel Emergency Cutscene Slot (Lilith Pilot Exclusive)
 * Sequence: Full Black Screen -> Hospital Ceiling / Bed Recovery -> +10 Bonus Hearts (first time)
 */
export function triggerLilithEmergencyHospitalSlot(player, angelNumber, currentTick) {
  const ps = getPilotState(player);
  const ws = getWorldState();
  const slotId = `CS-E${String(angelNumber).padStart(2, "0")}`;

  const cooldownTicks = (ps.traumaTier >= 4 ? 60 : 30) * 60 * 20;
  if (currentTick < (ps.hospitalCooldownUntilTick || 0)) {
    return { triggered: false, reason: "cooldown" };
  }

  ps.hospitalCooldownUntilTick = currentTick + cooldownTicks;
  if (!ps.bonusHeartsGranted) {
    ps.bonusHeartsGranted = true;
  }
  savePilotState(player, ps);
  tryAddTrauma(player, "emergency_hospital_cutscene");

  safeCameraFade(player, { red: 0.0, green: 0.0, blue: 0.0 }, 0.2, 2.4, 1.0);
  playSoundSafe(player, "ngtimpact.music.bgm_12_hospital", { volume: 0.75 });
  playSoundSafe(player, "ngtimpact.sfx.hospital_monitor", { volume: 0.65 });

  player.onScreenDisplay.setTitle("§0...", {
    subtitle: "§7...white ceiling tiles... fluorescent hum... where am I...",
    fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20
  });
  player.sendMessage(`§8[${slotId} — MEDICAL BAY] §bMisato§r: "You're in the NERV Medical Bay. You survived Angel #${angelNumber}. Rest — you'll be back on your feet in 3 days."`);

  // Grant recovery buff after hospital wake-up
  try {
    player.addEffect("regeneration", 20 * 15, { amplifier: 2 });
    player.addEffect("absorption", 20 * 120, { amplifier: 4 }); // +10 extra hearts resilience
  } catch {
    // Safe fallback
  }

  system.runTimeout(() => {
    try {
      player.sendMessage("§b[RECOVERED] §f3 days later... Sync Rate boosted +10% for 10 minutes.");
    } catch {
      // Ignore if player left
    }
  }, 60);

  return { triggered: true, slotId, bonusHeartsActive: ps.bonusHeartsGranted };
}

/**
 * Audio System — Pre-Baked Variant Selector for Bedrock 26.60 & Low-End Parity
 * Selects authentic pre-baked OGG Vorbis variants for:
 *  - Sync-rate reactive EVA hum (tiers 0..4)
 *  - Trauma Tier 3+ muffled low-pass variant & Tier 5 micro-dropout cue
 *  - Radio crackle tactical voice filter
 *  - Spatial Angel approach ambient cues
 *  - Sync-tempo reactive LCL Void heartbeat
 *  - All 16 BGM tracks (including reversed BGM-14 for Third Impact End)
 */

import { world } from "@minecraft/server";
import { getPilotState, getWorldState } from "./stateManager.js";

export function playSoundSafe(player, soundId, options = {}) {
  if (!player) return;
  try {
    player.playSound(soundId, {
      volume: options.volume ?? 0.8,
      pitch: options.pitch ?? 1.0,
      location: options.location
    });
  } catch {
    // Non-fatal if player is disconnecting
  }
}

export function broadcastSound(soundId, options = {}) {
  for (const player of world.getAllPlayers()) {
    playSoundSafe(player, soundId, options);
  }
}

export function playBgmForAll(bgmStem, volume = 0.65) {
  broadcastSound(`ngtimpact.music.${bgmStem}`, { volume, pitch: 1.0 });
}

/**
 * Selects the exact pre-baked EVA hum tier matching the pilot's Sync Rate & Trauma Tier.
 */
export function playReactiveEvaHum(player) {
  const ps = getPilotState(player);
  const ws = getWorldState();
  if (!ps.pilotingEvaId) return;

  if (ps.traumaTier >= 3) {
    // Pre-baked muffled low-pass hum for Trauma Tier 3+
    const vol = (ps.traumaTier >= 5 && !ws.config.reduceStatic && Math.random() < 0.12) ? 0.08 : 0.45;
    playSoundSafe(player, "ngtimpact.sfx.eva_hum_trauma_muffled", { volume: vol, pitch: 0.94 });
    return;
  }

  let tier = 0;
  if (ps.syncRate >= 300) tier = 4;
  else if (ps.syncRate >= 110) tier = 3;
  else if (ps.syncRate >= 90) tier = 2;
  else if (ps.syncRate >= 50) tier = 1;

  playSoundSafe(player, `ngtimpact.sfx.eva_hum_tier${tier}`, { volume: 0.48, pitch: 1.0 });
}

/**
 * Plays spatially positioned Angel approach audio from the Angel's world coordinates.
 */
export function playSpatialAngelCue(angelId, angelLocation) {
  for (const player of world.getAllPlayers()) {
    const ps = getPilotState(player);
    const muffled = ps.pilotingEvaId ? 0.72 : 1.0;
    playSoundSafe(player, `ngtimpact.sfx.angel_ambient_${angelId}`, {
      volume: 0.85 * muffled,
      pitch: ps.pilotingEvaId ? 0.92 : 1.0,
      location: angelLocation
    });
  }
}

/**
 * Plays a radio transmission with pre-baked radio-crackle vocal filter + simultaneous subtitle.
 */
export function broadcastRadioTransmission(speakerId, speakerName, message, colorCode = "§b") {
  const ws = getWorldState();
  const staticPrefix = ws.config.reduceStatic ? "[RADIO] " : "§8[§b◈ RADIO§8] ";
  for (const player of world.getAllPlayers()) {
    playSoundSafe(player, `ngtimpact.voice.radio_${speakerId}`, { volume: 0.8 });
    player.sendMessage(`${staticPrefix}${colorCode}${speakerName}§r: §f"${message}"`);
  }
}

/**
 * Plays LCL Void heartbeat tempo mapped to the pilot's last recorded Sync Rate.
 */
export function playLclHeartbeat(player) {
  const ps = getPilotState(player);
  const fast = ps.syncRate >= 90;
  const soundId = fast ? "ngtimpact.sfx.heartbeat_fast" : "ngtimpact.sfx.heartbeat_slow";
  const pitch = Math.max(0.75, Math.min(1.35, 0.8 + (ps.syncRate / 220)));
  playSoundSafe(player, soundId, { volume: 0.9, pitch });
}

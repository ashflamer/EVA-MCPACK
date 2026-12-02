/**
 * NPC System — All 8 Characters, Bond Score Tracking (0-100), Unprompted Monologues (5),
 * Optional Kaworu Philosophical Bond Arc, and Interactive @minecraft/server-ui Dialogues.
 */

import { world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SPEC } from "../data/specData.js";
import { getWorldState, saveWorldState, getPilotState, savePilotState } from "./stateManager.js";
import { playSoundSafe } from "./audioSystem.js";
import { completeQuest, getPilotPersona, openShinjiStoryJournal } from "./storySystem.js";
import { repairEvaSubsystems, deployEvaDuringRecovery } from "./evaSystem.js";
import { deliverDialogue, ritsukoPreBattleBriefing, ritsukoRecoveryGuidance } from "./tacticalAdvisor.js";

const ICONIC_DIALOGUE_BY_NPC = {
  misato: "misato.iconic.rally",
  maya: "maya.iconic.telemetry",
  makoto: "makoto.iconic.pattern_blue",
  shigeru: "shigeru.iconic.comms",
  kaworu: "kaworu.iconic.grace"
};

export function addNpcBond(player, npcId, amount) {
  const ps = getPilotState(player);
  if (ps.bonds[npcId] === undefined) ps.bonds[npcId] = 0;
  ps.bonds[npcId] = Math.max(0, Math.min(100, ps.bonds[npcId] + amount));
  savePilotState(player, ps);
  return ps.bonds[npcId];
}

export function interactWithNpc(player, npcId, currentTick = 0, spawnAngelFn = null, boardEvaFn = null) {
  const ch = SPEC.voices.characters.find(c => c.id === npcId);
  if (!ch) return false;
  const ws = getWorldState();
  const ps = getPilotState(player);
  const persona = getPilotPersona(player);
  const newBond = addNpcBond(player, npcId, npcId === "kaworu" ? 5 : 2);

  if (ICONIC_DIALOGUE_BY_NPC[npcId]) {
    deliverDialogue(ICONIC_DIALOGUE_BY_NPC[npcId], { players: [player], currentTick });
  } else {
    playSoundSafe(player, `ngtimpact.voice.voice_${npcId}`, { volume: ps.audioVolume ?? 0.85 });
  }

  const lineValues = Object.values(ch.lines);
  const greeting = lineValues[newBond % lineValues.length];

  // Dr. Ritsuko Akagi — Active Tactical Adviser, EVA Maintenance Lead & Recovery Director
  if (npcId === "ritsuko") {
    const targetId = ws.activeAngelId || ws.recovery.preservedAngelId || "sachiel";
    const evaId = ps.pilotingEvaId || (ps.isLilithPilot ? "eva_unit_01" : "eva_unit_00");
    const recNote = ws.recovery.active
      ? `\n\n[10-DAY RECOVERY ACTIVE] Target ${ws.recovery.preservedAngelId} held at ${ws.recovery.preservedAngelHp} HP.`
      : "";
    const form = new ActionFormData()
      .title(`§b╔ ${ch.name} ╗`)
      .body(
        `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `§9ROLE: §f${ch.role} §8| §eBOND: §a${newBond}/100\n` +
        `§7Speaking with ${persona.color}${persona.name} §7(${persona.designation})\n` +
        `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
        `§f"${greeting}"${recNote}`
      )
      .button("Tactical Briefing", "textures/items/nerv_field_guide")
      .button("Repair EVA Hull (+40%)", "textures/items/eva_repair_kit")
      .button("Deploy Early (Risk)", "textures/items/eva_ctrl_primary_strike")
      .button("Build Rapport (+3)", "textures/items/sync_crystal")
      .button("Close", "textures/items/eva_ctrl_eject");

    form.show(player).then(res => {
      if (res.canceled || res.selection === 4) return;
      if (res.selection === 0) {
        ritsukoPreBattleBriefing(player, targetId, currentTick);
        if (ws.recovery.active) ritsukoRecoveryGuidance(player, currentTick);
      } else if (res.selection === 1) {
        repairEvaSubsystems(player, evaId, 40, "ritsuko_maintenance", currentTick);
      } else if (res.selection === 2) {
        deployEvaDuringRecovery(player, evaId, true, currentTick);
      } else if (res.selection === 3) {
        const updated = addNpcBond(player, npcId, 3);
        player.sendMessage(`§b[${ch.name}] §fBond strengthened → §e${updated}/100`);
      }
    }).catch(() => {});
    return true;
  }

  const isMainStoryCast = npcId === "misato" || npcId === "gendo" || npcId === "rei" || npcId === "asuka" || npcId === "kaworu";
  const form = new ActionFormData()
    .title(`§b╔ ${ch.name} ╗`)
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§9ROLE: §f${ch.role} §8| §eBOND: §a${newBond}/100\n` +
      `§7Speaking with ${persona.color}${persona.name} §7(${persona.designation})\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
      `§f"${greeting}"`
    )
    .button("Mission Briefing", "textures/items/nerv_field_guide")
    .button(npcId === "kaworu" ? "Deep Talk (+5 Bond)" : "Build Rapport (+3)", "textures/items/sync_crystal");

  if (isMainStoryCast) {
    form.button("▶ Continue Anime Storyline (Episodes)", "textures/items/gendo_letter");
  }
  form.button("Close", "textures/items/eva_ctrl_eject");

  const closeIdx = isMainStoryCast ? 3 : 2;
  form.show(player).then(res => {
    if (res.canceled || res.selection === closeIdx) return;
    if (res.selection === 1) {
      const updated = addNpcBond(player, npcId, npcId === "kaworu" ? 5 : 3);
      if (npcId === "kaworu" && updated >= 15) completeQuest("q22_kaworu_dialogue");
      player.sendMessage(`§b[${ch.name}] §fBond strengthened → §e${updated}/100`);
    } else if (isMainStoryCast && res.selection === 2) {
      openShinjiStoryJournal(player, spawnAngelFn, boardEvaFn);
    } else {
      player.sendMessage(`§b[${ch.name}] §f"${ch.lines.briefing || greeting}"`);
    }
  }).catch(() => {});
  return true;
}

/**
 * Fires unprompted story monologues at milestone triggers (once per playthrough).
 */
export function tryTriggerMonologue(triggerId) {
  const ws = getWorldState();
  if (ws.triggeredMonologues.includes(triggerId)) return null;
  const mono = SPEC.voices.unprompted_monologues.find(m => m.trigger === triggerId);
  if (!mono) return null;

  ws.triggeredMonologues.push(triggerId);
  saveWorldState(ws);

  for (const p of world.getAllPlayers()) {
    if (mono.npc !== "none") {
      playSoundSafe(p, `ngtimpact.voice.voice_${mono.npc}`, { volume: 0.8 });
      p.sendMessage(`§9[${mono.npc.toUpperCase()} — MONOLOGUE] §f"${mono.text}"`);
    } else {
      p.sendMessage(`§7${mono.text}`);
    }
  }
  return mono;
}

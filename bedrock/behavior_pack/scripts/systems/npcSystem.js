/**
 * NPC System — All 8 Characters, Bond Score Tracking (0-100), Unprompted Monologues (5),
 * Optional Kaworu Philosophical Bond Arc, and Interactive @minecraft/server-ui Dialogues.
 */

import { world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SPEC } from "../data/specData.js";
import { getWorldState, saveWorldState, getPilotState, savePilotState } from "./stateManager.js";
import { playSoundSafe } from "./audioSystem.js";
import { completeQuest } from "./storySystem.js";

export function addNpcBond(player, npcId, amount) {
  const ps = getPilotState(player);
  if (ps.bonds[npcId] === undefined) ps.bonds[npcId] = 0;
  ps.bonds[npcId] = Math.max(0, Math.min(100, ps.bonds[npcId] + amount));
  savePilotState(player, ps);
  return ps.bonds[npcId];
}

export function interactWithNpc(player, npcId) {
  const ch = SPEC.voices.characters.find(c => c.id === npcId);
  if (!ch) return false;
  const newBond = addNpcBond(player, npcId, npcId === "kaworu" ? 5 : 2);
  playSoundSafe(player, `ngtimpact.voice.voice_${npcId}`, { volume: 0.85 });

  const lineValues = Object.values(ch.lines);
  const greeting = lineValues[newBond % lineValues.length];

  const form = new ActionFormData()
    .title(`${ch.name} — ${ch.role}`)
    .body(`"${greeting}"\n\nBond Score: ${newBond}/100`)
    .button("Discuss Current Mission")
    .button(npcId === "kaworu" ? "Engage Philosophical Dialogue (+5 Bond)" : "Check In / Build Rapport (+3 Bond)")
    .button("Close");

  form.show(player).then(res => {
    if (res.canceled || res.selection === 2) return;
    if (res.selection === 1) {
      const updated = addNpcBond(player, npcId, npcId === "kaworu" ? 5 : 3);
      if (npcId === "kaworu" && updated >= 15) completeQuest("q22_kaworu_dialogue");
      player.sendMessage(`§b[${ch.name}] §fBond strengthened → §e${updated}/100`);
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

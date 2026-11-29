/**
 * Tactical Advisor — Deterministic 13-Factor Combat Readiness & Win Probability Engine
 * + Dr. Ritsuko Akagi Tactical/Scientific Voice & Synchronized Priority Subtitle System.
 * Extends audioSystem.js & stateManager.js (zero duplicate audio/state systems).
 */

import { world } from "@minecraft/server";
import { SPEC } from "../data/specData.js";
import {
  getWorldState,
  getPilotState,
  savePilotState,
  getEvaCondition,
  TICKS_PER_CAMPAIGN_DAY
} from "./stateManager.js";
import { playSoundSafe } from "./audioSystem.js";

const dialogueCooldownUntilTick = new Map();
const activeSubtitleByPlayer = new Map(); // playerId -> { priority, expiresTick, channel, speaker, text, dialogueId }
const deliveryHistory = []; // Observable ring buffer for diagnostics & automated verification

export function resetAdvisorRuntime() {
  dialogueCooldownUntilTick.clear();
  activeSubtitleByPlayer.clear();
  deliveryHistory.length = 0;
}

export function getAdvisorDeliveryHistory() {
  return deliveryHistory;
}

export function getActiveSubtitleForPlayer(playerId, currentTick = 0) {
  const active = activeSubtitleByPlayer.get(playerId);
  if (!active || currentTick > active.expiresTick) {
    activeSubtitleByPlayer.delete(playerId);
    return null;
  }
  return active;
}

export function getDialogueEntry(dialogueId) {
  const reg = SPEC.recovery?.dialogue_registry || [];
  return reg.find(d => d.id === dialogueId) || null;
}

export function getAngelIntel(angelId) {
  const map = SPEC.recovery?.angel_intelligence || {};
  return map[angelId] || null;
}

/**
 * Delivers a synchronized voice clip + priority-managed subtitle to target players.
 * Enforces cooldowns, priority preemption, player audioVolume/subtitlesEnabled, and zero reconnect replay spam.
 */
export function deliverDialogue(dialogueId, options = {}) {
  const entry = getDialogueEntry(dialogueId);
  if (!entry) return { delivered: false, reason: "unknown_dialogue_id" };

  const currentTick = options.currentTick ?? 0;
  const force = Boolean(options.force);
  const cdKey = options.scopeKey ? `${dialogueId}:${options.scopeKey}` : dialogueId;
  const cdUntil = dialogueCooldownUntilTick.get(cdKey) || 0;
  if (!force && currentTick > 0 && currentTick < cdUntil) {
    return { delivered: false, reason: "cooldown" };
  }

  const ws = getWorldState();
  const targets = options.players || world.getAllPlayers();
  const subtitleText = options.customSubtitle || entry.subtitle;
  const deliveredTo = [];

  for (const player of targets) {
    if (!player) continue;
    const ps = getPilotState(player);

    // Avoid replaying one-shot historical lines on reconnect unless explicitly requested
    if (options.oncePerPlayer && Array.isArray(ps.seenDialogueIds) && ps.seenDialogueIds.includes(dialogueId)) {
      continue;
    }

    // Priority check against currently displayed subtitle so lower-priority chatter never hides critical alerts
    const currentSub = getActiveSubtitleForPlayer(player.id, currentTick);
    if (currentSub && currentSub.priority > entry.priority && !force) {
      continue;
    }

    // Play synchronized character-matched OGG clip respecting player volume setting
    const vol = Math.max(0, Math.min(1, ps.audioVolume ?? 0.85));
    if (vol > 0.01) {
      playSoundSafe(player, entry.sound_id, { volume: vol, pitch: 1.0 });
    }

    // Subtitle delivery respecting player subtitlesEnabled + global config
    const showSubs = ps.subtitlesEnabled !== false && ws.config.subtitlesAlwaysOn !== false;
    const subRecord = {
      dialogueId: entry.id,
      soundId: entry.sound_id,
      channel: entry.channel,
      priority: entry.priority,
      speaker: entry.speaker_name,
      text: subtitleText,
      shownAtTick: currentTick,
      expiresTick: currentTick + (entry.duration_ticks || 100)
    };
    if (showSubs) {
      activeSubtitleByPlayer.set(player.id, subRecord);
      const badge =
        entry.channel === "CRITICAL_ALERT" ? "§c[ALERT]" :
        entry.channel === "RITSUKO_TACTICAL" ? "§b[RITSUKO]" :
        entry.channel === "MISSION_UPDATE" ? "§e[MISSION]" : "§7[COMMS]";
      player.sendMessage(`${badge} §f${entry.speaker_name}: §7"${subtitleText}"`);
    }

    if (!Array.isArray(ps.seenDialogueIds)) ps.seenDialogueIds = [];
    if (!ps.seenDialogueIds.includes(dialogueId)) {
      ps.seenDialogueIds.push(dialogueId);
      if (ps.seenDialogueIds.length > 48) ps.seenDialogueIds = ps.seenDialogueIds.slice(-48);
      savePilotState(player, ps);
    }

    deliveredTo.push(player.id);
    deliveryHistory.push({
      dialogueId: entry.id,
      soundId: entry.sound_id,
      playerId: player.id,
      channel: entry.channel,
      priority: entry.priority,
      subtitleShown: showSubs,
      volume: vol,
      text: subtitleText,
      tick: currentTick
    });
    if (deliveryHistory.length > 100) deliveryHistory.shift();
  }

  if (deliveredTo.length > 0) {
    dialogueCooldownUntilTick.set(cdKey, currentTick + (entry.cooldown_ticks || 160));
  }
  return { delivered: deliveredTo.length > 0, dialogueId: entry.id, soundId: entry.sound_id, deliveredTo, channel: entry.channel, priority: entry.priority };
}

/**
 * Deterministic, Explainable 13-Factor Combat Readiness & Win Probability Estimate (5% - 95%).
 * Never guarantees 0% or 100%; every point change is traceable to a named tactical factor.
 */
export function computeCombatReadiness(ctx = {}) {
  const ws = getWorldState();
  const pilots = ctx.players || world.getAllPlayers();
  const primaryPilot = ctx.player || pilots[0] || null;
  const ps = primaryPilot ? getPilotState(primaryPilot) : null;

  const evaId = ctx.evaId || ps?.pilotingEvaId || (ps?.isLilithPilot ? "eva_unit_01" : "eva_unit_00");
  const cond = ctx.evaCondition || getEvaCondition(evaId);
  const angelId = ctx.angelId || ws.activeAngelId || ws.recovery?.preservedAngelId || "sachiel";
  const angelSpec = SPEC.angels.angels.find(a => a.id === angelId) || SPEC.angels.angels[0];
  const intel = getAngelIntel(angelId);

  const weapon = ctx.weapon || ps?.equippedWeapon || "progressive_knife";
  const syncRate = ctx.syncRate ?? ps?.syncRate ?? 45;
  const traumaTier = ctx.traumaTier ?? ps?.traumaTier ?? 0;
  const umbilicalConnected = ctx.umbilicalConnected ?? ps?.umbilicalConnected ?? true;
  const strategy = ctx.strategy || ps?.chosenStrategy || "balanced";
  const positioning = ctx.positioning || "optimal"; // optimal | exposed | elevated | underwater
  const flankingActive = Boolean(ctx.flankingActive ?? (strategy === "flank" || pilots.length >= 2));
  const angelHpRatio = ctx.angelHpRatio ?? (
    ws.activeEncounterSync && ws.activeEncounterSync.maxHp > 0
      ? ws.activeEncounterSync.hp / ws.activeEncounterSync.maxHp
      : (ws.recovery?.active && ws.recovery.preservedAngelMaxHp > 0
        ? ws.recovery.preservedAngelHp / ws.recovery.preservedAngelMaxHp
        : 1.0)
  );

  let score = 50.0;
  const factors = [];
  const recommendations = [];

  // 1. EVA 6-Subsystem Condition & Damage (-24 to +12)
  const avgIntegrity = (cond.structural + cond.legs + cond.arms + cond.weapons + cond.energy + cond.syncInstability) / 6.0;
  const condDelta = Math.round(((avgIntegrity - 70) / 30) * 12);
  score += Math.max(-24, Math.min(12, condDelta));
  factors.push({ key: "eva_condition", delta: Math.max(-24, Math.min(12, condDelta)), detail: `EVA avg subsystem integrity ${Math.round(avgIntegrity)}% (struct:${Math.round(cond.structural)}%, legs:${Math.round(cond.legs)}%, arms:${Math.round(cond.arms)}%)` });
  if (avgIntegrity < 75) recommendations.push(`Repair ${evaId} at Maintenance Bay or use EVA Repair Kits (currently ${Math.round(avgIntegrity)}%).`);

  // 2. Weapon Effectiveness vs Target Weakness (-8 to +12)
  const recWeapons = intel?.recommended_weapons || ["progressive_knife"];
  let weaponDelta = recWeapons.includes(weapon) ? 10 : (weapon === "spear_of_longinus" ? 12 : -6);
  if (cond.weapons < 60) weaponDelta -= 4;
  score += weaponDelta;
  factors.push({ key: "weapon_effectiveness", delta: weaponDelta, detail: `Equipped ${weapon} vs ${angelSpec.name} (recommended: ${recWeapons.join(", ")})` });
  if (!recWeapons.includes(weapon)) recommendations.push(`Switch weapon to ${recWeapons[0]} for optimal penetration against ${angelSpec.name}.`);

  // 3. Available Energy & Umbilical Power (-10 to +6)
  const energyDelta = (umbilicalConnected ? 5 : -6) + Math.round(((cond.energy - 70) / 30) * 4);
  score += Math.max(-10, Math.min(6, energyDelta));
  factors.push({ key: "available_energy", delta: Math.max(-10, Math.min(6, energyDelta)), detail: `${umbilicalConnected ? "Umbilical linked" : "Internal battery only"} | Energy bus ${Math.round(cond.energy)}%` });
  if (!umbilicalConnected) recommendations.push("Reconnect Umbilical Cable before engaging to prevent battery depletion.");

  // 4. Synchronization Rate (-10 to +10)
  const syncDelta = Math.max(-10, Math.min(10, Math.round((syncRate - 50) / 6)));
  score += syncDelta;
  factors.push({ key: "synchronization", delta: syncDelta, detail: `Pilot Sync Rate ${syncRate}% (stability ${Math.round(cond.syncInstability)}%)` });
  if (syncRate < 45) recommendations.push("Run LCL Tank Sync Calibration to lift neural sync above 50%.");

  // 5. Team Composition & Active Pilots (-6 to +10)
  const activeCount = Math.max(1, ctx.teamCount ?? pilots.length);
  const teamDelta = activeCount >= 3 ? 10 : (activeCount === 2 ? 5 : (angelSpec.is_hard_tier ? -5 : 0));
  score += teamDelta;
  factors.push({ key: "team_composition", delta: teamDelta, detail: `${activeCount} participating pilot(s) vs ${angelSpec.difficulty} threat` });

  // 6. Pilot Condition & Trauma (-8 to +2)
  const pilotDelta = traumaTier >= 4 ? -8 : (traumaTier >= 2 ? -4 : 2);
  score += pilotDelta;
  factors.push({ key: "pilot_condition", delta: pilotDelta, detail: `Pilot Trauma Tier ${traumaTier}/5` });

  // 7. Positioning (-6 to +6)
  const posMap = { optimal: 5, elevated: 6, exposed: -6, underwater: -5 };
  const posDelta = posMap[positioning] ?? 0;
  score += posDelta;
  factors.push({ key: "positioning", delta: posDelta, detail: `Battlefield position: ${positioning}` });

  // 8. Movement & Dodging (Leg Actuators) (-8 to +5)
  const mobDelta = Math.round(((cond.legs - 65) / 35) * 6);
  score += Math.max(-8, Math.min(5, mobDelta));
  factors.push({ key: "mobility_dodge", delta: Math.max(-8, Math.min(5, mobDelta)), detail: `Leg mobility & dodge rating ${Math.round(cond.legs)}%` });

  // 9. Flanking & Coordination (-3 to +6)
  const flankDelta = flankingActive ? 6 : -2;
  score += flankDelta;
  factors.push({ key: "flanking_coordination", delta: flankDelta, detail: flankingActive ? "Coordinated flanking vectors active" : "Frontal engagement only" });

  // 10. Target Remaining Health & State (-4 to +16)
  const hpBonus = Math.round((1.0 - Math.max(0.05, Math.min(1.0, angelHpRatio))) * 16);
  score += hpBonus;
  factors.push({ key: "target_health", delta: hpBonus, detail: `${angelSpec.name} remaining HP: ${Math.round(angelHpRatio * 100)}%` });

  // 11. Target Weaknesses & Adaptation Phase (-8 to +4)
  const adaptDelta = angelSpec.learning_role === "adapt" ? -5 : 3;
  const hardPen = angelSpec.is_hard_tier ? -3 : 0;
  score += adaptDelta + hardPen;
  factors.push({ key: "target_adaptation", delta: adaptDelta + hardPen, detail: `${angelSpec.learning_role === "adapt" ? "Adaptive target reading pilot habits" : "Observation-phase target"} (${intel?.classification || angelSpec.designation})` });

  // 12. Battlefield Conditions (-8 to +6)
  let envDelta = 0;
  if (ws.blackoutRemainingSec > 0) {
    envDelta -= 7;
    recommendations.push("GeoFront Blackout active — carry Illumination Flares and expect offline HUD.");
  }
  if (ws.atProjectorsPowered >= 1) envDelta += 4;
  if (ws.cityIntegrity < 40) envDelta -= 3;
  score += envDelta;
  factors.push({ key: "battlefield_conditions", delta: envDelta, detail: `Blackout:${ws.blackoutRemainingSec > 0 ? "YES" : "NO"} | AT Projectors:${ws.atProjectorsPowered} | City:${ws.cityIntegrity}%` });

  // 13. Chosen Tactical Strategy (-4 to +5)
  const stratMap = {
    flank: 5,
    defensive: avgIntegrity < 65 ? 5 : 2,
    balanced: 2,
    aggressive: avgIntegrity < 65 ? -4 : 3
  };
  const stratDelta = stratMap[strategy] ?? 0;
  score += stratDelta;
  factors.push({ key: "chosen_strategy", delta: stratDelta, detail: `Tactical posture: ${strategy}` });

  const winProbability = Math.max(5, Math.min(95, Math.round(score)));
  const readinessGrade =
    winProbability >= 80 ? "S" :
    winProbability >= 68 ? "A" :
    winProbability >= 55 ? "B" :
    winProbability >= 40 ? "C" :
    winProbability >= 25 ? "D" : "F";

  return {
    evaId,
    angelId,
    targetName: angelSpec.name,
    targetClassification: intel?.classification || angelSpec.designation,
    isAngel: intel?.is_angel !== false,
    winProbability,
    readinessGrade,
    avgEvaIntegrity: Math.round(avgIntegrity),
    factors,
    recommendations
  };
}

// ===========================================================================
// DR. RITSUKO AKAGI ACTIVE TACTICAL & SCIENTIFIC ADVISER METHODS
// ===========================================================================

export function ritsukoPreBattleBriefing(player, angelId, currentTick = 0) {
  const intel = getAngelIntel(angelId);
  const angelSpec = SPEC.angels.angels.find(a => a.id === angelId) || SPEC.angels.angels[0];
  const est = computeCombatReadiness({ player, angelId });
  const summary =
    `Target: ${angelSpec.name} [${intel?.classification || angelSpec.designation}]. ` +
    `Weakness: ${intel?.weakness || angelSpec.special_mechanic} ` +
    `Recommended: ${(intel?.recommended_weapons || ["progressive_knife"]).join("/")}. ` +
    `EVA Integrity: ${est.avgEvaIntegrity}% | Projected Win Probability: ${est.winProbability}% (Grade ${est.readinessGrade}). ` +
    `Risk: ${intel?.environmental_risk || "High collateral threat."}`;

  const delivery = deliverDialogue("ritsuko.pre_battle.briefing", {
    players: player ? [player] : undefined,
    currentTick,
    customSubtitle: summary
  });
  return { summary, readiness: est, delivery };
}

export function ritsukoIncomingAttackWarning(attackName, currentTick = 0, players = null) {
  return deliverDialogue("ritsuko.battle.incoming_attack", {
    players: players || undefined,
    currentTick,
    customSubtitle: `Incoming ${attackName}! Spike across target core — reinforce A.T. Field and evade!`
  });
}

export function ritsukoWeaknessDiscovered(angelName, weaknessHint, currentTick = 0, players = null) {
  return deliverDialogue("ritsuko.battle.weakness_found", {
    players: players || undefined,
    currentTick,
    customSubtitle: `Weakness confirmed on ${angelName}: ${weaknessHint}`
  });
}

export function ritsukoCriticalDamageWarning(player, evaId, currentTick = 0) {
  const cond = getEvaCondition(evaId);
  const lowest = Object.entries({
    structural: cond.structural,
    legs: cond.legs,
    arms: cond.arms,
    weapons: cond.weapons,
    energy: cond.energy
  }).sort((a, b) => a[1] - b[1])[0];

  return deliverDialogue("ritsuko.battle.critical_damage", {
    players: player ? [player] : undefined,
    currentTick,
    customSubtitle: `${evaId} critical wear on ${lowest[0]} (${Math.round(lowest[1])}%). Energy and mobility degraded!`
  });
}

/**
 * Evaluates live mid-battle telemetry (energy, subsystem wear, weapon match, positioning/flanking,
 * and Angel weakness) and returns the structured advisories + triggered dialogue IDs.
 */
export function ritsukoEvaluateMidBattle(player, ctx = {}) {
  const ps = getPilotState(player);
  const evaId = ctx.evaId || ps.pilotingEvaId || "eva_unit_01";
  const angelId = ctx.angelId || "sachiel";
  const currentTick = ctx.currentTick ?? 0;
  const cond = getEvaCondition(evaId);
  const intel = getAngelIntel(angelId);
  const advisories = [];

  if ((!ps.umbilicalConnected && ps.batterySecondsLeft <= 90) || cond.energy < 60) {
    advisories.push({ kind: "energy_low", message: "Internal battery / energy bus critical — reconnect umbilical or conserve AT Field." });
  }
  if (cond.structural < 65 || cond.legs < 65 || cond.arms < 65) {
    advisories.push({ kind: "damage_warning", message: `${evaId} subsystem degradation active (struct:${Math.round(cond.structural)}%, legs:${Math.round(cond.legs)}%).` });
  }
  const recWeapons = intel?.recommended_weapons || ["progressive_knife"];
  if (!recWeapons.includes(ps.equippedWeapon)) {
    advisories.push({ kind: "weapon_mismatch", message: `${ps.equippedWeapon} suboptimal vs ${angelId} — switch to ${recWeapons[0]}.` });
  }
  if (ctx.positioning === "exposed" || !ctx.flankingActive) {
    advisories.push({ kind: "flank_positioning", message: "Unit exposed on frontal axis — shift to elevated/flanking vector." });
  }
  if (intel?.weakness) {
    advisories.push({ kind: "angel_weakness", message: intel.weakness });
  }

  let dialogue = null;
  if (advisories.some(a => a.kind === "damage_warning" || a.kind === "energy_low")) {
    dialogue = ritsukoCriticalDamageWarning(player, evaId, currentTick);
  } else if (advisories.some(a => a.kind === "angel_weakness")) {
    dialogue = ritsukoWeaknessDiscovered(angelId, intel.weakness, currentTick, [player]);
  }
  return { advisories, dialogue };
}

export function ritsukoRetreatAdvice(player, angelId, currentTick = 0) {
  const est = computeCombatReadiness({ player, angelId });
  return deliverDialogue("ritsuko.battle.retreat_advised", {
    players: player ? [player] : undefined,
    currentTick,
    customSubtitle: `Win probability dropped to ${est.winProbability}% (${est.readinessGrade}). Recommend tactical retreat to Maintenance Bay.`
  });
}

export function ritsukoPilotDisconnectUpdate(pilotName, remainingOnlineCount, currentTick = 0) {
  if (remainingOnlineCount <= 0) {
    return deliverDialogue("ritsuko.battle.paused_no_pilots", {
      currentTick,
      customSubtitle: `${pilotName} disconnected — zero pilots online. Battle safely paused; target telemetry preserved.`
    });
  }
  return deliverDialogue("ritsuko.battle.pilot_disconnected", {
    currentTick,
    customSubtitle: `${pilotName} lost neural link. ${remainingOnlineCount} pilot(s) active — shifting flanking coverage.`
  });
}

export function ritsukoPostBattleAnalysis(outcome, angelId, currentTick = 0, players = null) {
  const ws = getWorldState();
  if (outcome === "wipe") {
    const daysRem = Math.max(0, Math.ceil((ws.recovery.endsAtCampaignTick - ws.campaignClockTicks) / TICKS_PER_CAMPAIGN_DAY));
    return deliverDialogue("ritsuko.post_battle.wipe_analysis", {
      players: players || undefined,
      currentTick,
      force: true,
      customSubtitle: `All EVAs defeated. ${angelId} preserved at ${ws.recovery.preservedAngelHp}/${ws.recovery.preservedAngelMaxHp} HP. ${daysRem}-day recovery open — repair subsystems or deploy early at your own risk.`
    });
  }
  return deliverDialogue("ritsuko.post_battle.victory", {
    players: players || undefined,
    currentTick,
    customSubtitle: `${angelId} neutralized. Return EVAs to Maintenance Bay for armor inspection and LCL filtration.`
  });
}

export function ritsukoRecoveryGuidance(player, currentTick = 0) {
  const ws = getWorldState();
  const daysLeft = Math.max(0, ((ws.recovery.endsAtCampaignTick - ws.campaignClockTicks) / TICKS_PER_CAMPAIGN_DAY)).toFixed(1);
  const est = computeCombatReadiness({ player, angelId: ws.recovery.preservedAngelId });
  return deliverDialogue("ritsuko.recovery.guidance", {
    players: player ? [player] : undefined,
    currentTick,
    customSubtitle: `Recovery window: ${daysLeft} campaign days remaining. ${ws.recovery.preservedAngelId} held at ${ws.recovery.preservedAngelHp} HP. Readiness: ${est.winProbability}% (${est.readinessGrade}). Craft EVA Repair Kits or launch early.`
  });
}

export function ritsukoReconnectBriefing(player, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const missed = (ws.missedEventLog || []).filter(e => e.seq > (ps.lastSeenEventSeq || 0));
  ps.lastSeenEventSeq = ws.eventSeq || 0;
  savePilotState(player, ps);

  const missedSummary = missed.length > 0
    ? missed.slice(-3).map(e => e.summary).join(" | ")
    : "No major battlefield changes while you were offline.";
  const stateTag = ws.recovery.active
    ? `RECOVERY (${ws.recovery.preservedAngelId} at ${ws.recovery.preservedAngelHp} HP)`
    : (ws.activeEncounterSync ? `BATTLE ${ws.battleState} (${ws.activeEncounterSync.id} at ${ws.activeEncounterSync.hp} HP)` : `Act ${ws.act} Standby`);

  return deliverDialogue("ritsuko.reconnect.missed_briefing", {
    players: [player],
    currentTick,
    force: true,
    customSubtitle: `Reconnect Sync [${stateTag}]: ${missedSummary}`
  });
}

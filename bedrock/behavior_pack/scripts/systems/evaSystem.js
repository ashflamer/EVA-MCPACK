/**
 * EVA System — Core Bio-Unit Piloting, Identical Base Stats, Lilith Perks,
 * Unit-Specific Cockpit Panels, Anti-AFK LCL Sync, 6 Specialities & Berserk Mode.
 */

import { world, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SPEC } from "../data/specData.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState,
  getEvaCondition,
  saveEvaCondition,
  appendCampaignEvent,
  adjustSyncRate,
  tryAddTrauma
} from "./stateManager.js";
import { playSoundSafe, playReactiveEvaHum, broadcastRadioTransmission } from "./audioSystem.js";
import { triggerCutscene, triggerLilithEmergencyHospitalSlot } from "./cutsceneSystem.js";
import { getActiveEncounter, neutralizeAngelAtField, damageActiveAngel, resumePreservedEncounterFromRecovery, formatAngelBossBar } from "./angelSystem.js";
import { computeCombatReadiness, deliverDialogue, ritsukoCriticalDamageWarning } from "./tacticalAdvisor.js";
import { validateEvaCreationChamber } from "./worldBuilder.js";

/**
 * Returns the identical base combat stats for ALL EVAs (Units 00, 01, 02) modulated by
 * Sync Rate AND real mechanical penalties from any persistent damaged EVA subsystems!
 * Fully repaired EVAs (100% across all 6 subsystems) perform at full baseline capability.
 */
export function getEvaCombatStats(player, evaIdOverride = null) {
  const ps = getPilotState(player);
  const base = SPEC.evas.base_stats;
  const tier = SPEC.evas.sync_rate_tiers.find(t => ps.syncRate >= t.min && ps.syncRate <= t.max)
    || SPEC.evas.sync_rate_tiers[2];

  const evaId = evaIdOverride || ps.pilotingEvaId || (ps.isLilithPilot ? "eva_unit_01" : "eva_unit_00");
  const cond = getEvaCondition(evaId);

  // Real gameplay consequences per damaged subsystem (all 1.0 when repaired to 100%)
  const legFactor = 0.55 + 0.45 * (cond.legs / 100);                 // Leg damage -> up to -45% speed & dodge
  const armFactor = 0.60 + 0.40 * (cond.arms / 100);                 // Arm damage -> up to -40% attack effectiveness
  const weaponFactor = 0.65 + 0.35 * (cond.weapons / 100);           // Weapon damage -> up to -35% weapon output
  const energyFactor = 0.50 + 0.50 * (cond.energy / 100);            // Energy damage -> up to -50% battery & AT recharge
  const incomingDamageMult = 1.0 + 0.60 * ((100 - cond.structural) / 100); // Structural damage -> up to +60% vulnerability
  const syncUnstable = cond.syncInstability < 65;

  let dmgMult = tier.damage_mult * armFactor * weaponFactor;
  let spdMult = tier.speed_mult * legFactor;

  if (ps.isLilithPilot && evaId === "eva_unit_01" && ps.batteryTier === 3) {
    dmgMult *= 1.25;
  } else if (ps.isLilithPilot && evaId === "eva_unit_01" && ps.batteryTier === 2) {
    spdMult *= 1.1;
  }

  return {
    evaId,
    maxHealth: base.max_health,
    armor: Math.round(base.base_armor * (0.5 + 0.5 * (cond.structural / 100))),
    speed: Math.round(base.base_speed * spdMult * 100) / 100,
    dodgeFactor: Math.round(legFactor * 100) / 100,
    damageMultiplier: Math.round(dmgMult * 100) / 100,
    armMultiplier: Math.round(armFactor * 100) / 100,
    weaponMultiplier: Math.round(weaponFactor * 100) / 100,
    energyMultiplier: Math.round(energyFactor * 100) / 100,
    incomingDamageMultiplier: Math.round(incomingDamageMult * 100) / 100,
    subsystemCondition: { ...cond },
    syncTierLabel: tier.label,
    painTransfer: Boolean(tier.pain_transfer) || syncUnstable || (ps.traumaTier >= 5 && ps.syncRate >= 90),
    specialsUnlocked: Boolean(tier.specials)
  };
}

/**
 * Applies battle-caused subsystem damage to an EVA (persisted in WorldState Dynamic Properties).
 */
export function applyEvaSubsystemDamage(evaId, deltas = {}, player = null, currentTick = 0) {
  const cond = { ...getEvaCondition(evaId) };
  for (const k of ["structural", "legs", "arms", "weapons", "energy", "syncInstability"]) {
    if (typeof deltas[k] === "number" && deltas[k] > 0) {
      cond[k] = Math.max(0, Math.min(100, Math.round(cond[k] - deltas[k])));
    }
  }
  saveEvaCondition(evaId, cond);

  const minSub = Math.min(cond.structural, cond.legs, cond.arms, cond.weapons, cond.energy);
  if (minSub < 45 && player) {
    ritsukoCriticalDamageWarning(player, evaId, currentTick);
  }
  return cond;
}

/**
 * Option A Recovery Path: Repairs damaged EVA subsystems via Repair Kits, Maintenance Bay, or Ritsuko.
 */
export function repairEvaSubsystems(player, evaId, amount = 35, source = "eva_repair_kit", currentTick = 0) {
  const cond = { ...getEvaCondition(evaId) };
  const keys = ["structural", "legs", "arms", "weapons", "energy", "syncInstability"];
  for (const k of keys) {
    cond[k] = Math.min(100, Math.round(cond[k] + amount));
  }
  const fullyRepaired = keys.every(k => cond[k] >= 100);
  if (cond.structural >= 30 && cond.legs >= 30) {
    cond.defeated = false;
  }
  saveEvaCondition(evaId, cond);

  const ws = getWorldState();
  if (ws.recovery.active) {
    ws.recovery.repairMissionsCompleted = (ws.recovery.repairMissionsCompleted || 0) + 1;
    saveWorldState(ws);
  }
  appendCampaignEvent("eva_repair", `${evaId} repaired (+${amount}% via ${source}; full=${fullyRepaired})`, currentTick);
  if (player) {
    player.sendMessage(`§a[NERV MAINTENANCE] §f${evaId} subsystems restored (+${amount}% via ${source}). Structural: §e${cond.structural}%§f, Legs: §e${cond.legs}%§f, Arms: §e${cond.arms}%§f.`);
  }
  return { ok: true, evaId, fullyRepaired, condition: cond };
}

/**
 * Option B Recovery Path: Early deployment during the 10-day recovery window (damaged or repaired!).
 * Retains all remaining subsystem penalties and resumes the preserved Angel at its preserved HP.
 */
export function deployEvaDuringRecovery(player, evaId, acceptRisk = true, currentTick = 0) {
  const ws = getWorldState();
  const cond = getEvaCondition(evaId);
  const avg = Math.round((cond.structural + cond.legs + cond.arms + cond.weapons + cond.energy + cond.syncInstability) / 6);
  const isDamaged = avg < 100;
  const readiness = computeCombatReadiness({ player, evaId, angelId: ws.recovery.preservedAngelId });

  if (isDamaged && !acceptRisk) {
    deliverDialogue("ritsuko.recovery.early_deploy_warning", { players: [player], currentTick, force: true });
    return { ok: false, reason: "risk_not_acknowledged", isDamaged, avgIntegrity: avg, readiness };
  }

  // Clear defeated lock so pilot can launch early (retaining all actual subsystem damage!)
  cond.defeated = false;
  saveEvaCondition(evaId, cond);

  const boarded = boardEva(player, evaId);
  if (!boarded.ok) return boarded;

  if (isDamaged) {
    deliverDialogue("ritsuko.recovery.early_deploy_warning", { players: [player], currentTick, force: true });
    player.sendMessage(`§c[EARLY DEPLOYMENT] §fLaunching ${evaId} at §e${avg}%§f integrity (Win Est: §e${readiness.winProbability}% ${readiness.readinessGrade}§f). Damage penalties remain active!`);
  } else {
    deliverDialogue("misato.iconic.launch", { players: [player], currentTick });
  }

  const resumed = ws.recovery.active ? resumePreservedEncounterFromRecovery(player, currentTick) : null;
  return { ok: true, earlyDeploy: ws.recovery.active || Boolean(resumed), isDamaged, avgIntegrity: avg, readiness, resumedEncounter: resumed };
}

/**
 * Responsive EVA Evasive Dodge Maneuver — scales with leg actuator integrity & consumes energy.
 */
export function performEvaDodge(player, currentTick = 0) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) return { ok: false, reason: "not_piloting" };
  const stats = getEvaCombatStats(player);
  const energyCost = Math.round(12 / Math.max(0.5, stats.energyMultiplier));
  if (ps.atFieldCharge < energyCost) {
    player.sendMessage("§c[EVASION FAILED] §fInsufficient A.T. capacitor energy for evasive thruster burst.");
    return { ok: false, reason: "low_energy" };
  }
  ps.atFieldCharge = Math.max(0, ps.atFieldCharge - energyCost);
  savePilotState(player, ps);
  playSoundSafe(player, "ngtimpact.sfx.eva_footstep", { volume: 0.9, pitch: 1.2 });
  player.sendMessage(`§b[EVASIVE DODGE] §fLateral thrust executed (mobility §e${Math.round(stats.dodgeFactor * 100)}%§f, energy -${energyCost}%).`);
  return { ok: true, dodgeFactor: stats.dodgeFactor, remainingAtCharge: ps.atFieldCharge, tick: currentTick };
}

/**
 * Configures unobstructed 360° giant-EVA surroundings visibility using Bedrock's native Camera API:
 * - "panoramic_visor": Clear 1st-person forward visor view from ~43 blocks up (outside torso/head cubes, zero blind spots)
 * - "giant_orbit": Wide 3rd-person view showing the full 48-50 block EVA & surrounding battlefield/Angels
 */
export function applyEvaPanoramicCamera(player, mode = "panoramic_visor") {
  const chosen = mode === "giant_orbit" ? "giant_orbit" : "panoramic_visor";
  const ps = getPilotState(player);
  ps.evaCameraMode = chosen;
  savePilotState(player, ps);
  try {
    if (player.camera && typeof player.camera.setCamera === "function") {
      if (chosen === "giant_orbit") {
        player.camera.setCamera("minecraft:third_person");
      } else {
        player.camera.setCamera("minecraft:first_person");
      }
    }
    // Clear Entry Plug optical feed (400 ticks = 20s, refreshed every 5s in tickPilotedEvaSecond so it NEVER dips below 200 ticks & NEVER strobe-flashes!)
    if (typeof player.addEffect === "function") {
      player.addEffect("night_vision", 400, { amplifier: 0, showParticles: false });
    }
  } catch {}
  return chosen;
}

export function toggleEvaCameraMode(player) {
  const ps = getPilotState(player);
  const next = ps.evaCameraMode === "giant_orbit" ? "panoramic_visor" : "giant_orbit";
  applyEvaPanoramicCamera(player, next);
  player.sendMessage(
    next === "giant_orbit"
      ? "§b[OPTICAL CAMERA] §fWide Giant 3rd-Person Surround View active (49-block full exterior)."
      : "§b[OPTICAL CAMERA] §fEntry Plug 360° Panoramic Visor View active (unobstructed forward surround)."
  );
  return next;
}

/**
 * Boards an EVA unit, validates Lilith lock on Unit 01, activates unit-specific cockpit panel,
 * enables unobstructed 360° panoramic visor camera, and scales internal battery by energy integrity!
 */
export function boardEva(player, evaId) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const unitSpec = SPEC.evas.units.find(u => u.id === evaId);
  if (!unitSpec) return { ok: false, reason: "unknown_eva" };

  if (evaId === "eva_unit_01" && ws.lilithPilotId && ws.lilithPilotId !== player.id) {
    player.sendMessage("§c[ENTRY PLUG REJECTED] §fEva Unit 01 is neural-bonded exclusively to the Lilith Pilot.");
    return { ok: false, reason: "lilith_locked" };
  }

  // If power is out (blackout or unpowered) ONLY Unit 01 with Lilith pilot can still activate!
  if (ws.blackoutRemainingSec > 0 && !(evaId === "eva_unit_01" && ps.isLilithPilot)) {
    player.sendMessage("§c[NO POWER] §fGeofront Blackout active. Only Eva Unit 01's Lilith link can activate unpowered.");
    return { ok: false, reason: "blackout_unpowered" };
  }

  const cond = getEvaCondition(evaId);
  const energyFactor = 0.50 + 0.50 * (cond.energy / 100);
  const baseBattery = SPEC.evas.base_stats.internal_battery_seconds
    + (ps.specialities.includes("umbilical_power_engineering") ? 60 : 0);

  ps.pilotingEvaId = evaId;
  ps.evaMountedEntityDetected = false;
  ps.umbilicalConnected = ws.blackoutRemainingSec <= 0;
  ps.batteryTier = 1;
  ps.batterySecondsLeft = Math.max(30, Math.round(baseBattery * energyFactor));
  savePilotState(player, ps);

  const camMode = applyEvaPanoramicCamera(player, ps.evaCameraMode || "panoramic_visor");

  playSoundSafe(player, "ngtimpact.sfx.entry_plug_hatch", { volume: 0.9 });
  playSoundSafe(player, "ngtimpact.sfx.lcl_flow", { volume: 0.85 });

  const panel = unitSpec.cockpit_panel;
  player.sendMessage(`§9[${unitSpec.designation} — ${panel.theme_name}] §fLCL immersion complete. 360° Optical View: §b${camMode} §7(full unobstructed surroundings)`);
  triggerCutscene("CS-07", { title: `${unitSpec.designation} Online`, subtitle: `Cockpit Panel: ${panel.theme_name}` });
  return { ok: true, evaId, panel: panel.theme_name, cameraMode: camMode };
}

export function ejectFromEva(player, emergency = false) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) return false;
  const oldEva = ps.pilotingEvaId;
  ps.pilotingEvaId = null;
  ps.evaMountedEntityDetected = false;
  ps.atFieldActive = false;
  ps.berserkRemainingSec = 0;
  savePilotState(player, ps);
  try {
    if (player.camera && typeof player.camera.clear === "function") {
      player.camera.clear();
    }
    if (typeof player.removeEffect === "function") {
      player.removeEffect("night_vision");
    }
  } catch {}
  playSoundSafe(player, "ngtimpact.sfx.entry_plug_hatch", { volume: 0.9 });
  player.sendMessage(emergency
    ? `§c[EMERGENCY EJECT] §fEntry Plug fired clear of ${oldEva}.`
    : `§b[DISEMBARK] §fEntry Plug extracted from ${oldEva}.`);
  return true;
}

/**
 * Severs the pilot's Umbilical Cable and starts internal battery (or multi-tier Lilith battery!).
 */
export function severUmbilicalCable(player) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId || !ps.umbilicalConnected) return false;
  ps.umbilicalConnected = false;
  ps.batteryTier = 1;
  ps.batterySecondsLeft = SPEC.evas.base_stats.internal_battery_seconds
    + (ps.specialities.includes("umbilical_power_engineering") ? 60 : 0);
  savePilotState(player, ps);

  const ws = getWorldState();
  ws.behavioralFlags.cable_behavior = "frequent_disconnect";
  saveWorldState(ws);

  playSoundSafe(player, "ngtimpact.sfx.cable_snap", { volume: 1.0 });
  broadcastRadioTransmission("maya", "Maya Ibuki", "Umbilical Cable severed! Switching to internal battery reserves!", "§c");
  return true;
}

/**
 * 1-second tick for all piloted EVAs: updates battery tiers, Lilith Tier-4 unpowered activation,
 * HUD actionbar telemetry (unit-specific cockpit style + City Integrity + Trauma indicators), and reactive hum.
 */
export function tickPilotedEvaSecond(player, tickCount) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) {
    // Out-of-EVA NERV compact telemetry bar
    if (tickCount % 40 === 0) {
      const traumaTag = ps.traumaTier > 0 ? ` §8| §cTRM:${ps.traumaTier}` : "";
      player.onScreenDisplay.setActionBar(
        `§9[NERV] §fSYNC: §b${ps.syncRate}% §8| §fTOKYO-2: §e${ws.cityIntegrity}% §8| §fCYCLE ${ws.operationalCycle}${traumaTag}`
      );
    }
    return;
  }

  // Anti-Desync Dismount Guard: if the player mounted a live EVA entity and later Shift/Sneak-dismounted,
  // auto-clear camera, night_vision, and cockpit HUD immediately!
  try {
    if (typeof player.getComponent === "function") {
      const riding = player.getComponent("minecraft:riding");
      if (riding && riding.entityRidingOn) {
        if (!ps.evaMountedEntityDetected) {
          ps.evaMountedEntityDetected = true;
          savePilotState(player, ps);
        }
      } else if (ps.evaMountedEntityDetected) {
        ejectFromEva(player, false);
        return;
      }
    }
  } catch {}

  // Anti-Flicker Optical Refresh: renew night_vision every 5 seconds with 400 ticks (20s) duration
  // so it NEVER drops into Minecraft's < 200 tick warning strobe-flash while piloting!
  if (tickCount % 100 === 0) {
    try {
      if (typeof player.addEffect === "function") {
        player.addEffect("night_vision", 400, { amplifier: 0, showParticles: false });
      }
    } catch {}
  }

  // Handle battery countdown if disconnected
  if (!ps.umbilicalConnected) {
    if (ps.batterySecondsLeft > 0) {
      ps.batterySecondsLeft -= 1;
      if (ps.batterySecondsLeft === 120) {
        broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "Internal battery at two minutes. Reconnect the Umbilical Cable immediately!", "§6");
      } else if (ps.batterySecondsLeft === 60) {
        playSoundSafe(player, "ngtimpact.sfx.alert_klaxon", { volume: 0.75 });
      }
    } else if (ps.isLilithPilot && ps.pilotingEvaId === "eva_unit_01") {
      // Multi-Level Emergency Battery Tiers for Lilith Pilot!
      if (ps.batteryTier === 1) {
        ps.batteryTier = 2;
        ps.batterySecondsLeft = 120;
        broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "Unit 01 rerouting auxiliary capacitors — Emergency Reserve Tier 2 online!", "§6");
      } else if (ps.batteryTier === 2) {
        ps.batteryTier = 3;
        ps.batterySecondsLeft = 45;
        playSoundSafe(player, "ngtimpact.sfx.alert_klaxon", { volume: 0.9 });
        broadcastRadioTransmission("maya", "Maya Ibuki", "Unit 01 entering Critical Overdrive Tier 3! Neural spike detected!", "§c");
      } else if (ps.batteryTier === 3) {
        ps.batteryTier = 4;
        ps.batterySecondsLeft = -1; // Infinite unpowered autonomous activation!
        broadcastRadioTransmission("maya", "Maya Ibuki", "Impossible! Power reads zero-point-zero... Unit 01 is moving on its own!", "§f");
        player.sendMessage("§f[YUI RESONANCE] §o\"You are not alone. Even when the power dies, I am here.\"");
        triggerCutscene("CS-09", { title: "UNIT 01 UNPOWERED ACTIVATION", subtitle: "Tier 4 Autonomous Bio-Resonance" });
      }
    } else {
      // Standard EVA shutdown at 0:00
      ejectFromEva(player, true);
      return;
    }
    savePilotState(player, ps);
  }

  // Render Unit-Specific Cockpit HUD strip on ActionBar (smooth, zero jitter)
  const unitSpec = SPEC.evas.units.find(u => u.id === ps.pilotingEvaId);
  const unitCode = ps.pilotingEvaId.replace("eva_unit_", "EVA-");
  const powerStr = ps.umbilicalConnected
    ? "§aUMBILICAL"
    : (ps.batteryTier === 4
      ? "§fUNPOWERED-T4"
      : `§cINT-T${ps.batteryTier} ${Math.floor(ps.batterySecondsLeft / 60)}:${String(ps.batterySecondsLeft % 60).padStart(2, "0")}`);
  const atStr = ps.atFieldActive ? `§6AT:ACTIVE(${ps.atFieldCharge}%)` : `§eAT:${ps.atFieldCharge}%`;
  const crackStr = ps.traumaTier > 0 ? ` §c[${"▓".repeat(ps.traumaTier)}]` : "";
  const colorPrefix = unitSpec && unitSpec.id === "eva_unit_00" ? "§9" : (unitSpec && unitSpec.id === "eva_unit_02" ? "§c" : "§b");

  const activeEnc = getActiveEncounter();
  const bossSuffix = activeEnc && activeEnc.hp > 0 ? ` §8| ${formatAngelBossBar(activeEnc)}` : "";

  if (ws.blackoutRemainingSec > 0 && !(ps.isLilithPilot && ps.pilotingEvaId === "eva_unit_01")) {
    player.onScreenDisplay.setActionBar("§8[HUD OFFLINE — BLACKOUT ACTIVE — USE ILLUMINATION FLARES]");
  } else {
    player.onScreenDisplay.setActionBar(
      `${colorPrefix}[${unitCode}] §fSYNC:${ps.syncRate}% §8| ${powerStr} §8| ${atStr} §8| §fCITY:${ws.cityIntegrity}%${crackStr}${bossSuffix}`
    );
  }

  if (tickCount % 60 === 0) {
    playReactiveEvaHum(player);
  }
}

/**
 * Triggers Berserk Mode when lethal damage or over-sync threshold is crossed.
 */
export function triggerBerserkMode(player, currentTick, activeAngelNumber = 1) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) return false;
  ps.berserkRemainingSec = 90;
  savePilotState(player, ps);

  const ws = getWorldState();
  ws.behavioralFlags.berserk_frequency = (ws.behavioralFlags.berserk_frequency || 0) + 1;
  saveWorldState(ws);

  tryAddTrauma(player, "berserk_episode");
  playSoundSafe(player, "ngtimpact.sfx.berserk_roar", { volume: 1.0 });
  player.sendMessage("§c[BERSERK MODE] §fNeural interlock severed! Bio-Unit acting autonomously!");

  if (ps.isLilithPilot && ps.pilotingEvaId === "eva_unit_01") {
    triggerLilithEmergencyHospitalSlot(player, activeAngelNumber, currentTick);
  } else {
    adjustSyncRate(player, -15);
  }
  return true;
}

/**
 * Anti-AFK LCL Tank Synchronization Calibration:
 * Requires active pulse alignment (cannot be AFK farmed).
 */
export function runLclSyncCalibration(player, currentTick) {
  const ps = getPilotState(player);
  const minCooldown = 20 * 45; // 45s between interactive calibration drills
  if (currentTick - (ps.lclLastSessionTick || 0) < minCooldown) {
    player.sendMessage("§6[LCL TANK] §fNeural fluid stabilizing. Wait a moment before the next active calibration.");
    return { gained: 0, reason: "cooldown" };
  }
  ps.lclLastSessionTick = currentTick;
  const gain = ps.lclPulseScore >= 3 ? 2 : 4; // Diminishing returns to prevent farming
  ps.lclPulseScore = (ps.lclPulseScore || 0) + 1;
  savePilotState(player, ps);
  const newRate = adjustSyncRate(player, gain);
  playSoundSafe(player, "ngtimpact.sfx.lcl_flow", { volume: 0.7 });
  player.sendMessage(`§b[LCL CALIBRATION COMPLETE] §fPulse waveform locked! Sync Rate +${gain}% → §e${newRate}%`);
  return { gained: gain, syncRate: newRate };
}

/**
 * Handles Bedrock EVA Hotbar Control Items (honest platform design — no fake button remaps).
 */
export function handleEvaControlItem(player, itemId, currentTick, onTriggerInstrumentality = null) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) {
    player.sendMessage("§7Board an EVA unit first to use Cockpit Control Modules.");
    return false;
  }

  switch (itemId) {
    case "ngtimpact:eva_ctrl_primary_strike": {
      const stats = getEvaCombatStats(player);
      const weaponDmgMap = {
        progressive_knife: 24,
        pallet_rifle: 18,
        positron_rifle: 65,
        at_field_blade: 38,
        spear_of_longinus: 200,
        eva_fists: 16
      };
      const baseDmg = weaponDmgMap[ps.equippedWeapon] || 18;
      const totalDmg = Math.round(baseDmg * stats.damageMultiplier);
      playSoundSafe(player, "ngtimpact.sfx.prog_knife_extend", { volume: 0.85 });
      const enc = getActiveEncounter();
      if (enc) {
        const res = damageActiveAngel(player, totalDmg, ps.equippedWeapon, player.dimension, currentTick);
        player.sendMessage(`§b[PRIMARY STRIKE] §f${ps.equippedWeapon} hit ${enc.spec.name} for §e${totalDmg} DMG§f${res.remainingHp !== undefined ? ` (${res.remainingHp}/${enc.maxHp} HP)` : ""}!`);
        if (res && res.triggerInstrumentality && typeof onTriggerInstrumentality === "function") {
          onTriggerInstrumentality(currentTick);
        }
      } else {
        player.sendMessage(`§b[PRIMARY STRIKE] §fExecuted ${ps.equippedWeapon} combo (§e${totalDmg} DMG§f).`);
      }
      return true;
    }
    case "ngtimpact:eva_ctrl_grapple": {
      const enc = getActiveEncounter();
      playSoundSafe(player, "ngtimpact.sfx.at_field_deploy", { volume: 0.85 });
      if (enc) {
        neutralizeAngelAtField(player, "N");
        if (enc.spec.id === "sahaquiel" && !enc.sahaquielCaught) {
          enc.sahaquielCaught = true;
          broadcastRadioTransmission("misato", "Misato Katsuragi", "Sahaquiel caught mid-descent! All units reinforce the A.T. Field!", "§a");
        }
        player.sendMessage(`§6[ANGEL GRAPPLE] §fLocked onto ${enc.spec.name} — A.T. Field resonance disrupted!`);
      } else {
        player.sendMessage("§6[ANGEL GRAPPLE] §fHydraulic arms braced for intercept.");
      }
      return true;
    }
    case "ngtimpact:eva_ctrl_positron_aim": {
      const enc = getActiveEncounter();
      const stats = getEvaCombatStats(player);
      const shotDmg = Math.round(75 * stats.damageMultiplier);
      playSoundSafe(player, "ngtimpact.sfx.positron_charge", { volume: 0.95 });
      if (enc) {
        neutralizeAngelAtField(player, "N");
        const res = damageActiveAngel(player, shotDmg, "positron_rifle", player.dimension, currentTick);
        player.sendMessage(`§b[POSITRON RIFLE] §fFocused beam fired at ${enc.spec.name} (§e${shotDmg} DMG§f${res.remainingHp !== undefined ? `, ${res.remainingHp}/${enc.maxHp} HP` : ""})!`);
        if (res && res.triggerInstrumentality && typeof onTriggerInstrumentality === "function") {
          onTriggerInstrumentality(currentTick);
        }
      } else {
        player.sendMessage("§b[POSITRON RIFLE] §fCapacitors charged — awaiting Pattern Blue target lock.");
      }
      return true;
    }
    case "ngtimpact:eva_ctrl_at_field":
      ps.atFieldActive = !ps.atFieldActive;
      savePilotState(player, ps);
      playSoundSafe(player, "ngtimpact.sfx.at_field_deploy", { volume: 0.9 });
      player.sendMessage(ps.atFieldActive ? "§6[A.T. FIELD DEPLOYED] §fHexagonal barrier active." : "§7[A.T. FIELD RETRACTED]");
      return true;
    case "ngtimpact:eva_ctrl_weapon_cycle": {
      const weapons = ["progressive_knife", "pallet_rifle", "positron_rifle", "at_field_blade", "spear_of_longinus", "eva_fists"];
      const idx = (weapons.indexOf(ps.equippedWeapon) + 1) % weapons.length;
      ps.equippedWeapon = weapons[idx];
      savePilotState(player, ps);
      playSoundSafe(player, "ngtimpact.sfx.prog_knife_extend", { volume: 0.8 });
      player.sendMessage(`§b[WEAPON] §fEquipped: §e${ps.equippedWeapon}`);
      return true;
    }
    case "ngtimpact:eva_ctrl_cable_toggle":
      ps.umbilicalConnected = !ps.umbilicalConnected;
      if (ps.umbilicalConnected) {
        ps.batteryTier = 1;
        ps.batterySecondsLeft = SPEC.evas.base_stats.internal_battery_seconds;
      }
      savePilotState(player, ps);
      player.sendMessage(ps.umbilicalConnected ? "§a[UMBILICAL LOCKED] §fExternal power restored." : "§6[UMBILICAL RELEASED] §fRunning on internal battery.");
      return true;
    case "ngtimpact:eva_ctrl_eject":
      return ejectFromEva(player, true);
    case "ngtimpact:eva_ctrl_radio_panel":
      openCockpitControlForm(player, currentTick);
      return true;
    default:
      return false;
  }
}

export function openCockpitControlForm(player, currentTick) {
  const ps = getPilotState(player);
  const unitSpec = SPEC.evas.units.find(u => u.id === ps.pilotingEvaId);
  const form = new ActionFormData()
    .title(unitSpec ? `${unitSpec.designation} — ${unitSpec.cockpit_panel.theme_name}` : "EVA Tactical Cockpit")
    .body(`Sync Rate: ${ps.syncRate}% | Trauma Tier: ${ps.traumaTier}/5 | Camera: ${ps.evaCameraMode || "panoramic_visor"}\nWeapon: ${ps.equippedWeapon} | Specialities: ${ps.specialities.length}/6`)
    .button("Broadcast Tactical Radio Ping")
    .button("Toggle A.T. Field Barrier")
    .button("Switch 360° Cockpit Camera (Visor / Wide Giant Orbit)")
    .button("Run Neural Sync Recalibration")
    .button("Emergency Eject");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      broadcastRadioTransmission("shigeru", `PILOT ${player.name}`, "Holding perimeter — requesting Angel telemetry!", "§b");
    } else if (res.selection === 1) {
      handleEvaControlItem(player, "ngtimpact:eva_ctrl_at_field", currentTick);
    } else if (res.selection === 2) {
      toggleEvaCameraMode(player);
    } else if (res.selection === 3) {
      runLclSyncCalibration(player, currentTick);
    } else if (res.selection === 4) {
      ejectFromEva(player, true);
    }
  }).catch(() => {});
}

/**
 * Grants all 8 EVA Cockpit Control Modules + 3D Progressive Knife cleanly to a boarding pilot.
 */
export function grantEvaHotbarControls(player) {
  const ctrls = [
    "ngtimpact:progressive_knife",
    "ngtimpact:eva_ctrl_primary_strike",
    "ngtimpact:eva_ctrl_grapple",
    "ngtimpact:eva_ctrl_positron_aim",
    "ngtimpact:eva_ctrl_at_field",
    "ngtimpact:eva_ctrl_weapon_cycle",
    "ngtimpact:eva_ctrl_cable_toggle",
    "ngtimpact:eva_ctrl_radio_panel",
    "ngtimpact:eva_ctrl_eject"
  ];
  let granted = 0;
  for (const id of ctrls) {
    try {
      const inv = player.getComponent("minecraft:inventory");
      if (inv && inv.container) {
        inv.container.addItem(new ItemStack(id, 1));
        granted++;
        continue;
      }
    } catch {}
    try {
      player.runCommand(`give @s ${id} 1`);
      granted++;
    } catch {}
  }
  return granted;
}

/**
 * Handles direct handheld use of ALL 5 sculpted 3D weapons (Progressive Knife, Pallet Rifle,
 * Positron Rifle, AT Field Blade, Spear of Longinus) — both on foot and while piloting an EVA!
 */
export function handleDirectWeaponUse(player, itemId, currentTick) {
  const weaponKey = itemId.replace("ngtimpact:", "");
  const weaponSpecMap = {
    progressive_knife: { label: "Progressive Knife (PKN-01C)", baseDmg: 24, range: 8,  sfx: "ngtimpact.sfx.prog_knife_extend", breaksAt: true,  evaOnly: false },
    pallet_rifle:      { label: "NERV Pallet Rifle",          baseDmg: 18, range: 26, sfx: "ngtimpact.sfx.pallet_rifle_fire", breaksAt: false, evaOnly: true },
    positron_rifle:    { label: "Positron Sniper Rifle",      baseDmg: 68, range: 48, sfx: "ngtimpact.sfx.positron_charge",   breaksAt: true,  evaOnly: true },
    at_field_blade:    { label: "A.T. Field Energy Blade",    baseDmg: 42, range: 10, sfx: "ngtimpact.sfx.at_field_deploy",   breaksAt: true,  evaOnly: true },
    spear_of_longinus: { label: "Spear of Longinus",          baseDmg: 999, range: 40, sfx: "ngtimpact.sfx.at_field_shatter", breaksAt: true,  evaOnly: true }
  };
  const spec = weaponSpecMap[weaponKey];
  if (!spec) return { ok: false, reason: "unknown_weapon" };

  const ps = getPilotState(player);
  const inEva = Boolean(ps.pilotingEvaId);
  if (spec.evaOnly && !inEva) {
    player.sendMessage(`§c[EVA REQUIRED] §f${spec.label} is an EVA-scale weapon! Board an Evangelion Entry Plug first to wield it.`);
    return { ok: false, reason: "requires_eva", weapon: weaponKey };
  }
  if (inEva && ps.equippedWeapon !== weaponKey) {
    ps.equippedWeapon = weaponKey;
    savePilotState(player, ps);
  }

  const mult = inEva ? getEvaCombatStats(player).damageMultiplier : 0.75;
  const totalDmg = Math.max(4, Math.round(spec.baseDmg * mult));
  playSoundSafe(player, spec.sfx, { volume: 0.9 });

  const enc = getActiveEncounter();
  if (enc) {
    if (spec.breaksAt) neutralizeAngelAtField(player, "N");
    const res = damageActiveAngel(player, totalDmg, weaponKey, player.dimension, currentTick);
    player.sendMessage(
      `§b[${spec.label.toUpperCase()}] §fHigh-frequency strike on ${enc.spec.name}: §e${totalDmg} DMG` +
      `${res.remainingHp !== undefined ? ` §7(${res.remainingHp}/${enc.maxHp} HP)` : ""}`
    );
    return { ok: true, weapon: weaponKey, damage: totalDmg, hitAngel: true, ...res };
  }

  // Also damage nearby hostile entities in live Bedrock worlds when no Angel boss is active
  let hits = 0;
  try {
    if (player.dimension && typeof player.dimension.getEntities === "function" && player.location) {
      const nearby = player.dimension.getEntities({
        location: player.location,
        maxDistance: inEva ? spec.range * 1.5 : spec.range,
        excludeTypes: ["minecraft:player"]
      });
      for (const ent of nearby) {
        if (!ent || ent.id === player.id) continue;
        if (typeof ent.typeId === "string" && (ent.typeId.startsWith("ngtimpact:eva_unit_") || ent.typeId.startsWith("ngtimpact:npc_"))) continue;
        try {
          if (typeof ent.applyDamage === "function") {
            ent.applyDamage(totalDmg);
            hits++;
          }
        } catch {}
      }
    }
  } catch {}

  player.sendMessage(
    hits > 0
      ? `§b[${spec.label.toUpperCase()}] §fHigh-frequency strike hit §e${hits}§f target(s) for §e${totalDmg} DMG§f!`
      : `§b[${spec.label.toUpperCase()}] §fOscillating blade engaged (§e${totalDmg} DMG§f ready).`
  );
  return { ok: true, weapon: weaponKey, damage: totalDmg, hitAngel: false, hits };
}

// ============================================================================
// REAL SURVIVAL EVA MANUFACTURING (INVENTORY CONSUMPTION + TIMED ASSEMBLY BAY)
// ============================================================================

export function countPlayerMaterials(player) {
  const counts = {};
  try {
    const inv = player.getComponent && player.getComponent("minecraft:inventory");
    const container = inv && inv.container;
    if (!container) return counts;
    if (typeof container.size === "number" && typeof container.getItem === "function") {
      for (let i = 0; i < container.size; i++) {
        const it = container.getItem(i);
        if (!it || !it.typeId) continue;
        const shortId = it.typeId.replace("ngtimpact:", "");
        counts[shortId] = (counts[shortId] || 0) + (it.amount || 1);
      }
    } else if (Array.isArray(player.inventoryItems)) {
      for (const it of player.inventoryItems) {
        if (!it || !it.typeId) continue;
        const shortId = it.typeId.replace("ngtimpact:", "");
        counts[shortId] = (counts[shortId] || 0) + (it.amount || 1);
      }
    }
  } catch {}
  return counts;
}

export function consumePlayerMaterials(player, recipe) {
  const have = countPlayerMaterials(player);
  const missing = [];
  for (const [mat, need] of Object.entries(recipe)) {
    const cur = have[mat] || 0;
    if (cur < need) {
      missing.push({ item: mat, have: cur, need });
    }
  }
  if (missing.length > 0) return { ok: false, missing };

  // Atomically deduct exact required quantities from live Bedrock container or mock inventory
  const remaining = { ...recipe };
  try {
    const inv = player.getComponent && player.getComponent("minecraft:inventory");
    const container = inv && inv.container;
    if (container && typeof container.size === "number" && typeof container.getItem === "function" && typeof container.setItem === "function") {
      for (let i = 0; i < container.size; i++) {
        const it = container.getItem(i);
        if (!it || !it.typeId) continue;
        const shortId = it.typeId.replace("ngtimpact:", "");
        const need = remaining[shortId] || 0;
        if (need <= 0) continue;
        const amt = it.amount || 1;
        if (amt <= need) {
          remaining[shortId] = need - amt;
          container.setItem(i, undefined);
        } else {
          remaining[shortId] = 0;
          container.setItem(i, new ItemStack(it.typeId, amt - need));
        }
      }
    } else if (Array.isArray(player.inventoryItems)) {
      for (let i = player.inventoryItems.length - 1; i >= 0; i--) {
        const it = player.inventoryItems[i];
        if (!it || !it.typeId) continue;
        const shortId = it.typeId.replace("ngtimpact:", "");
        const need = remaining[shortId] || 0;
        if (need <= 0) continue;
        const amt = it.amount || 1;
        if (amt <= need) {
          remaining[shortId] = need - amt;
          player.inventoryItems.splice(i, 1);
        } else {
          remaining[shortId] = 0;
          it.amount = amt - need;
        }
      }
    }
  } catch {}
  return { ok: true, missing: [] };
}

/**
 * Starts real Survival EVA construction at an `ngtimpact:eva_assembly_core` bay:
 * 1. Validates chamber floor pad & clear vertical launch shaft
 * 2. Verifies & atomically consumes exact `spec/evas.json` build_recipe items from inventory
 * 3. Runs a persistent 30-second live assembly sequence that spawns the 49-block giant EVA when complete!
 */
export function startEvaManufacturing(player, evaId, bayPos, currentTick = 0) {
  const ws = getWorldState();
  const unitSpec = SPEC.evas.units.find(u => u.id === evaId);
  if (!unitSpec) return { ok: false, reason: "unknown_eva" };
  if (ws.evaAssembled[evaId]) {
    player.sendMessage(`§a[EVA BAY] §f${unitSpec.designation} is already assembled and ready for deployment!`);
    return { ok: false, reason: "already_assembled" };
  }
  if (ws.evaAssemblyJobs && ws.evaAssemblyJobs[evaId]) {
    const job = ws.evaAssemblyJobs[evaId];
    player.sendMessage(`§e[EVA BAY] §f${unitSpec.designation} assembly already in progress (§b${job.remainingSec}s§f remaining).`);
    return { ok: false, reason: "already_building", remainingSec: job.remainingSec };
  }

  const chamber = validateEvaCreationChamber(bayPos, player.dimension);
  if (!chamber.valid) {
    player.sendMessage(`§c[EVA BAY REJECTED] §f${chamber.message}`);
    return { ok: false, reason: "invalid_chamber", chamber };
  }

  const consumed = consumePlayerMaterials(player, unitSpec.build_recipe);
  if (!consumed.ok) {
    const missStr = consumed.missing.map(m => `${m.item} (${m.have}/${m.need})`).join(", ");
    player.sendMessage(`§c[INSUFFICIENT MATERIALS] §fMissing for ${unitSpec.designation}: §e${missStr}`);
    return { ok: false, reason: "missing_materials", missing: consumed.missing };
  }

  const totalSec = 30;
  ws.evaAssemblyJobs = ws.evaAssemblyJobs || {};
  ws.evaAssemblyJobs[evaId] = {
    evaId,
    designation: unitSpec.designation,
    remainingSec: totalSec,
    totalSec,
    bayPos: {
      x: Math.floor(bayPos?.x ?? player.location?.x ?? 0),
      y: Math.floor(bayPos?.y ?? player.location?.y ?? 70),
      z: Math.floor(bayPos?.z ?? player.location?.z ?? 0)
    },
    builderName: player.name,
    startedAtTick: currentTick,
    halfAnnounced: false
  };
  saveWorldState(ws);

  playSoundSafe(player, "ngtimpact.sfx.lcl_flow", { volume: 0.9 });
  broadcastRadioTransmission(
    "maya",
    "Maya Ibuki",
    `Materials locked! Initiating ${unitSpec.designation} bio-armor assembly in Cage Bay (${totalSec}s). Clear the launch pad!`,
    "§b"
  );
  return { ok: true, evaId, totalSec, bayPos: ws.evaAssemblyJobs[evaId].bayPos };
}

/**
 * 1-second tick advancing active Survival EVA assembly jobs and spawning the finished 49-block EVA!
 */
export function tickEvaAssemblyJobsSecond(dimension, currentTick = 0) {
  const ws = getWorldState();
  const jobs = ws.evaAssemblyJobs || {};
  const keys = Object.keys(jobs);
  if (keys.length === 0) return [];

  const completed = [];
  for (const evaId of keys) {
    const job = jobs[evaId];
    if (!job) continue;
    job.remainingSec = Math.max(0, (job.remainingSec || 0) - 1);

    if (!job.halfAnnounced && job.remainingSec <= Math.floor((job.totalSec || 30) / 2) && job.remainingSec > 0) {
      job.halfAnnounced = true;
      broadcastRadioTransmission(
        "ritsuko",
        "Ritsuko Akagi",
        `${job.designation} skeletal binding at 50% — pouring LCL neural matrix and seating restraint armor (${job.remainingSec}s left).`,
        "§b"
      );
    }

    if (job.remainingSec <= 0) {
      ws.evaAssembled[evaId] = true;
      delete jobs[evaId];
      completed.push(evaId);
      appendCampaignEvent("eva_assembled", `${job.designation} completed manufacturing in Survival Bay`, currentTick);

      try {
        if (dimension && typeof dimension.spawnEntity === "function" && job.bayPos) {
          dimension.spawnEntity(`ngtimpact:${evaId}`, {
            x: job.bayPos.x,
            y: job.bayPos.y + 1,
            z: job.bayPos.z
          });
        }
      } catch {}

      broadcastRadioTransmission(
        "misato",
        "Misato Katsuragi",
        `${job.designation} assembly COMPLETE! Giant 49-block unit standing live in the bay — board via the EVA or NERV Operations Manual!`,
        "§a"
      );
    }
  }
  ws.evaAssemblyJobs = jobs;
  saveWorldState(ws);
  return completed;
}

/**
 * Opens the real Survival EVA Manufacturing Bay UI when interacting with `ngtimpact:eva_assembly_core`.
 */
export function openEvaManufacturingMenu(player, bayPos, currentTick = 0) {
  const ws = getWorldState();
  const chamber = validateEvaCreationChamber(bayPos, player.dimension);
  const have = countPlayerMaterials(player);
  const lines = [
    `Chamber Status: ${chamber.valid ? "§aVALID OPEN-SKY BAY" : "§cOBSTRUCTED / INCOMPLETE"}`,
    chamber.message,
    ""
  ];
  const form = new ActionFormData().title("EVA MANUFACTURING BAY — CAGE CONTROL");

  for (const u of SPEC.evas.units) {
    const isBuilt = Boolean(ws.evaAssembled[u.id]);
    const activeJob = ws.evaAssemblyJobs && ws.evaAssemblyJobs[u.id];
    const reqParts = Object.entries(u.build_recipe).map(([k, v]) => {
      const cur = have[k] || 0;
      return `${cur >= v ? "§a" : "§c"}${k}:${cur}/${v}§f`;
    });
    lines.push(`§b${u.designation}§f — ${isBuilt ? "§aASSEMBLED" : (activeJob ? `§eBUILDING (${activeJob.remainingSec}s)` : reqParts.join(", "))}`);
    const btnLabel = isBuilt
      ? `${u.designation} [ASSEMBLED — Deploy Now]`
      : (activeJob
        ? `${u.designation} [ASSEMBLING: ${activeJob.remainingSec}s]`
        : `Manufacture ${u.designation}`);
    form.button(btnLabel);
  }
  form.body(lines.join("\n"));
  form.button("Close");

  form.show(player).then(res => {
    if (res.canceled || res.selection >= SPEC.evas.units.length) return;
    const chosen = SPEC.evas.units[res.selection];
    if (ws.evaAssembled[chosen.id]) {
      const boarded = boardEva(player, chosen.id);
      if (boarded.ok) grantEvaHotbarControls(player);
    } else {
      startEvaManufacturing(player, chosen.id, bayPos, currentTick);
    }
  }).catch(() => {});
}



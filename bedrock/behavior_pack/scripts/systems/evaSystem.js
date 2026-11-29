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
  adjustSyncRate,
  tryAddTrauma
} from "./stateManager.js";
import { playSoundSafe, playReactiveEvaHum, broadcastRadioTransmission } from "./audioSystem.js";
import { triggerCutscene, triggerLilithEmergencyHospitalSlot } from "./cutsceneSystem.js";
import { getActiveEncounter, neutralizeAngelAtField, damageActiveAngel } from "./angelSystem.js";

/**
 * Returns the identical base combat stats for ALL EVAs (Units 00, 01, 02).
 * Only the Lilith pilot receives special perks — base units are strictly equal.
 */
export function getEvaCombatStats(player) {
  const ps = getPilotState(player);
  const base = SPEC.evas.base_stats;
  const tier = SPEC.evas.sync_rate_tiers.find(t => ps.syncRate >= t.min && ps.syncRate <= t.max)
    || SPEC.evas.sync_rate_tiers[2];

  let dmgMult = tier.damage_mult;
  let spdMult = tier.speed_mult;

  if (ps.isLilithPilot && ps.pilotingEvaId === "eva_unit_01" && ps.batteryTier === 3) {
    dmgMult *= 1.25;
  } else if (ps.isLilithPilot && ps.pilotingEvaId === "eva_unit_01" && ps.batteryTier === 2) {
    spdMult *= 1.1;
  }

  return {
    maxHealth: base.max_health,
    armor: base.base_armor,
    speed: Math.round(base.base_speed * spdMult * 100) / 100,
    damageMultiplier: Math.round(dmgMult * 100) / 100,
    syncTierLabel: tier.label,
    painTransfer: Boolean(tier.pain_transfer) || (ps.traumaTier >= 5 && ps.syncRate >= 90),
    specialsUnlocked: Boolean(tier.specials)
  };
}

/**
 * Boards an EVA unit, validates Lilith lock on Unit 01, activates unit-specific cockpit panel.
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

  ps.pilotingEvaId = evaId;
  ps.umbilicalConnected = ws.blackoutRemainingSec <= 0;
  ps.batteryTier = 1;
  ps.batterySecondsLeft = SPEC.evas.base_stats.internal_battery_seconds
    + (ps.specialities.includes("umbilical_power_engineering") ? 60 : 0);
  savePilotState(player, ps);

  playSoundSafe(player, "ngtimpact.sfx.entry_plug_hatch", { volume: 0.9 });
  playSoundSafe(player, "ngtimpact.sfx.lcl_flow", { volume: 0.85 });

  const panel = unitSpec.cockpit_panel;
  player.sendMessage(`§9[${unitSpec.designation} — ${panel.theme_name}] §fLCL immersion complete. Cockpit layout: §b${panel.layout}`);
  triggerCutscene("CS-07", { title: `${unitSpec.designation} Online`, subtitle: `Cockpit Panel: ${panel.theme_name}` });
  return { ok: true, evaId, panel: panel.theme_name };
}

export function ejectFromEva(player, emergency = false) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) return false;
  const oldEva = ps.pilotingEvaId;
  ps.pilotingEvaId = null;
  ps.atFieldActive = false;
  ps.berserkRemainingSec = 0;
  savePilotState(player, ps);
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

  if (ws.blackoutRemainingSec > 0 && !(ps.isLilithPilot && ps.pilotingEvaId === "eva_unit_01")) {
    player.onScreenDisplay.setActionBar("§8[HUD OFFLINE — BLACKOUT ACTIVE — USE ILLUMINATION FLARES]");
  } else {
    player.onScreenDisplay.setActionBar(
      `${colorPrefix}[${unitCode}] §fSYNC:${ps.syncRate}% §8| ${powerStr} §8| ${atStr} §8| §fCITY:${ws.cityIntegrity}%${crackStr}`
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
export function handleEvaControlItem(player, itemId, currentTick) {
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
    .body(`Sync Rate: ${ps.syncRate}% | Trauma Tier: ${ps.traumaTier}/5\nWeapon: ${ps.equippedWeapon} | Specialities: ${ps.specialities.length}/6`)
    .button("Broadcast Tactical Radio Ping")
    .button("Toggle A.T. Field Barrier")
    .button("Run Neural Sync Recalibration")
    .button("Emergency Eject");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      broadcastRadioTransmission("shigeru", `PILOT ${player.name}`, "Holding perimeter — requesting Angel telemetry!", "§b");
    } else if (res.selection === 1) {
      handleEvaControlItem(player, "ngtimpact:eva_ctrl_at_field", currentTick);
    } else if (res.selection === 2) {
      runLclSyncCalibration(player, currentTick);
    } else if (res.selection === 3) {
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
    progressive_knife: { label: "Progressive Knife (PKN-01C)", baseDmg: 24, range: 8, sfx: "ngtimpact.sfx.prog_knife_extend", breaksAt: true },
    pallet_rifle:      { label: "NERV Pallet Rifle",          baseDmg: 18, range: 26, sfx: "ngtimpact.sfx.pallet_rifle_fire", breaksAt: false },
    positron_rifle:    { label: "Positron Sniper Rifle",      baseDmg: 68, range: 48, sfx: "ngtimpact.sfx.positron_charge", breaksAt: true },
    at_field_blade:    { label: "A.T. Field Energy Blade",    baseDmg: 42, range: 10, sfx: "ngtimpact.sfx.at_field_deploy", breaksAt: true },
    spear_of_longinus: { label: "Spear of Longinus",          baseDmg: 999, range: 40, sfx: "ngtimpact.sfx.at_field_shatter", breaksAt: true }
  };
  const spec = weaponSpecMap[weaponKey];
  if (!spec) return { ok: false, reason: "unknown_weapon" };

  const ps = getPilotState(player);
  const inEva = Boolean(ps.pilotingEvaId);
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


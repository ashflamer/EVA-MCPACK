/**
 * EVA System — Core Bio-Unit Piloting, Identical Base Stats, Lilith Perks,
 * Unit-Specific Cockpit Panels, Anti-AFK LCL Sync, 6 Specialities & Berserk Mode.
 */

import { world, system, ItemStack } from "@minecraft/server";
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
  tryAddTrauma,
  TICKS_PER_CAMPAIGN_DAY
} from "./stateManager.js";
import { playSoundSafe, playReactiveEvaHum, broadcastRadioTransmission } from "./audioSystem.js";
import { triggerCutscene, triggerLilithEmergencyHospitalSlot } from "./cutsceneSystem.js";
import {
  getActiveEncounter,
  ensureActiveEncounterForNearbyAngels,
  neutralizeAngelAtField,
  damageActiveAngel,
  resumePreservedEncounterFromRecovery,
  formatAngelBossBar
} from "./angelSystem.js";
import { computeCombatReadiness, deliverDialogue, ritsukoCriticalDamageWarning } from "./tacticalAdvisor.js";
import {
  validateEvaCreationChamber,
  assignUmbilicalCableToEva,
  getNearestGroundUmbilicalPoint,
  launchEvaFromCentralDogma
} from "./worldBuilder.js";
import { syncSquadNpcFill, advanceUnitCommandProgress } from "./storySystem.js";
import { steerEntitySmoothly } from "./motionUtils.js";

export const EVA_MAX_HULL_HP = 1000;
export const EVA_CORE_HIT_DAMAGE = 60;
export const EVA_LIMB_HIT_DAMAGE = 40;
export const EVA_BERSERK_HP_RATIO = 0.35; // 350 / 1000 HP

/**
 * Computes the 5-bit `mark_variant` bitmask for an EVA's 3D Render Controller `part_visibility`:
 * bit 0 (1): black_umbilical_cord attached
 * bit 1 (2): left arm severed (`arm_l`, `forearm_l` hidden)
 * bit 2 (4): right arm severed (`arm_r`, `forearm_r` hidden)
 * bit 3 (8): left leg severed (`leg_l`, `shin_l` hidden)
 * bit 4 (16): right leg severed (`leg_r`, `shin_r` hidden)
 */
export function computeEvaPartsBitmask(evaId, umbilicalConnected = true) {
  const ws = getWorldState();
  const limbs = ws.evaSeveredLimbs?.[evaId] || {};
  return (umbilicalConnected ? 1 : 0)
    | (limbs.leftArm ? 2 : 0)
    | (limbs.rightArm ? 4 : 0)
    | (limbs.leftLeg ? 8 : 0)
    | (limbs.rightLeg ? 16 : 0);
}

/**
 * Computes battle-wear texture tier (0..3) from remaining 1000 HP & repeated hits.
 */
export function computeEvaWearLevel(evaId) {
  const hp = getEvaHullHp(evaId);
  if (hp > 750) return 0;
  if (hp > 500) return 1;
  if (hp > 250) return 2;
  return 3;
}

const HELD_WEAPON_PROP_MAP = {
  progressive_knife: 1,
  pallet_rifle: 2,
  positron_rifle: 3,
  spear_of_longinus: 4
};

/**
 * Synchronizes the live 3D EVA entity's battle-wear skin (`wear_0..3`), 3D severed limbs + pure-black cord
 * (`parts_0..31`), pose (`pose_0` normal, `pose_1` Berserk, `pose_2` Shutdown, `pose_3` EVA-00 Prone Sniper),
 * visible 3D held weapon (`ngtimpact:held_weapon`), and glowing 3D octagonal A.T. Field (`ngtimpact:at_field_on`)!
 */
export function syncEvaEntityVisuals(dimension, evaId, opts = {}) {
  const ws = getWorldState();
  const wearLvl = computeEvaWearLevel(evaId);
  const connected = opts.umbilicalConnected !== undefined ? Boolean(opts.umbilicalConnected) : true;
  const mask = computeEvaPartsBitmask(evaId, connected);
  const pose = opts.pose !== undefined
    ? opts.pose
    : (ws.evaShutdown?.[evaId] ? 2 : 0);
  const heldWeaponInt = opts.heldWeapon !== undefined
    ? (typeof opts.heldWeapon === "number" ? opts.heldWeapon : (HELD_WEAPON_PROP_MAP[opts.heldWeapon] || 0))
    : undefined;
  const atFieldOn = opts.atFieldActive !== undefined ? Boolean(opts.atFieldActive) : undefined;

  let updated = 0;
  try {
    if (dimension && typeof dimension.getEntities === "function") {
      const ents = dimension.getEntities({ type: `ngtimpact:${evaId}` });
      for (const ent of ents) {
        if (!ent || ent.removed) continue;
        if (typeof ent.triggerEvent === "function") {
          ent.triggerEvent(`ngtimpact:wear_${wearLvl}`);
          ent.triggerEvent(`ngtimpact:parts_${mask}`);
          ent.triggerEvent(`ngtimpact:pose_${pose}`);
        }
        if (typeof ent.setProperty === "function") {
          if (heldWeaponInt !== undefined) {
            try { ent.setProperty("ngtimpact:held_weapon", heldWeaponInt); } catch {}
          }
          if (atFieldOn !== undefined) {
            try { ent.setProperty("ngtimpact:at_field_on", atFieldOn); } catch {}
          }
        }
        updated++;
      }
    }
  } catch {}
  return { wearLvl, mask, pose, heldWeaponInt, atFieldOn, updated };
}

/**
 * Syncs whatever weapon/A.T. Field item the pilot is holding in their hand directly onto the giant 3D EVA!
 * Also automatically drops EVA-00 into its exclusive Prone / "Sleeping" Sniper Position when aiming the Positron Sniper Rifle!
 */
export function syncPilotHeldWeaponToEva(player, currentTick = 0) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) return { ok: false, reason: "not_piloting" };
  const evaId = ps.pilotingEvaId;
  const ws = getWorldState();

  let heldId = null;
  try {
    const eq = player.getComponent && player.getComponent("minecraft:equippable");
    const held = eq && typeof eq.getEquipment === "function" ? eq.getEquipment("Mainhand") : null;
    heldId = held?.typeId || null;
  } catch {}

  const cleanKey = heldId && heldId.startsWith("ngtimpact:") ? heldId.replace("ngtimpact:", "") : null;
  let heldWeaponInt = 0;
  let proneSniper = false;

  if (cleanKey && Object.prototype.hasOwnProperty.call(HELD_WEAPON_PROP_MAP, cleanKey)) {
    // Only EVA-00 can wield & enter prone/"sleeping" sniper position with the Positron Sniper Rifle!
    if (cleanKey === "positron_rifle") {
      if (evaId === "eva_unit_00") {
        heldWeaponInt = 3;
        proneSniper = true;
        ps.equippedWeapon = "positron_rifle";
      } else {
        heldWeaponInt = 0;
        proneSniper = false;
      }
    } else {
      heldWeaponInt = HELD_WEAPON_PROP_MAP[cleanKey];
      ps.equippedWeapon = cleanKey;
    }
  } else if (cleanKey === "at_field_blade") {
    heldWeaponInt = 1;
    ps.equippedWeapon = "at_field_blade";
  }

  const prevProne = Boolean(ps.proneSniperActive);
  ps.proneSniperActive = proneSniper;
  savePilotState(player, ps);

  // Apply gentle brace while EVA-00 is in prone sniper position; release immediately on switching weapons!
  if (proneSniper && !prevProne) {
    try {
      player.sendMessage("§b[EVA-00 PRONE SNIPER STANCE] §fUnit-00 dropped into sleeping prone sniper position — Positron Sniper Rifle stabilized! (Switch hand item to stand back up.)");
    } catch {}
  }

  const pose = ps.berserkAutonomous
    ? 1
    : (ws.evaShutdown?.[evaId] ? 2 : (proneSniper ? 3 : 0));
  const vis = syncEvaEntityVisuals(player.dimension, evaId, {
    umbilicalConnected: ps.umbilicalConnected,
    pose,
    heldWeapon: heldWeaponInt,
    atFieldActive: Boolean(ps.atFieldActive)
  });
  return { ok: true, evaId, heldId, heldWeaponInt, proneSniper, atFieldActive: Boolean(ps.atFieldActive), ...vis };
}

export const AT_FIELD_DURATION_SEC = 120; // 2 full minutes!
export const AT_FIELD_COOLDOWN_SEC = 15;  // Short 15-second cooldown!
export const AT_FIELD_PULSE_BASE_DMG = 45;

/**
 * Simple Handheld A.T. Field Activation (works with `ngtimpact:at_field_emitter` OR `ngtimpact:eva_ctrl_at_field`!):
 * - Expands visible glowing 3D octagonal A.T. Field shield in front of the EVA for 2 minutes (120s)
 * - Short 15-second cooldown once depleted/deactivated
 * - Blocks 65% of incoming Angel damage + deals A.T. Field pulse damage (45 base DMG) & neutralizes Angel A.T. Field!
 */
export function activateEvaAtField(player, currentTick = 0, options = {}) {
  syncMountedEvaPilot(player);
  const ps = getPilotState(player);
  const ws = getWorldState();
  if (!ps.pilotingEvaId) {
    player.sendMessage("§c[EVA REQUIRED] §fBoard an EVA Entry Plug to project a giant A.T. Field!");
    return { ok: false, reason: "requires_eva" };
  }
  const evaId = ps.pilotingEvaId;
  if (ws.evaShutdown?.[evaId] || ps.berserkAutonomous) {
    player.sendMessage("§4[CONTROLS LOCKED] §cCannot project A.T. Field during Shutdown or autonomous Berserk!");
    return { ok: false, reason: "controls_locked" };
  }

  // If currently active and explicitly toggling off via menu -> retract and start 15s cooldown
  if (ps.atFieldActive && options.toggleOff) {
    ps.atFieldActive = false;
    ps.atFieldRemainingSec = 0;
    ps.atFieldCooldownSec = AT_FIELD_COOLDOWN_SEC;
    savePilotState(player, ps);
    syncEvaEntityVisuals(player.dimension, evaId, { umbilicalConnected: ps.umbilicalConnected, atFieldActive: false });
    player.sendMessage(`§7[A.T. FIELD RETRACTED] §fBarrier lowered. Recharging for §e${AT_FIELD_COOLDOWN_SEC}s§f.`);
    return { ok: true, active: false, cooldownSec: AT_FIELD_COOLDOWN_SEC };
  }

  // Cooldown gate when inactive
  if (!ps.atFieldActive && (ps.atFieldCooldownSec || 0) > 0) {
    player.sendMessage(`§e[A.T. FIELD RECHARGING] §fReady in §c${ps.atFieldCooldownSec}s§f!`);
    return { ok: false, reason: "cooldown", cooldownSec: ps.atFieldCooldownSec };
  }

  const newlyActivated = !ps.atFieldActive;
  if (newlyActivated) {
    ps.atFieldActive = true;
    ps.atFieldRemainingSec = AT_FIELD_DURATION_SEC; // Full 2 minutes!
    ps.atFieldCooldownSec = 0;
    savePilotState(player, ps);
    syncEvaEntityVisuals(player.dimension, evaId, {
      umbilicalConnected: ps.umbilicalConnected,
      atFieldActive: true,
      pose: ps.proneSniperActive ? 3 : 0
    });
  }

  playSoundSafe(player, "ngtimpact.sfx.at_field_deploy", { volume: 0.95 });
  // Spawn glowing golden octagonal A.T. Field particles in front of the EVA!
  try {
    if (player.dimension && typeof player.dimension.spawnParticle === "function" && player.location) {
      const loc = player.location;
      const view = typeof player.getViewDirection === "function" ? player.getViewDirection() : { x: 0, y: 0, z: 1 };
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        player.dimension.spawnParticle("minecraft:totem_particle", {
          x: loc.x + view.x * 6 + Math.cos(ang) * 3.5,
          y: loc.y + 4 + Math.sin(ang) * 3.5,
          z: loc.z + view.z * 6
        });
      }
    }
  } catch {}

  // Neutralize nearby Angel A.T. Field & deal distinct A.T. Field Pulse damage (45 base DMG — lowest tier, highest defense!)
  const enc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(player.dimension, player.location);
  let hitDamage = 0;
  let angelResult = null;
  if (enc && enc.hp > 0) {
    const dist = Math.hypot((player.location?.x ?? 0) - (enc.location?.x ?? 0), (player.location?.z ?? 0) - (enc.location?.z ?? 0));
    if (dist <= 36) {
      neutralizeAngelAtField(player, "N");
      const mult = getEvaCombatStats(player).damageMultiplier;
      hitDamage = Math.max(10, Math.round(AT_FIELD_PULSE_BASE_DMG * mult));
      angelResult = damageActiveAngel(player, hitDamage, "at_field_emitter", player.dimension, currentTick);
    }
  }

  player.sendMessage(
    newlyActivated
      ? `§6§l[A.T. FIELD EXPANDED — 02:00] §r§eGiant octagonal barrier online for 2 minutes (15s cooldown)!${hitDamage > 0 ? ` §fA.T. Pulse hit Angel for §e${hitDamage} DMG§f!` : ""}`
      : `§6[A.T. FIELD PULSE] §fBarrier active (${ps.atFieldRemainingSec}s left)${hitDamage > 0 ? ` — neutralized & dealt §e${hitDamage} DMG§f!` : " — absorbing 65% incoming Angel fire!"}`
  );
  return {
    ok: true,
    active: true,
    newlyActivated,
    remainingSec: ps.atFieldRemainingSec,
    cooldownSec: AT_FIELD_COOLDOWN_SEC,
    damage: hitDamage,
    angelResult
  };
}

/**
 * Formats the visual damage body diagram for the Entry Plug HUD (shows Core & all 4 limbs live!).
 */
export function formatEvaDamageDiagram(evaId) {
  const ws = getWorldState();
  const limbs = ws.evaSeveredLimbs?.[evaId] || {};
  const hits = ws.evaHitCounts?.[evaId] || {};
  const tag = (sev, count) => sev ? "§4SEV" : (count >= 2 ? "§cDMG" : (count >= 1 ? "§eSCR" : "§aOK"));
  const wear = computeEvaWearLevel(evaId);
  return `§7[CORE:${tag(false, Math.floor((hits.core || 0) / 2))} LA:${tag(limbs.leftArm, hits.leftArm || 0)} RA:${tag(limbs.rightArm, hits.rightArm || 0)} LL:${tag(limbs.leftLeg, hits.leftLeg || 0)} RL:${tag(limbs.rightLeg, hits.rightLeg || 0)} WEAR:W${wear}]`;
}

/**
 * Determines whether the pilot's precision Entry Plug crosshair is aimed at an Angel's CORE (high damage)
 * or its LIMBS/arms/legs (reduced damage).
 */
export function resolveCrosshairHitZone(player, targetLoc = null, hitZoneOverride = null) {
  if (hitZoneOverride === "core" || hitZoneOverride === "limb") {
    return {
      zone: hitZoneOverride,
      multiplier: hitZoneOverride === "core" ? 1.45 : 0.60,
      label: hitZoneOverride === "core" ? "CORE LOCK (HIGH DMG)" : "LIMB HIT (LOW DMG)"
    };
  }
  try {
    const view = typeof player?.getViewDirection === "function" ? player.getViewDirection() : null;
    if (view && typeof view.y === "number") {
      // Looking cleanly toward chest/center torso band (-0.28..+0.28 pitch) locks onto the Angel's Core!
      // Looking sharply down at legs (y < -0.28) or high/wide at arms/wings (y > 0.28) hits limbs!
      const isCore = view.y >= -0.28 && view.y <= 0.28;
      return {
        zone: isCore ? "core" : "limb",
        multiplier: isCore ? 1.45 : 0.60,
        label: isCore ? "CORE LOCK (HIGH DMG)" : "LIMB HIT (LOW DMG)"
      };
    }
  } catch {}
  return { zone: "core", multiplier: 1.45, label: "CORE LOCK (HIGH DMG)" };
}

/**
 * Reattaches a severed 3D arm or leg onto an EVA using a crafted 3D replacement limb item!
 */
export function reattachEvaLimb(player, itemId, evaIdOverride = null, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const isArm = itemId === "ngtimpact:eva_replacement_arm" || itemId === "eva_replacement_arm";
  const isLeg = itemId === "ngtimpact:eva_replacement_leg" || itemId === "eva_replacement_leg";
  if (!isArm && !isLeg) return { ok: false, reason: "invalid_limb_item" };

  // Find target EVA: explicit override -> piloted EVA -> any EVA with a matching severed limb
  let targetEva = evaIdOverride || ps.pilotingEvaId;
  const candidateKeys = isArm ? ["leftArm", "rightArm"] : ["leftLeg", "rightLeg"];
  if (!targetEva) {
    for (const eid of ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
      const limbs = ws.evaSeveredLimbs?.[eid] || {};
      if (candidateKeys.some(k => limbs[k])) { targetEva = eid; break; }
    }
  }
  if (!targetEva) {
    player.sendMessage(`§e[EVA MAINTENANCE] §fNo EVA currently has a severed ${isArm ? "arm" : "leg"} requiring reattachment.`);
    return { ok: false, reason: "no_severed_limb" };
  }

  ws.evaSeveredLimbs = ws.evaSeveredLimbs || {};
  ws.evaSeveredLimbs[targetEva] = ws.evaSeveredLimbs[targetEva] || { leftArm: false, rightArm: false, leftLeg: false, rightLeg: false };
  const limbKey = candidateKeys.find(k => ws.evaSeveredLimbs[targetEva][k]);
  if (!limbKey) {
    player.sendMessage(`§e[EVA MAINTENANCE] §f${targetEva.replace("eva_unit_", "EVA-")} has no severed ${isArm ? "arm" : "leg"}!`);
    return { ok: false, reason: "limb_not_severed", evaId: targetEva };
  }

  ws.evaSeveredLimbs[targetEva][limbKey] = false;
  if (ws.evaHitCounts?.[targetEva]) {
    ws.evaHitCounts[targetEva][limbKey] = 0;
  }
  ws.evaHullHp[targetEva] = Math.min(EVA_MAX_HULL_HP, (ws.evaHullHp[targetEva] ?? 500) + 120);
  saveWorldState(ws);

  const cond = { ...getEvaCondition(targetEva) };
  if (isArm) cond.arms = Math.min(100, cond.arms + 55);
  if (isLeg) cond.legs = Math.min(100, cond.legs + 55);
  saveEvaCondition(targetEva, cond);

  const vis = syncEvaEntityVisuals(player?.dimension, targetEva, { umbilicalConnected: ps.umbilicalConnected !== false });
  playSoundSafe(player, "ngtimpact.sfx.entry_plug_hatch", { volume: 0.95 });
  appendCampaignEvent("limb_reattached", `${targetEva} ${limbKey} reattached seamlessly in 3D`, currentTick);
  player.sendMessage(`§a[3D LIMB REATTACHED] §fInstalled replacement ${isArm ? "3D Arm" : "3D Leg"} (${limbKey}) onto §b${targetEva.replace("eva_unit_", "EVA-")}§f! Original armor silhouette & actuators restored!`);
  return { ok: true, evaId: targetEva, limbKey, visuals: vis };
}

/**
 * CANON EVA-01 AUTONOMOUS BERSERK SEQUENCE (LILITH SAMPLE PILOT ONLY!):
 * Triggers ONLY when `eva_unit_01` is piloted by the player who collected Lilith's sample AND reaches <= 35% HP!
 * 1. EVA-01 turns on autonomously (pilot STILL has NO control!).
 * 2. Autonomously shreds and KILLS the active Angel!
 * 3. Plays a 3-second pitch-black screen blackout (`camera.fade`) and transitions the pilot into the NERV Hospital Scene!
 */
export function triggerCanonEva01Berserk(player, dimension = null, currentTick = 0) {
  const ps = getPilotState(player);
  const ws = getWorldState();
  if (ps.pilotingEvaId !== "eva_unit_01" || !ps.isLilithPilot) {
    return { triggered: false, reason: "requires_lilith_pilot_in_eva01" };
  }
  if (ps.berserkAutonomous) {
    return { triggered: false, reason: "already_berserk" };
  }

  ps.berserkAutonomous = true;
  ps.berserkRemainingSec = 90;
  savePilotState(player, ps);

  ws.evaShutdown = ws.evaShutdown || {};
  ws.evaShutdown.eva_unit_01 = false;
  ws.behavioralFlags.berserk_frequency = (ws.behavioralFlags.berserk_frequency || 0) + 1;
  saveWorldState(ws);

  const dim = dimension || player?.dimension;
  syncEvaEntityVisuals(dim, "eva_unit_01", { umbilicalConnected: false, pose: 1 });
  playSoundSafe(player, "ngtimpact.sfx.berserk_roar", { volume: 1.0 });
  broadcastRadioTransmission("maya", "Maya Ibuki", "IMPOSSIBLE!! Unit 01's power is dead, pilot controls are locked — IT'S MOVING ON ITS OWN!! BERSERK MODE!", "§4");
  player.sendMessage("§4§l[EVA-01 BERSERK AWAKENING] §r§cPilot controls LOCKED! Unit 01 is acting autonomously to annihilate the Angel!");

  // 1. EVA-01 autonomously tears through A.T. Field and KILLS the active Angel!
  const enc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(dim, player?.location);
  let angelKilled = null;
  let angelNumber = 1;
  if (enc && enc.hp > 0) {
    angelNumber = enc.spec.number || 1;
    enc.atFieldNeutralized = true;
    const killRes = damageActiveAngel(player, enc.hp + 9999, "berserk_autonomous", dim, currentTick);
    angelKilled = killRes?.defeated || enc.spec.id;
  }

  // 2. Immediately trigger 3-SECOND PITCH-BLACK SCREEN -> Transition to NERV Hospital Scene!
  const transitionToHospital = () => {
    const pNow = getPilotState(player);
    pNow.berserkAutonomous = false;
    pNow.pilotingEvaId = null;
    pNow.evaMountedEntityDetected = false;
    savePilotState(player, pNow);

    const hosp = getWorldState().hospitalRoomOrigin || { x: 6, y: 71, z: 10 };
    try {
      if (typeof player.removeEffect === "function") {
        player.removeEffect("slowness");
        player.removeEffect("invisibility");
        player.removeEffect("night_vision");
      }
      if (typeof player.runCommand === "function") {
        try { player.runCommand("ride @s stop_riding"); } catch {}
        try { player.runCommand("fog @s remove eva_optical"); } catch {}
      }
      if (typeof player.teleport === "function") {
        player.teleport(hosp);
      }
      if (player.onScreenDisplay && typeof player.onScreenDisplay.setTitle === "function") {
        player.onScreenDisplay.setTitle("§fNERV MEDICAL WARD", {
          subtitle: "§7\"An unfamiliar ceiling...\" — Recovery Scene",
          fadeInDuration: 10,
          stayDuration: 70,
          fadeOutDuration: 20
        });
      }
    } catch {}
    triggerLilithEmergencyHospitalSlot(player, angelNumber, currentTick);
  };

  let blackoutSeconds = 3.0;
  try {
    if (player.camera && typeof player.camera.fade === "function") {
      player.camera.fade({
        fadeColor: { red: 0, green: 0, blue: 0 },
        fadeTime: { fadeInTime: 0.25, holdTime: 3.0, fadeOutTime: 0.6 }
      });
    }
  } catch {}

  if (typeof system?.runTimeout === "function") {
    system.runTimeout(transitionToHospital, 60); // 60 ticks = exact 3.0 seconds black screen!
  } else {
    transitionToHospital();
  }

  return {
    triggered: true,
    autonomous: true,
    pilotControlLocked: true,
    angelKilled,
    blackoutSeconds,
    hospitalScene: true
  };
}

/**
 * Returns persistent real Hull HP (0..1000) for any EVA unit so EVERY player's EVA takes fair real damage.
 */
export function getEvaHullHp(evaId) {
  const ws = getWorldState();
  ws.evaHullHp = ws.evaHullHp || {};
  if (typeof ws.evaHullHp[evaId] !== "number") {
    ws.evaHullHp[evaId] = EVA_MAX_HULL_HP;
    saveWorldState(ws);
  }
  return Math.max(0, Math.min(EVA_MAX_HULL_HP, Math.round(ws.evaHullHp[evaId])));
}

/**
 * Applies directional hit-zone EVA Hull HP damage on a 1000 HP EVA:
 * - Angel hits to arms/hands/legs (`leftArm`, `rightArm`, `leftLeg`, `rightLeg`) deal exact -40 HP base!
 * - Angel hits to chest/core (`core`) deal exact -60 HP base!
 * - Repeated hits leave visible battle-wear textures (dmg1..dmg3) & in worst cases sever that 3D arm or leg!
 * - If EVA-01 piloted by Lilith-sample pilot drops to <= 35% HP (<= 350 HP), triggers Canon Autonomous Berserk!
 */
export function damageEvaHull(player, evaId, rawDamage = null, sourceName = "Angel Strike", currentTick = 0, hitZone = "core") {
  const ps = getPilotState(player);
  const isLimb = ["leftArm", "rightArm", "leftLeg", "rightLeg"].includes(hitZone);
  const zoneBase = isLimb ? EVA_LIMB_HIT_DAMAGE : EVA_CORE_HIT_DAMAGE;
  const baseDmg = typeof rawDamage === "number" && rawDamage > 0 ? rawDamage : zoneBase;
  const atMitigation = ps.atFieldActive ? 0.35 : 1.0;
  const effectiveDmg = Math.max(10, Math.round(baseDmg * atMitigation));

  const ws = getWorldState();
  ws.evaHullHp = ws.evaHullHp || {};
  ws.evaHitCounts = ws.evaHitCounts || {};
  ws.evaSeveredLimbs = ws.evaSeveredLimbs || {};
  ws.evaHitCounts[evaId] = ws.evaHitCounts[evaId] || { core: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 };
  ws.evaSeveredLimbs[evaId] = ws.evaSeveredLimbs[evaId] || { leftArm: false, rightArm: false, leftLeg: false, rightLeg: false };

  const curHp = typeof ws.evaHullHp[evaId] === "number" ? ws.evaHullHp[evaId] : EVA_MAX_HULL_HP;
  const nextHp = Math.max(0, curHp - effectiveDmg);
  ws.evaHullHp[evaId] = nextHp;

  const zoneKey = isLimb ? hitZone : "core";
  ws.evaHitCounts[evaId][zoneKey] = (ws.evaHitCounts[evaId][zoneKey] || 0) + 1;

  // Repeated limb hits (>= 3 hits to same limb & EVA HP <= 650) SEVER that exact 3D arm or leg!
  let limbSeveredNow = null;
  if (isLimb && !ws.evaSeveredLimbs[evaId][hitZone] && ws.evaHitCounts[evaId][hitZone] >= 3 && nextHp <= 650) {
    ws.evaSeveredLimbs[evaId][hitZone] = true;
    limbSeveredNow = hitZone;
  }
  saveWorldState(ws);

  // Proportional subsystem wear matching the exact hit zone!
  const subDelta = { structural: Math.max(2, Math.round(effectiveDmg / 20)) };
  if (hitZone === "leftArm" || hitZone === "rightArm") subDelta.arms = limbSeveredNow ? 45 : 10;
  if (hitZone === "leftLeg" || hitZone === "rightLeg") subDelta.legs = limbSeveredNow ? 45 : 10;
  applyEvaSubsystemDamage(evaId, subDelta, player, currentTick);

  // Sync live 3D battle-wear texture & severed 3D limb part_visibility immediately!
  syncEvaEntityVisuals(player?.dimension, evaId, { umbilicalConnected: ps.umbilicalConnected });

  if (!ps.atFieldActive && typeof player.applyDamage === "function") {
    try { player.applyDamage(Math.max(1, Math.min(3, Math.round(effectiveDmg / 25)))); } catch {}
  }

  playSoundSafe(player, "ngtimpact.sfx.at_field_shatter", { volume: 0.85, pitch: 0.85 });
  const pct = Math.round((nextHp / EVA_MAX_HULL_HP) * 100);
  const zoneLabel = isLimb ? hitZone.replace(/([A-Z])/g, " $1").toUpperCase() : "CHEST CORE";
  player.sendMessage(
    `§c[EVA ${zoneLabel} HIT] §f${sourceName} dealt §c-${effectiveDmg} HP§f to §b${evaId.replace("eva_unit_", "EVA-")}§f ` +
    `${ps.atFieldActive ? "§7(A.T. Field -65%) " : ""}§8| §fEVA HP: §e${nextHp}/${EVA_MAX_HULL_HP} (${pct}%)`
  );
  if (limbSeveredNow) {
    player.sendMessage(`§4§l[3D LIMB SEVERED!] §r§c${evaId.replace("eva_unit_", "EVA-")} lost its ${zoneLabel} in battle! Craft a 3D Replacement ${hitZone.includes("Arm") ? "Arm" : "Leg"} to reattach!`);
  }

  // CANON EVA-01 BERSERK CHECK: ONLY EVA-01 piloted by the Lilith-sample pilot at <= 35% HP!
  if (evaId === "eva_unit_01" && ps.isLilithPilot && nextHp <= Math.round(EVA_MAX_HULL_HP * EVA_BERSERK_HP_RATIO)) {
    const berserk = triggerCanonEva01Berserk(player, player?.dimension, currentTick);
    if (berserk.triggered) {
      return { destroyed: false, remainingHp: nextHp, effectiveDmg, hitZone, limbSeveredNow, berserk };
    }
  }

  if (nextHp <= 0) {
    ws.evaHullHp[evaId] = Math.round(EVA_MAX_HULL_HP * 0.15);
    ws.evaShutdown[evaId] = false;
    saveWorldState(ws);
    const cond = { ...getEvaCondition(evaId), structural: 15, defeated: true };
    saveEvaCondition(evaId, cond);
    player.sendMessage(`§4§l[EVA CRITICAL FAILURE] §r§c${evaId} hull breached! Emergency Entry Plug ejection triggered — repair with EVA Repair Kit!`);
    ejectFromEva(player, true);
    return { destroyed: true, remainingHp: 0, effectiveDmg, hitZone, limbSeveredNow };
  }
  return { destroyed: false, remainingHp: nextHp, effectiveDmg, hitZone, limbSeveredNow };
}

/**
 * Formats a compact Vertical-Column EVA Health Bar gauge for the multi-line cockpit HUD.
 */
export function formatVerticalEvaHealthBar(evaId) {
  const hp = getEvaHullHp(evaId);
  const pct = Math.round((hp / EVA_MAX_HULL_HP) * 100);
  const filledLevels = Math.max(0, Math.min(5, Math.ceil((hp / EVA_MAX_HULL_HP) * 5)));
  const col = pct >= 60 ? "§a" : (pct >= 30 ? "§e" : "§c");
  const cells = [];
  for (let i = 5; i >= 1; i--) {
    cells.push(i <= filledLevels ? `${col}█` : "§8░");
  }
  return { hp, maxHp: EVA_MAX_HULL_HP, pct, col, levels: cells };
}

/**
 * Plays a 4-stage cinematic Shinji Entry Plug Insertion & Neural Sync launch sequence!
 */
export function playEntryPlugSyncSequence(player, unitSpec) {
  const titleName = unitSpec ? unitSpec.designation : "EVANGELION";
  const showStage = (title, sub, sfx) => {
    try {
      if (player.onScreenDisplay && typeof player.onScreenDisplay.setTitle === "function") {
        player.onScreenDisplay.setTitle(title, {
          subtitle: sub,
          fadeInDuration: 4,
          stayDuration: 22,
          fadeOutDuration: 6
        });
      }
      if (sfx) playSoundSafe(player, sfx, { volume: 0.85 });
    } catch {}
  };

  showStage("§9[1/4] ENTRY PLUG INSERTION", "§7Locking thoracic spine bolts — Pilot sealed inside Entry Plug", "ngtimpact.sfx.entry_plug_hatch");
  if (typeof system?.runTimeout === "function") {
    system.runTimeout(() => {
      if (!getPilotState(player).pilotingEvaId) return;
      showStage("§6[2/4] FLOODING WITH LCL", "§fLCL lung oxygenation active — breathe normally, Shinji.", "ngtimpact.sfx.lcl_flow");
    }, 18);
    system.runTimeout(() => {
      if (!getPilotState(player).pilotingEvaId) return;
      showStage("§b[3/4] A-10 NERVE LINK", "§aSync Ratio climbing... 360° Optical Visor ONLINE!", "ngtimpact.sfx.at_field_deploy");
    }, 36);
    system.runTimeout(() => {
      if (!getPilotState(player).pilotingEvaId) return;
      showStage(`§a§l[4/4] ${titleName} LAUNCH!`, "§eRestraint bolts blown — Combat controls live!", "ngtimpact.sfx.alert_klaxon");
    }, 54);
  }
}

/**
 * Returns the identical base combat stats for ALL EVAs (Units 00, 01, 02) modulated by
 * Sync Rate AND real mechanical penalties from any persistent damaged EVA subsystems!
 * Fully repaired EVAs (100% across all 6 subsystems) perform at full baseline capability.
 */
export function getEvaCombatStats(player, evaIdOverride = null) {
  const ps = getPilotState(player);
  const base = SPEC.evas.base_stats;
  const evaId = evaIdOverride || ps.pilotingEvaId || (ps.isLilithPilot ? "eva_unit_01" : "eva_unit_00");

  // Personal Sync Affinity: piloting the EVA this player crafted or ran their 1st mission in grants superior sync & performance!
  const isPersonalAffinity = Boolean(ps.bondedEvaId && ps.bondedEvaId === evaId);
  const effectiveSyncRate = Math.min(100, ps.syncRate + (isPersonalAffinity ? 18 : 0));
  const tier = SPEC.evas.sync_rate_tiers.find(t => effectiveSyncRate >= t.min && effectiveSyncRate <= t.max)
    || SPEC.evas.sync_rate_tiers[2];

  const cond = getEvaCondition(evaId);

  // Real gameplay consequences per damaged subsystem (all 1.0 when repaired to 100%)
  const legFactor = 0.55 + 0.45 * (cond.legs / 100);                 // Leg damage -> up to -45% speed & dodge
  const armFactor = 0.60 + 0.40 * (cond.arms / 100);                 // Arm damage -> up to -40% attack effectiveness
  const weaponFactor = 0.65 + 0.35 * (cond.weapons / 100);           // Weapon damage -> up to -35% weapon output
  const energyFactor = 0.50 + 0.50 * (cond.energy / 100);            // Energy damage -> up to -50% battery & AT recharge
  let incomingDamageMult = 1.0 + 0.60 * ((100 - cond.structural) / 100); // Structural damage -> up to +60% vulnerability
  const syncUnstable = cond.syncInstability < 65;

  let dmgMult = tier.damage_mult * armFactor * weaponFactor;
  let spdMult = tier.speed_mult * legFactor;

  if (isPersonalAffinity) {
    dmgMult *= 1.15;
    spdMult *= 1.12;
    incomingDamageMult *= 0.90;
  }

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
    effectiveSyncRate,
    isPersonalAffinity,
    bondedEvaId: ps.bondedEvaId || null,
    subsystemCondition: { ...cond },
    syncTierLabel: tier.label,
    painTransfer: Boolean(tier.pain_transfer) || syncUnstable || (ps.traumaTier >= 5 && effectiveSyncRate >= 90),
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
  ws.evaHullHp = ws.evaHullHp || {};
  const curHull = typeof ws.evaHullHp[evaId] === "number" ? ws.evaHullHp[evaId] : EVA_MAX_HULL_HP;
  ws.evaHullHp[evaId] = Math.min(EVA_MAX_HULL_HP, Math.round(curHull + (EVA_MAX_HULL_HP * amount) / 100));
  if (ws.recovery.active) {
    ws.recovery.repairMissionsCompleted = (ws.recovery.repairMissionsCompleted || 0) + 1;
  }
  saveWorldState(ws);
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
    // Clear Entry Plug optical feed (400 ticks = 20s, refreshed every 5s so it NEVER strobe-flashes!)
    // + Invisibility (zero particles) hides pilot's Steve avatar cleanly INSIDE the EVA Entry Plug!
    if (typeof player.addEffect === "function") {
      player.addEffect("night_vision", 400, { amplifier: 0, showParticles: false });
      player.addEffect("invisibility", 400, { amplifier: 0, showParticles: false });
    }
    // Rain-proof tactical optical fog so rain/storms NEVER blind the EVA pilot or hide Angels!
    if (typeof player.runCommand === "function") {
      try { player.runCommand("fog @s remove eva_optical"); } catch {}
      try { player.runCommand("fog @s push ngtimpact:eva_tactical_clear_fog eva_optical"); } catch {}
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
 * Boards ANY EVA unit (open piloting for ALL players on EVA-00, EVA-01, EVA-02!):
 * - Auto-binds `ps.bondedEvaId` to whichever EVA the player crafted first or runs their 1st mission in (+Sync & performance!).
 * - Assigns one of the 3 pure solid-black ground umbilical cables automatically on deployment!
 * - Activates 180°/360° Entry Plug Glass Visor HUD & panoramic camera!
 */
export function boardEva(player, evaId, options = {}) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const unitSpec = SPEC.evas.units.find(u => u.id === evaId);
  if (!unitSpec) return { ok: false, reason: "unknown_eva" };

  // If power is out (blackout or unpowered) ONLY Unit 01 with Lilith pilot can still activate!
  if (ws.blackoutRemainingSec > 0 && !(evaId === "eva_unit_01" && ps.isLilithPilot)) {
    player.sendMessage("§c[NO POWER] §fGeofront Blackout active. Only Eva Unit 01's Lilith link can activate unpowered.");
    return { ok: false, reason: "blackout_unpowered" };
  }

  // Personal Sync Affinity: first EVA crafted or piloted becomes this pilot's superior-affinity EVA!
  if (!ps.bondedEvaId) {
    ps.bondedEvaId = evaId;
  }

  const cond = getEvaCondition(evaId);
  const energyFactor = 0.50 + 0.50 * (cond.energy / 100);
  const baseBattery = SPEC.evas.base_stats.internal_battery_seconds
    + (ps.specialities.includes("umbilical_power_engineering") ? 60 : 0);

  ps.pilotingEvaId = evaId;
  ps.evaMountedEntityDetected = Boolean(options.fromMountedEntity);
  ps.boardedAtTick = typeof options.currentTick === "number" ? options.currentTick : 0;
  ps.missedRideChecks = 0;
  ps.umbilicalConnected = ws.blackoutRemainingSec <= 0;
  ps.batteryTier = 1;
  ps.batterySecondsLeft = Math.max(60, Math.round(baseBattery * energyFactor));
  ps.berserkAutonomous = false;
  savePilotState(player, ps);

  // Initialize 1000 HP hull, clear shutdown lock if powered, and assign pure-black ground umbilical cable!
  getEvaHullHp(evaId);
  if (ws.evaShutdown && ps.umbilicalConnected) {
    ws.evaShutdown[evaId] = false;
    saveWorldState(ws);
  }
  const cable = assignUmbilicalCableToEva(evaId, player?.location);
  syncEvaEntityVisuals(player?.dimension, evaId, { umbilicalConnected: ps.umbilicalConnected, pose: 0 });

  const camMode = applyEvaPanoramicCamera(player, ps.evaCameraMode || "panoramic_visor");
  playEntryPlugSyncSequence(player, unitSpec);
  // Immediately trigger Entry Plug Glass Visor & Pixel-Art EVA Battle HUD on screen (0ms delay!)
  try {
    const uTok = evaId === "eva_unit_00" ? "§1§0" : (evaId === "eva_unit_02" ? "§1§2" : "§1§1");
    const hpSeg = Math.max(0, Math.min(10, Math.round((getEvaHullHp(evaId) / EVA_MAX_HULL_HP) * 10)));
    const hpHex = "0123456789a"[hpSeg];
    const pTok = ps.umbilicalConnected ? "§3§f" : "§3§a";
    const sTok = ps.umbilicalConnected ? "§5§a" : "§5§e";
    player.onScreenDisplay.setActionBar(
      `§e§v§a${uTok}§2§${hpHex}${pTok}${sTok}§r§d${evaId.replace("eva_unit_", "EVA-")} §8▪ §a${getEvaHullHp(evaId)} HP §8▪ ${ps.umbilicalConnected ? "§b⚡INF" : "§6🔋05:00"} §8▪ §fSYNC ${ps.syncRate}%`
    );
  } catch {}

  const panel = unitSpec.cockpit_panel;
  const affinityTag = ps.bondedEvaId === evaId
    ? "§a[PERSONAL AFFINITY UNIT: +18% Sync & Boosted Performance!]"
    : `§7[Cross-Unit Sync — Personal Bond: ${ps.bondedEvaId.replace("eva_unit_", "EVA-")}]`;
  player.sendMessage(
    `§9[${unitSpec.designation} — ${panel.theme_name}] §fSeated inside Entry Plug! ${affinityTag} ` +
    `§8| §fBlack Umbilical Cable #${cable.cableSlot} (${cable.pointId}, ${cable.maxRange}m) attached!`
  );
  triggerCutscene("CS-07", { title: `${unitSpec.designation} Online`, subtitle: `Cockpit Panel: ${panel.theme_name}` });
  return { ok: true, evaId, panel: panel.theme_name, cameraMode: camMode, cable, isPersonalAffinity: ps.bondedEvaId === evaId };
}

/**
 * Finds the nearest live EVA unit within 32 blocks (including EVAs spawned by teammates!)
 * and reliably mounts the player INSIDE its Entry Plug seat — 100% repeatable after dismounting!
 */
export function boardNearestEva(player) {
  if (!player || !player.dimension || !player.location) {
    return { ok: false, reason: "no_location" };
  }
  let bestEva = null;
  let bestDist = Infinity;
  try {
    const nearby = player.dimension.getEntities({
      location: player.location,
      maxDistance: 32,
      excludeTypes: ["minecraft:player"]
    });
    for (const ent of nearby) {
      if (!ent || typeof ent.typeId !== "string" || !ent.typeId.startsWith("ngtimpact:eva_unit_")) continue;
      // Skip EVAs currently occupied by another pilot
      try {
        const rideable = ent.getComponent && ent.getComponent("minecraft:rideable");
        if (rideable && typeof rideable.getRiders === "function") {
          const riders = rideable.getRiders();
          if (riders && riders.length > 0 && riders[0].id !== player.id) continue;
        }
      } catch {}
      const dx = (ent.location?.x ?? 0) - player.location.x;
      const dz = (ent.location?.z ?? 0) - player.location.z;
      const d = Math.hypot(dx, dz);
      if (d < bestDist) {
        bestDist = d;
        bestEva = ent;
      }
    }
  } catch {}

  if (!bestEva) {
    player.sendMessage("§c[ENTRY PLUG] §fNo vacant Evangelion found within 32 blocks! Stand near any EVA (yours or a teammate's) and try again.");
    return { ok: false, reason: "no_eva_nearby" };
  }

  const evaId = bestEva.typeId.replace("ngtimpact:", "");
  // Mount rider directly into the live EVA entity's Entry Plug seat!
  let mounted = false;
  try {
    const rideable = bestEva.getComponent && bestEva.getComponent("minecraft:rideable");
    if (rideable && typeof rideable.addRider === "function") {
      mounted = Boolean(rideable.addRider(player));
    }
  } catch {}
  if (!mounted) {
    try {
      player.runCommand(`ride @s start_riding @e[type=${bestEva.typeId},c=1,r=32] teleport_rider`);
      mounted = true;
    } catch {}
  }

  const res = boardEva(player, evaId, { fromMountedEntity: mounted, allowTeammateShare: true });
  if (res.ok) {
    const inv = countPlayerMaterials(player);
    if (!inv["eva_ctrl_primary_strike"]) {
      grantEvaHotbarControls(player);
    }
  }
  return { ...res, mounted, evaId };
}

/**
 * 10-tick Auto-Sync for ALL players in multiplayer!
 * Bedrock's native `minecraft:rideable` tap bypasses `playerInteractWithEntity`, which previously left
 * Players 2 & 3 riding an EVA with `pilotingEvaId === null` (unable to use Spear of Longinus or take EVA Hull HP).
 * This guarantees EVERY player who mounts ANY EVA (even a teammate's!) immediately enters full Entry Plug mode!
 */
export function syncMountedEvaPilot(player) {
  if (!player || typeof player.getComponent !== "function") return false;
  const ps = getPilotState(player);
  let ridingEntity = null;
  try {
    const riding = player.getComponent("minecraft:riding");
    ridingEntity = riding && riding.entityRidingOn ? riding.entityRidingOn : null;
  } catch {}

  if (ridingEntity && typeof ridingEntity.typeId === "string" && ridingEntity.typeId.startsWith("ngtimpact:eva_unit_")) {
    const evaId = ridingEntity.typeId.replace("ngtimpact:", "");
    if (ps.pilotingEvaId !== evaId) {
      const res = boardEva(player, evaId, { fromMountedEntity: true, allowTeammateShare: true });
      if (res.ok) {
        const inv = countPlayerMaterials(player);
        if (!inv["eva_ctrl_primary_strike"]) {
          grantEvaHotbarControls(player);
        }
      }
      return true;
    }
    if (!ps.evaMountedEntityDetected || (ps.missedRideChecks || 0) > 0) {
      ps.evaMountedEntityDetected = true;
      ps.missedRideChecks = 0;
      savePilotState(player, ps);
    }
    return false;
  }

  // Only exit Entry Plug after 3 consecutive unmounted checks (prevents transient tick glitches from kicking pilot out!)
  if (ps.pilotingEvaId && ps.evaMountedEntityDetected) {
    ps.missedRideChecks = (ps.missedRideChecks || 0) + 1;
    if (ps.missedRideChecks < 3) {
      savePilotState(player, ps);
      return false;
    }
    ejectFromEva(player, false, { skipStopRiding: true });
    return true;
  }
  return false;
}

export function ejectFromEva(player, emergency = false, options = {}) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) return false;
  const oldEva = ps.pilotingEvaId;
  ps.pilotingEvaId = null;
  ps.evaMountedEntityDetected = false;
  ps.missedRideChecks = 0;
  ps.atFieldActive = false;
  ps.berserkRemainingSec = 0;
  savePilotState(player, ps);
  try {
    if (player.camera && typeof player.camera.clear === "function") {
      player.camera.clear();
    }
    if (typeof player.removeEffect === "function") {
      player.removeEffect("night_vision");
      player.removeEffect("invisibility");
    }
    if (typeof player.runCommand === "function") {
      try { player.runCommand("fog @s remove eva_optical"); } catch {}
      if (!options.skipStopRiding) {
        try { player.runCommand("ride @s stop_riding"); } catch {}
      }
    }
  } catch {}
  playSoundSafe(player, "ngtimpact.sfx.entry_plug_hatch", { volume: 0.9 });
  player.sendMessage(emergency
    ? `§c[EMERGENCY EJECT] §fEntry Plug fired clear of ${oldEva}.`
    : `§b[DISEMBARK] §fEntry Plug extracted from ${oldEva}. §7(Use Operations Manual → 'Board Nearest EVA' or interact with EVA to re-enter anytime!)`);
  return true;
}

/**
 * Severs the pilot's pure-black Umbilical Cord, pops up "UMBILICAL CORD SEVERED",
 * hides the 3D cord on the EVA model, and starts the 05:00 internal battery timer!
 */
export function severUmbilicalCable(player) {
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId || !ps.umbilicalConnected) return false;
  const evaId = ps.pilotingEvaId;
  ps.umbilicalConnected = false;
  ps.batteryTier = 1;
  ps.batterySecondsLeft = SPEC.evas.base_stats.internal_battery_seconds
    + (ps.specialities.includes("umbilical_power_engineering") ? 60 : 0);
  savePilotState(player, ps);

  const ws = getWorldState();
  ws.behavioralFlags.cable_behavior = "frequent_disconnect";
  if (ws.umbilicalAssignments && ws.umbilicalAssignments[evaId]) {
    delete ws.umbilicalAssignments[evaId];
  }
  saveWorldState(ws);

  syncEvaEntityVisuals(player?.dimension, evaId, { umbilicalConnected: false });
  playSoundSafe(player, "ngtimpact.sfx.cable_snap", { volume: 1.0 });
  try {
    if (player.onScreenDisplay && typeof player.onScreenDisplay.setTitle === "function") {
      player.onScreenDisplay.setTitle("§4§lUMBILICAL CORD SEVERED", {
        subtitle: "§6INTERNAL BATTERY ACTIVE — 05:00 REMAINING (Walk to ground cable to reconnect!)",
        fadeInDuration: 4,
        stayDuration: 55,
        fadeOutDuration: 12
      });
    }
  } catch {}
  player.sendMessage("§4§l[UMBILICAL CORD SEVERED] §r§6Internal battery countdown started: §f05:00§6! Walk back to any ground power hub before 00:00 to reconnect!");
  broadcastRadioTransmission("maya", "Maya Ibuki", "Umbilical Cord severed! Switching to 5-minute internal battery reserves!", "§c");
  return true;
}

/**
 * Reconnects a detached EVA to the nearest ground pure-black umbilical cable hub (only before 0:00 shutdown!).
 */
export function reconnectUmbilicalCable(player, forcePoint = null) {
  const ps = getPilotState(player);
  const ws = getWorldState();
  if (!ps.pilotingEvaId) return { ok: false, reason: "not_piloting" };
  if (ws.evaShutdown?.[ps.pilotingEvaId]) {
    player.sendMessage("§c[POWER DEAD] §fEVA is already in 00:00 shutdown — external restart required!");
    return { ok: false, reason: "already_shutdown" };
  }
  const nearPoint = forcePoint || getNearestGroundUmbilicalPoint(player.location, 14);
  if (!nearPoint) {
    player.sendMessage("§e[CABLE RECONNECT] §fWalk closer to one of the 3 Ground Umbilical Power Hubs (black cable pillars) to plug back in!");
    return { ok: false, reason: "too_far_from_ground_hub" };
  }

  const cable = assignUmbilicalCableToEva(ps.pilotingEvaId, nearPoint);
  ps.umbilicalConnected = true;
  ps.batteryTier = 1;
  ps.batterySecondsLeft = SPEC.evas.base_stats.internal_battery_seconds;
  savePilotState(player, ps);

  syncEvaEntityVisuals(player?.dimension, ps.pilotingEvaId, { umbilicalConnected: true, pose: 0 });
  playSoundSafe(player, "ngtimpact.sfx.entry_plug_hatch", { volume: 0.9 });
  player.sendMessage(`§a[UMBILICAL RECONNECTED] §fPure-Black Cable #${cable.cableSlot} locked at §b${cable.pointId}§f! External power restored & battery reset to 05:00!`);
  return { ok: true, cable };
}

/**
 * 1-second tick for all piloted EVAs:
 * - Enforces pure-black ground umbilical cable range when connected (tethered to 44m unless detached!).
 * - Auto-reconnects detached EVAs when walking back to a ground umbilical cable hub before 00:00!
 * - Handles 00:00 EVA shutdown (pilot loses control while Angel keeps damaging the EVA!).
 * - Triggers Canon Lilith-Pilot-Only EVA-01 Autonomous Berserk at <= 35% HP!
 * - Renders Entry Plug 360° Glass Visor HUD (`§e§v§a` trigger) + top-left Vertical 1000 HP Bar + visual damage diagram + top-right 05:00 timer!
 */
export function tickPilotedEvaSecond(player, tickCount) {
  const ws = getWorldState();
  syncMountedEvaPilot(player);
  const ps = getPilotState(player);

  const activeEnc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(player.dimension, player.location);
  const bossLine = activeEnc && activeEnc.hp > 0 ? `\n${formatAngelBossBar(activeEnc)}` : "";

  if (!ps.pilotingEvaId) {
    if (tickCount % 20 === 0 || activeEnc) {
      const traumaTag = ps.traumaTier > 0 ? ` §8| §cTRM:${ps.traumaTier}` : "";
      player.onScreenDisplay.setActionBar(
        `§9[NERV] §fSYNC: §b${ps.syncRate}% §8| §fTOKYO-2: §e${ws.cityIntegrity}% §8| §fCYCLE ${ws.operationalCycle}${traumaTag}${bossLine}`
      );
    }
    return;
  }

  const evaId = ps.pilotingEvaId;
  const isShutdown = Boolean(ws.evaShutdown?.[evaId]);

  if (tickCount % 100 === 0) {
    try {
      if (typeof player.addEffect === "function") {
        player.addEffect("night_vision", 400, { amplifier: 0, showParticles: false });
        player.addEffect("invisibility", 400, { amplifier: 0, showParticles: false });
      }
    } catch {}
  }

  // Enforce ground umbilical cable tether range when connected, OR auto-reconnect if detached & walking over a ground hub!
  // CRITICAL: NEVER call player.teleport() while the player is actively riding an EVA — in Bedrock that throws the player out of the seat!
  let isActivelyRidingEva = false;
  try {
    const riding = player.getComponent && player.getComponent("minecraft:riding");
    isActivelyRidingEva = Boolean(riding && riding.entityRidingOn && typeof riding.entityRidingOn.typeId === "string" && riding.entityRidingOn.typeId.startsWith("ngtimpact:eva_unit_"));
  } catch {}
  if (ps.umbilicalConnected && !isShutdown && player.location) {
    const cable = ws.umbilicalAssignments?.[evaId];
    if (cable) {
      const dx = player.location.x - cable.x;
      const dz = player.location.z - cable.z;
      const dist = Math.hypot(dx, dz);
      const maxR = cable.maxRange || 44;
      if (dist > maxR && dist > 0.1) {
        if (isActivelyRidingEva) {
          // Smoothly auto-detach umbilical cable at full tension instead of teleporting & throwing the pilot out!
          severUmbilicalCable(player);
        } else {
          const clampedX = cable.x + (dx / dist) * (maxR - 1);
          const clampedZ = cable.z + (dz / dist) * (maxR - 1);
          try {
            if (typeof player.teleport === "function") {
              player.teleport({ x: clampedX, y: player.location.y, z: clampedZ });
            }
            if (tickCount % 40 === 0) {
              player.sendMessage(`§6[UMBILICAL CABLE LIMIT: ${maxR}m] §fCable taut at ${cable.pointId}! Use §c[Detach Umbilical Cord]§f to move freely (starts 05:00 battery)!`);
            }
          } catch {}
        }
      }
    }
  } else if (!ps.umbilicalConnected && !isShutdown && !ps.berserkAutonomous && ps.batterySecondsLeft > 0 && ps.batterySecondsLeft < 292 && player.location) {
    // Walking back to a ground cable hub before 0:00 automatically reconnects!
    const nearHub = getNearestGroundUmbilicalPoint(player.location, 8);
    if (nearHub) {
      reconnectUmbilicalCable(player, nearHub);
    }
  }

  // Sync whatever weapon/A.T. Field item the pilot holds in hand directly onto the 3D EVA (including EVA-00 Prone Sniper!)
  syncPilotHeldWeaponToEva(player, tickCount);

  // Tick 2-minute A.T. Field barrier duration & 15-second cooldown + Longinus recoil timer
  let psTimersChanged = false;
  if (ps.atFieldActive) {
    ps.atFieldRemainingSec = Math.max(0, (ps.atFieldRemainingSec ?? AT_FIELD_DURATION_SEC) - 1);
    psTimersChanged = true;
    if (ps.atFieldRemainingSec <= 0) {
      ps.atFieldActive = false;
      ps.atFieldCooldownSec = AT_FIELD_COOLDOWN_SEC;
      syncEvaEntityVisuals(player?.dimension, evaId, { umbilicalConnected: ps.umbilicalConnected, atFieldActive: false });
      try {
        player.sendMessage(`§e[A.T. FIELD EXPIRED] §f2-minute A.T. Field lowered — recharging (${AT_FIELD_COOLDOWN_SEC}s cooldown).`);
      } catch {}
    }
  } else if ((ps.atFieldCooldownSec || 0) > 0) {
    ps.atFieldCooldownSec = Math.max(0, ps.atFieldCooldownSec - 1);
    psTimersChanged = true;
  }
  if ((ps.longinusCooldownSec || 0) > 0) {
    ps.longinusCooldownSec = Math.max(0, ps.longinusCooldownSec - 1);
    psTimersChanged = true;
  }
  if (psTimersChanged) savePilotState(player, ps);

  // Handle internal 05:00 battery countdown when detached!
  if (!ps.umbilicalConnected && !isShutdown && !ps.berserkAutonomous) {
    if (ps.batterySecondsLeft > 0) {
      ps.batterySecondsLeft -= 1;
      if (ps.batterySecondsLeft === 120) {
        broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "Internal battery at 02:00. Walk back to a ground umbilical cable hub immediately!", "§6");
      } else if (ps.batterySecondsLeft === 60) {
        playSoundSafe(player, "ngtimpact.sfx.alert_klaxon", { volume: 0.75 });
      }
    }
    if (ps.batterySecondsLeft <= 0) {
      // 00:00 POWER-OUT SHUTDOWN! Pilot loses ALL control while Angel keeps attacking the EVA!
      ps.batterySecondsLeft = 0;
      ws.evaShutdown = ws.evaShutdown || {};
      ws.evaShutdown[evaId] = true;
      saveWorldState(ws);
      syncEvaEntityVisuals(player?.dimension, evaId, { umbilicalConnected: false, pose: 2 });
      playSoundSafe(player, "ngtimpact.sfx.alert_klaxon", { volume: 1.0 });
      try {
        if (typeof player.addEffect === "function") {
          player.addEffect("slowness", 200, { amplifier: 255, showParticles: false });
        }
        if (player.onScreenDisplay && typeof player.onScreenDisplay.setTitle === "function") {
          player.onScreenDisplay.setTitle("§4§lINTERNAL BATTERY DEPLETED", {
            subtitle: "§c00:00 — EVA SHUTDOWN! PILOT CONTROLS LOCKED!",
            fadeInDuration: 4,
            stayDuration: 60,
            fadeOutDuration: 10
          });
        }
      } catch {}
      player.sendMessage(`§4§l[EVA POWER SHUTDOWN — 00:00] §r§c${evaId.replace("eva_unit_", "EVA-")} shut down! You have NO control — the Angel is still attacking!`);
      broadcastRadioTransmission("maya", "Maya Ibuki", `${evaId.replace("eva_unit_", "EVA-")} internal battery at 00:00! Complete system shutdown — pilot controls non-responsive!`, "§4");
    }
    savePilotState(player, ps);
  }

  // While shut down (00:00), keep pilot movement locked & monitor Lilith-pilot EVA-01 35% HP Berserk awakening!
  const nowShutdown = Boolean(getWorldState().evaShutdown?.[evaId]);
  if (nowShutdown) {
    try {
      if (typeof player.addEffect === "function") {
        player.addEffect("slowness", 60, { amplifier: 255, showParticles: false });
      }
    } catch {}
    if (evaId === "eva_unit_01" && ps.isLilithPilot && getEvaHullHp("eva_unit_01") <= Math.round(EVA_MAX_HULL_HP * EVA_BERSERK_HP_RATIO)) {
      triggerCanonEva01Berserk(player, player?.dimension, tickCount);
      return;
    }
  }

  // Render Entry Plug 360° Glass Visor HUD — real dynamic pixel-art graphical bars driven via invisible hex tokens!
  const unitSpec = SPEC.evas.units.find(u => u.id === evaId);
  const unitCode = evaId.replace("eva_unit_", "EVA-");
  const stats = getEvaCombatStats(player, evaId);
  const timerStr = `${String(Math.floor(ps.batterySecondsLeft / 60)).padStart(2, "0")}:${String(ps.batterySecondsLeft % 60).padStart(2, "0")}`;
  const hpNow = getEvaHullHp(evaId);
  const hpPct = Math.max(0, Math.min(100, Math.round((hpNow / EVA_MAX_HULL_HP) * 100)));
  const hexMap = "0123456789a";
  const hpSeg = Math.max(0, Math.min(10, Math.round((hpNow / EVA_MAX_HULL_HP) * 10)));
  const unitTok = ps.berserkAutonomous
    ? "§1§c"
    : (evaId === "eva_unit_00" ? "§1§0" : (evaId === "eva_unit_02" ? "§1§2" : "§1§1"));
  const hpTok = `§2§${hexMap[hpSeg]}`;
  let pwrTok = "§3§f";
  if (ps.berserkAutonomous) {
    pwrTok = "§3§c";
  } else if (nowShutdown || ps.batterySecondsLeft <= 0) {
    pwrTok = "§3§e";
  } else if (!ps.umbilicalConnected) {
    const battSeg = Math.max(0, Math.min(10, Math.ceil((ps.batterySecondsLeft / 300) * 10)));
    pwrTok = `§3§${hexMap[battSeg]}`;
  }
  let bossTok = "";
  let bossShort = "";
  if (activeEnc && activeEnc.hp > 0) {
    const bMax = Math.max(1, activeEnc.maxHp || 1000);
    const bSeg = Math.max(0, Math.min(10, Math.ceil((activeEnc.hp / bMax) * 10)));
    const bPct = Math.max(0, Math.min(100, Math.round((activeEnc.hp / bMax) * 100)));
    bossTok = `§4§${hexMap[bSeg]}`;
    bossShort = ` §8▪ §c${(activeEnc.name || "ANGEL").toUpperCase()} ${bPct}%`;
  }
  const sev = getWorldState().evaSeveredLimbs?.[evaId] || {};
  const hasSeveredLimb = Boolean(sev.leftArm || sev.rightArm || sev.leftLeg || sev.rightLeg);
  const statusTok = nowShutdown
    ? "§5§4"
    : (hasSeveredLimb ? "§5§c" : (ps.umbilicalConnected ? "§5§a" : "§5§e"));

  const hudPrefix = `§e§v§a${unitTok}${hpTok}${pwrTok}${bossTok}${statusTok}§r`;
  const aimInfo = resolveCrosshairHitZone(player, activeEnc?.location);
  const hpCol = hpPct >= 70 ? "§a" : (hpPct >= 40 ? "§e" : "§c");
  const colorPrefix = unitSpec && unitSpec.id === "eva_unit_00" ? "§9" : (unitSpec && unitSpec.id === "eva_unit_02" ? "§c" : "§d");
  const powerShort = ps.berserkAutonomous
    ? "§4§lBERSERK 400%"
    : (nowShutdown
      ? "§4§l00:00 LOCKOUT"
      : (ps.umbilicalConnected ? "§b⚡INF" : `§6🔋${timerStr}`));
  const aimShort = aimInfo.zone === "core" ? "§c⊕CORE" : "§e⊕LIMB";
  const atBadge = ps.atFieldActive
    ? ` §8▪ §6🛡AT ${String(Math.floor((ps.atFieldRemainingSec || 0) / 60)).padStart(2, "0")}:${String((ps.atFieldRemainingSec || 0) % 60).padStart(2, "0")}`
    : ((ps.atFieldCooldownSec || 0) > 0 ? ` §8▪ §7🛡CD ${ps.atFieldCooldownSec}s` : "");
  const proneBadge = ps.proneSniperActive ? " §8▪ §b🎯PRONE-SNIPER" : "";
  // Strictly private individual unit order badge — shown ONLY to THIS EVA's pilot, NEVER to other EVAs!
  const myPrivateCmd = ws.unitCommands?.[evaId];
  const privateCmdBadge = myPrivateCmd && !myPrivateCmd.completed
    ? ` §8▪ §b📋${myPrivateCmd.progress}%`
    : "";
  const sleekTicker = `${hudPrefix}${colorPrefix}${unitCode} §8▪ ${hpCol}${hpNow} HP §8▪ ${powerShort} §8▪ §fSYNC ${stats.effectiveSyncRate}%${stats.isPersonalAffinity ? "§a★" : ""}${atBadge}${proneBadge}${privateCmdBadge} §8▪ ${aimShort}${bossShort}`;

  if (ws.blackoutRemainingSec > 0 && !(ps.isLilithPilot && evaId === "eva_unit_01")) {
    player.onScreenDisplay.setActionBar(`${hudPrefix}§8[HUD OFFLINE — BLACKOUT ACTIVE — USE ILLUMINATION FLARES]`);
  } else {
    player.onScreenDisplay.setActionBar(sleekTicker);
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
  syncMountedEvaPilot(player);
  const ps = getPilotState(player);
  if (!ps.pilotingEvaId) {
    player.sendMessage("§7Board an EVA unit first to use Cockpit Control Modules.");
    return false;
  }

  const ws = getWorldState();
  // Pilot has ZERO control during 00:00 Power-Out Shutdown or Autonomous EVA-01 Berserk!
  if (ws.evaShutdown?.[ps.pilotingEvaId] || ps.berserkAutonomous) {
    player.sendMessage(
      ps.berserkAutonomous
        ? "§4[CONTROLS LOCKED — BERSERK] §cEVA-01 is operating autonomously! Pilot input rejected!"
        : "§4[CONTROLS LOCKED — 00:00 SHUTDOWN] §cInternal battery depleted! EVA is unresponsive!"
    );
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
      const enc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(player.dimension, player.location);
      const aim = resolveCrosshairHitZone(player, enc?.location);
      const totalDmg = Math.max(4, Math.round(baseDmg * stats.damageMultiplier * aim.multiplier));
      playSoundSafe(player, "ngtimpact.sfx.prog_knife_extend", { volume: 0.85 });
      if (enc) {
        const res = damageActiveAngel(player, totalDmg, ps.equippedWeapon, player.dimension, currentTick);
        player.sendMessage(`§b[PRIMARY STRIKE — ${aim.label}] §f${ps.equippedWeapon} hit ${enc.spec.name} for §e${totalDmg} DMG§f${res.remainingHp !== undefined ? ` (${res.remainingHp}/${enc.maxHp} HP)` : ""}!`);
        if (res && res.triggerInstrumentality && typeof onTriggerInstrumentality === "function") {
          onTriggerInstrumentality(currentTick);
        }
      } else {
        player.sendMessage(`§b[PRIMARY STRIKE] §fExecuted ${ps.equippedWeapon} combo (§e${totalDmg} DMG§f).`);
      }
      return true;
    }
    case "ngtimpact:eva_ctrl_grapple": {
      const enc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(player.dimension, player.location);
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
      if (ps.pilotingEvaId !== "eva_unit_00") {
        player.sendMessage("§c[EVA-00 EXCLUSIVE SNIPER] §fOnly §9EVA-00§f can assume the prone/sleeping Positron Sniper stance! Use the Pallet Rifle or Progressive Knife on EVA-01/EVA-02.");
        return false;
      }
      ps.proneSniperActive = true;
      ps.equippedWeapon = "positron_rifle";
      savePilotState(player, ps);
      syncEvaEntityVisuals(player.dimension, "eva_unit_00", { umbilicalConnected: ps.umbilicalConnected, pose: 3, heldWeapon: 3, atFieldActive: ps.atFieldActive });
      const enc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(player.dimension, player.location);
      const stats = getEvaCombatStats(player);
      const aim = resolveCrosshairHitZone(player, enc?.location);
      const shotDmg = Math.max(20, Math.round(240 * stats.damageMultiplier * aim.multiplier));
      playSoundSafe(player, "ngtimpact.sfx.positron_charge", { volume: 0.95 });
      if (enc) {
        neutralizeAngelAtField(player, "N");
        const res = damageActiveAngel(player, shotDmg, "positron_rifle", player.dimension, currentTick);
        player.sendMessage(`§b[EVA-00 PRONE POSITRON SNIPER — ${aim.label}] §fFocused railgun beam hit ${enc.spec.name} (§e${shotDmg} DMG§f${res.remainingHp !== undefined ? `, ${res.remainingHp}/${enc.maxHp} HP` : ""})!`);
        if (res && res.triggerInstrumentality && typeof onTriggerInstrumentality === "function") {
          onTriggerInstrumentality(currentTick);
        }
      } else {
        player.sendMessage("§b[EVA-00 PRONE POSITRON SNIPER] §fUnit-00 braced in prone sniper position — capacitors charged!");
      }
      return true;
    }
    case "ngtimpact:eva_ctrl_at_field":
      return activateEvaAtField(player, currentTick).ok;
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
      if (ps.umbilicalConnected) {
        return severUmbilicalCable(player);
      } else {
        return reconnectUmbilicalCable(player).ok;
      }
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
  const hullHp = ps.pilotingEvaId ? getEvaHullHp(ps.pilotingEvaId) : EVA_MAX_HULL_HP;
  const stats = getEvaCombatStats(player, ps.pilotingEvaId);
  const dmgDiagram = ps.pilotingEvaId ? formatEvaDamageDiagram(ps.pilotingEvaId) : "";
  const timerStr = `${String(Math.floor(ps.batterySecondsLeft / 60)).padStart(2, "0")}:${String(ps.batterySecondsLeft % 60).padStart(2, "0")}`;
  const form = new ActionFormData()
    .title(unitSpec ? `§9╔ ${unitSpec.designation} VISOR HUD ╗` : "§9╔ EVA ENTRY PLUG VISOR ╗")
    .body(
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `§bUNIT: §f${unitSpec ? unitSpec.cockpit_panel.theme_name : "ENTRY PLUG"}\n` +
      `§bEVA HULL HP: §a${hullHp}/${EVA_MAX_HULL_HP} §8| §bSYNC: §e${stats.effectiveSyncRate}%${stats.isPersonalAffinity ? " §a(AFFINITY)" : ""}\n` +
      `§bPOWER: ${ps.umbilicalConnected ? "§aBLACK UMBILICAL LINKED" : `§cINTERNAL BATTERY ${timerStr}`}\n` +
      `§bDAMAGE: ${dmgDiagram}\n` +
      `§bWEAPON: §e${ps.equippedWeapon}\n` +
      `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`
    )
    .button(ps.umbilicalConnected ? "Detach Umbilical Cord" : "Reconnect Ground Cord", "textures/items/eva_ctrl_cable_toggle")
    .button("Launch from Central Dogma", "textures/items/eva_ctrl_primary_strike")
    .button("Toggle A.T. Field", "textures/items/eva_ctrl_at_field")
    .button("Switch 1st / 3rd POV", "textures/items/sync_crystal")
    .button("Radio Tactical Ping", "textures/items/eva_ctrl_radio_panel")
    .button("Emergency Eject", "textures/items/eva_ctrl_eject");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      if (ps.umbilicalConnected) severUmbilicalCable(player);
      else reconnectUmbilicalCable(player);
    } else if (res.selection === 1 && ps.pilotingEvaId) {
      launchEvaFromCentralDogma(player, ps.pilotingEvaId, player.dimension);
    } else if (res.selection === 2) {
      activateEvaAtField(player, currentTick, { toggleOff: ps.atFieldActive });
    } else if (res.selection === 3) {
      toggleEvaCameraMode(player);
    } else if (res.selection === 4) {
      broadcastRadioTransmission("shigeru", `PILOT ${player.name}`, "Holding perimeter — requesting Angel telemetry!", "§b");
    } else if (res.selection === 5) {
      ejectFromEva(player, true);
    }
  }).catch(() => {});
}

/**
 * Grants direct handheld EVA weapons & A.T. Field Emitter + Cockpit Controls cleanly when launching/boarding!
 * Holding any weapon/A.T. Field item in hand makes the giant 3D EVA visibly equip and use that weapon!
 */
export function grantEvaHotbarControls(player) {
  const ps = getPilotState(player);
  const ctrls = [
    "ngtimpact:at_field_emitter",
    "ngtimpact:progressive_knife",
    "ngtimpact:pallet_rifle",
    ...(ps.pilotingEvaId === "eva_unit_00" ? ["ngtimpact:positron_rifle"] : []),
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
 * Distinct EVA Weapon Tiers (NOT same damage level!):
 * - A.T. Field Emitter: 45 base DMG pulse + 2-minute 3D octagonal barrier (15s cooldown, absorbs 65% Angel damage)
 * - Progressive Knife: 75 base DMG close-combat melee (<= 18 blocks)
 * - Pallet Rifle (ALL EVAs): 105 base DMG ranged burst (<= 68 blocks) with visible muzzle/tracer trail
 * - A.T. Field Blade: 135 base DMG close-mid energy slash (<= 22 blocks)
 * - Positron Sniper Rifle (STRICTLY EVA-00 ONLY — Prone/"Sleeping" Sniper Stance!): 240 base DMG railgun (<= 140 blocks)
 * - Spear of Longinus (ALL EVAs, HUGE PENALTY!): 420 base DMG A.T.-piercing lance (-45% Sync, -180s Battery, -250 EVA HP recoil, +1 Trauma, 60s lockout!)
 */
export const EVA_WEAPON_SPECS = {
  progressive_knife: { label: "Progressive Knife (PKN-01C)", baseDmg: 75,  range: 18,  sfx: "ngtimpact.sfx.prog_knife_extend", breaksAt: true,  evaOnly: false, eva00Only: false, particle: "minecraft:critical_hit_emitter" },
  pallet_rifle:      { label: "NERV Pallet Rifle",          baseDmg: 105, range: 68,  sfx: "ngtimpact.sfx.pallet_rifle_fire", breaksAt: false, evaOnly: true,  eva00Only: false, particle: "minecraft:basic_smoke_particle" },
  at_field_blade:    { label: "A.T. Field Energy Blade",    baseDmg: 135, range: 22,  sfx: "ngtimpact.sfx.at_field_deploy",   breaksAt: true,  evaOnly: true,  eva00Only: false, particle: "minecraft:totem_particle" },
  positron_rifle:    { label: "Positron Sniper Rifle",      baseDmg: 240, range: 140, sfx: "ngtimpact.sfx.positron_charge",   breaksAt: true,  evaOnly: true,  eva00Only: true,  particle: "minecraft:endrod" },
  spear_of_longinus: { label: "Spear of Longinus",          baseDmg: 420, range: 110, sfx: "ngtimpact.sfx.at_field_shatter",  breaksAt: true,  evaOnly: true,  eva00Only: false, particle: "minecraft:lava_particle", hugePenalty: true }
};

function spawnWeaponBeamParticles(player, particleId, steps = 8, stepDist = 2.5) {
  try {
    if (!player?.dimension || typeof player.dimension.spawnParticle !== "function" || !player.location) return;
    const loc = player.location;
    const dir = typeof player.getViewDirection === "function" ? player.getViewDirection() : { x: 0, y: 0, z: 1 };
    for (let i = 1; i <= steps; i++) {
      player.dimension.spawnParticle(particleId, {
        x: loc.x + dir.x * (i * stepDist),
        y: loc.y + 4.5 + dir.y * (i * stepDist),
        z: loc.z + dir.z * (i * stepDist)
      });
    }
  } catch {}
}

/**
 * Handles direct handheld use of ALL EVA weapons & A.T. Field Emitter — holding the item in hand while piloting
 * makes the giant 3D EVA equip and use that exact weapon!
 */
export function handleDirectWeaponUse(player, itemId, currentTick, hitZoneOverride = null) {
  const weaponKey = itemId.replace("ngtimpact:", "");
  if (weaponKey === "at_field_emitter") {
    return activateEvaAtField(player, currentTick);
  }
  const spec = EVA_WEAPON_SPECS[weaponKey];
  if (!spec) return { ok: false, reason: "unknown_weapon" };

  syncMountedEvaPilot(player);
  const ps = getPilotState(player);
  const ws = getWorldState();
  const inEva = Boolean(ps.pilotingEvaId);
  if (inEva && (ws.evaShutdown?.[ps.pilotingEvaId] || ps.berserkAutonomous)) {
    player.sendMessage(
      ps.berserkAutonomous
        ? "§4[CONTROLS LOCKED — BERSERK] §cEVA-01 is acting autonomously — weapons locked!"
        : "§4[CONTROLS LOCKED — 00:00 SHUTDOWN] §cInternal battery depleted — weapons offline!"
    );
    return { ok: false, reason: ps.berserkAutonomous ? "berserk_autonomous" : "eva_shutdown", weapon: weaponKey };
  }
  if (spec.evaOnly && !inEva) {
    player.sendMessage(`§c[EVA REQUIRED] §f${spec.label} is an EVA-scale weapon! Board an Evangelion Entry Plug first to wield it.`);
    return { ok: false, reason: "requires_eva", weapon: weaponKey };
  }

  // Strictly enforce EVA-00 ONLY for the Prone / "Sleeping" Positron Sniper Rifle!
  if (spec.eva00Only && ps.pilotingEvaId !== "eva_unit_00") {
    player.sendMessage("§c[EVA-00 EXCLUSIVE SNIPER] §fOnly §9EVA-00§f can aim and fire the Positron Sniper Rifle in its prone/sleeping sniper position! EVA-01 & EVA-02 use the Pallet Rifle, Progressive Knife, A.T. Field, or Spear.");
    return { ok: false, reason: "eva_00_only_sniper", weapon: weaponKey, evaId: ps.pilotingEvaId };
  }

  // Spear of Longinus Recoil Lockout Guard
  if (spec.hugePenalty && (ps.longinusCooldownSec || 0) > 0) {
    player.sendMessage(`§4[SPEAR RECOIL LOCKOUT] §cNeural pathways still recovering from the Spear of Longinus! Wait §e${ps.longinusCooldownSec}s§c.`);
    return { ok: false, reason: "longinus_cooldown", cooldownSec: ps.longinusCooldownSec, weapon: weaponKey };
  }

  if (inEva) {
    ps.equippedWeapon = weaponKey;
    if (weaponKey === "positron_rifle" && ps.pilotingEvaId === "eva_unit_00") {
      ps.proneSniperActive = true;
    }
    savePilotState(player, ps);
    syncEvaEntityVisuals(player.dimension, ps.pilotingEvaId, {
      umbilicalConnected: ps.umbilicalConnected,
      pose: ps.proneSniperActive ? 3 : 0,
      heldWeapon: HELD_WEAPON_PROP_MAP[weaponKey] || (weaponKey === "at_field_blade" ? 1 : 0),
      atFieldActive: Boolean(ps.atFieldActive)
    });
  }

  const enc = getActiveEncounter() || ensureActiveEncounterForNearbyAngels(player.dimension, player.location);
  const aim = resolveCrosshairHitZone(player, enc?.location, hitZoneOverride);
  const mult = inEva ? getEvaCombatStats(player).damageMultiplier : 0.75;
  const totalDmg = Math.max(4, Math.round(spec.baseDmg * mult * (weaponKey === "spear_of_longinus" ? 1.0 : aim.multiplier)));
  playSoundSafe(player, spec.sfx, { volume: 0.9 });
  spawnWeaponBeamParticles(player, spec.particle, weaponKey === "positron_rifle" ? 14 : 6, weaponKey === "positron_rifle" ? 4.0 : 2.2);

  // HUGE CANON PENALTY FOR UNLEASHING THE SPEAR OF LONGINUS (applied AFTER impact so victory recharge cannot erase the backlash!)
  const applyLonginusBacklash = () => {
    if (!spec.hugePenalty || !inEva) return null;
    const beforeState = getPilotState(player);
    const syncBefore = beforeState.syncRate ?? 45;
    const syncAfter = adjustSyncRate(player, -45);
    const pLatest = getPilotState(player);
    pLatest.batterySecondsLeft = Math.max(15, (pLatest.batterySecondsLeft ?? 300) - 180);
    pLatest.longinusCooldownSec = 60;
    savePilotState(player, pLatest);
    tryAddTrauma(player, "spear_of_longinus_recoil");
    // Heavy structural recoil damage (-250 HP) directly to the wielding EVA!
    damageEvaHull(player, ps.pilotingEvaId, 250, "Spear of Longinus Backlash", currentTick, "rightArm");
    player.sendMessage("§4§l[SPEAR OF LONGINUS PENALTY] §r§cMASSIVE BACKLASH! Sync -45% | Battery -03:00 | EVA Recoil -250 HP | Trauma +1 | 60s Neural Lockout!");
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", `WARNING! ${player.name} unleashed the Spear of Longinus — severe neural backlash (-45% Sync) and -250 HP structural arm recoil on ${ps.pilotingEvaId.toUpperCase()}!`, "§4");
    return {
      syncLost: Math.max(0, syncBefore - syncAfter),
      batteryDrainedSec: 180,
      evaRecoilDamage: 250,
      cooldownSec: 60,
      traumaApplied: true
    };
  };

  if (enc) {
    // Enforce close-combat range check for Progressive Knife vs Angels that are far away (unless mock has identical origin)
    const distToAngel = (player.location && enc.location)
      ? Math.hypot((player.location.x ?? 0) - (enc.location.x ?? 0), (player.location.z ?? 0) - (enc.location.z ?? 0))
      : 0;
    if (weaponKey === "progressive_knife" && distToAngel > spec.range + 6) {
      player.sendMessage(`§e[TOO FAR FOR PROG KNIFE] §f${enc.spec.name} is §c${Math.round(distToAngel)}m§f away — close to within §a${spec.range}m§f for melee combat or switch to the Pallet Rifle!`);
      return { ok: false, reason: "out_of_melee_range", distance: Math.round(distToAngel), maxRange: spec.range, weapon: weaponKey };
    }

    if (spec.breaksAt) neutralizeAngelAtField(player, "N");
    const res = damageActiveAngel(player, totalDmg, weaponKey, player.dimension, currentTick);
    const longinusPenalty = applyLonginusBacklash();
    const stanceTag = ps.proneSniperActive && weaponKey === "positron_rifle" ? "PRONE SNIPER — " : "";
    player.sendMessage(
      `§b[${stanceTag}${spec.label.toUpperCase()} — ${aim.label}] §fHit ${enc.spec.name}: §e${totalDmg} DMG` +
      `${res.remainingHp !== undefined ? ` §7(${res.remainingHp}/${enc.maxHp} HP)` : ""}`
    );
    return {
      ok: true,
      weapon: weaponKey,
      damage: totalDmg,
      hitZone: aim.zone,
      proneSniper: Boolean(ps.proneSniperActive && weaponKey === "positron_rifle"),
      longinusPenalty,
      hitAngel: true,
      ...res
    };
  }
  const longinusPenalty = applyLonginusBacklash();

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
  // Personal Sync Affinity: crafting an EVA binds it as this player's bonded personal EVA!
  const psBuilder = getPilotState(player);
  if (!psBuilder.bondedEvaId) {
    psBuilder.bondedEvaId = evaId;
    savePilotState(player, psBuilder);
  }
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

      // EVA-00 activation starts the authored, fixed first-arrival window from campaign.json.
      const initialAngelId = SPEC.campaign?.initial_angel_id || "sachiel";
      if (evaId === "eva_unit_00" && !ws.campaignSchedule.nextAngelId
        && !(ws.angelsDefeated || []).includes(initialAngelId)) {
        const delayDays = Number(SPEC.campaign?.first_angel_delay_days || 10);
        const now = Math.max(Number(ws.campaignClockTicks || 0), Number(currentTick || 0));
        ws.campaignSchedule.active = true;
        ws.campaignSchedule.ready = false;
        ws.campaignSchedule.readyAnnounced = false;
        ws.campaignSchedule.stageIndex = Math.max(0, (SPEC.campaign?.angel_order || []).indexOf(initialAngelId));
        ws.campaignSchedule.nextAngelId = initialAngelId;
        ws.campaignSchedule.nextAngelDueTick = now + delayDays * TICKS_PER_CAMPAIGN_DAY;
        ws.campaignSchedule.daysRemaining = delayDays;
        ws.campaignSchedule.final20DayPrepActive = false;
        broadcastRadioTransmission(
          "maya",
          "Maya Ibuki",
          `§c[MAGI RADAR ALERT] EVA-00 activation detected! Pattern Blue projected in §e${delayDays} Minecraft Days§c — ${initialAngelId} inbound. Gather supplies and train on the Dummy System.`,
          "§c"
        );
      }
    }
  }
  ws.evaAssemblyJobs = jobs;
  saveWorldState(ws);
  return completed;
}

/**
 * Dummy System Training Session — increases pilot Sync Rate by +10% per session (between Angel fights).
 */
export function trainWithDummySystem(player, currentTick = 0) {
  const ps = getPilotState(player);
  if ((currentTick - (ps.lastDummyTrainTick ?? -999)) < 20) {
    return { ok: false, reason: "cooldown", syncRate: ps.syncRate };
  }
  const before = ps.syncRate ?? 45;
  const after = Math.min(100, before + 10);
  ps.syncRate = after;
  ps.peakSyncRate = Math.max(ps.peakSyncRate ?? 45, after);
  ps.dummySessionsCompleted = (ps.dummySessionsCompleted || 0) + 1;
  ps.lastDummyTrainTick = currentTick;
  savePilotState(player, ps);

  try {
    player.playSound("note.pling", { volume: 0.9, pitch: 1.35 });
    player.sendMessage(
      `§b[DUMMY SYSTEM TRAINING] §aSync Rate increased: §f${before}% -> §e${after}% §7(+10% | Sessions: ${ps.dummySessionsCompleted})`
    );
  } catch {}
  return { ok: true, before, after, delta: after - before, sessions: ps.dummySessionsCompleted };
}

/**
 * Strict 1-EVA Volcano Mission Entry — equips the Volcano Thermal Prog Suit on ONLY 1 EVA (EVA-01 or EVA-02).
 */
export function deployVolcanoMissionEva(player, evaId = null, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const chosenEva = evaId || ps.pilotingEvaId || (ws.evaAssembled.eva_unit_01 ? "eva_unit_01" : (ws.evaAssembled.eva_unit_02 ? "eva_unit_02" : null));
  const volcanoMissionId = SPEC.campaign?.volcano_mission_id || "sandalphon";
  const campaignNow = Math.max(Number(ws.campaignClockTicks || 0), Number(currentTick || 0));
  const volcanoDueTick = Number(ws.campaignSchedule?.nextAngelDueTick || 0);

  if (ws.campaignSchedule?.nextAngelId !== volcanoMissionId) {
    return { ok: false, reason: "volcano_mission_not_scheduled", message: "§6[HAKONE OPERATION LOCKED] §fNERV has not scheduled Sandalphon's Mount Hakone chapter yet." };
  }
  if (campaignNow < volcanoDueTick) {
    const daysLeft = Math.ceil((volcanoDueTick - campaignNow) / TICKS_PER_CAMPAIGN_DAY);
    return { ok: false, reason: "volcano_mission_not_due", message: `§6[HAKONE OPERATION] §fMAGI projects the caldera descent in ${daysLeft} Minecraft day(s). Prepare equipment; deployment is not authorized yet.` };
  }

  if (!chosenEva || (chosenEva !== "eva_unit_01" && chosenEva !== "eva_unit_02")) {
    return {
      ok: false,
      reason: "eva_01_or_02_required",
      message: "§cOnly EVA-01 or EVA-02 (once built) can equip the Volcano Thermal Prog Suit for the Volcano mission!"
    };
  }
  if (!ws.evaAssembled?.[chosenEva]) {
    return { ok: false, reason: "eva_not_assembled", message: `§c${chosenEva.toUpperCase()} must be assembled before it can enter the Hakone caldera.` };
  }
  if (ws.campaignSchedule.volcanoEvaId && ws.campaignSchedule.volcanoEvaId !== chosenEva) {
    return {
      ok: false,
      reason: "volcano_single_eva_limit",
      assignedEva: ws.campaignSchedule.volcanoEvaId,
      message: `§c[VOLCANO SAFETY LOCK] Only 1 EVA can enter the Volcano! ${ws.campaignSchedule.volcanoEvaId.toUpperCase()} is already deployed inside with the Prog Suit.`
    };
  }

  ws.campaignSchedule.volcanoMissionActive = true;
  ws.campaignSchedule.volcanoEvaId = chosenEva;
  ws.campaignSchedule.ready = true;
  ws.campaignSchedule.readyAnnounced = false;
  ps.volcanoProgSuitEquipped = true;
  saveWorldState(ws);
  savePilotState(player, ps);

  try {
    player.addEffect("fire_resistance", 24000, { amplifier: 1, showParticles: false });
    player.onScreenDisplay?.setTitle("§6VOLCANO PROG SUIT ACTIVE", {
      subtitle: `§e${chosenEva.toUpperCase()} — Descending into Mt. Hakone Caldera (1-EVA Thermal Spec)`,
      fadeInDuration: 10,
      stayDuration: 60,
      fadeOutDuration: 20
    });
    if (ws.volcanoOrigin) {
      player.teleport({ x: ws.volcanoOrigin.x, y: ws.volcanoOrigin.y + 2, z: ws.volcanoOrigin.z });
    }
  } catch {}

  broadcastRadioTransmission(
    "ritsuko",
    "Ritsuko Akagi",
    `${chosenEva.toUpperCase()} sealed inside D-Type Volcano Prog Suit! Only 1 EVA can operate at this depth — neutralize the whale-like Angel inside the magma chamber to unlock NERV's Positron & Pallet Rifles!`,
    "§6"
  );
  return { ok: true, evaId: chosenEva, progSuitEquipped: true };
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

/**
 * Autonomous AI NPC Co-Pilot Engine for 1-to-3 Player Story Parity!
 * - When 1 human plays (Shinji in EVA-01), AI NPC Rei pilots EVA-00 and AI NPC Asuka pilots EVA-02.
 * - When 2 humans play (Shinji in EVA-01, Rei in EVA-00), AI NPC Asuka pilots EVA-02.
 * - When 3 humans play, all 3 EVAs are human-controlled (0 AI overrides).
 * AI NPC EVAs smoothly maneuver, face the active Angel, obey their Private Individual Orders & Common Squad Orders,
 * fire Positron Sniper / Prog Knife attacks dealing real combat damage, and never glitch or clip underground!
 */
export function tickNpcCoPilotEvas(dimension, currentTick = 0) {
  const players = world.getAllPlayers ? world.getAllPlayers() : [];
  const dim = dimension || players[0]?.dimension;
  if (!dim || typeof dim.getEntities !== "function") return { activeNpcUnits: [], attacks: 0 };

  const squad = syncSquadNpcFill();
  const ws = getWorldState();
  const enc = getActiveEncounter();
  const humanPilotedUnits = new Set(players.map(p => getPilotState(p).pilotingEvaId).filter(Boolean));
  const activeNpcUnits = [];
  let attacks = 0;

  const npcProfiles = {
    eva_unit_00: { pilotName: "Rei Ayanami (AI)", range: 20, strafeSign: -1, weaponId: "positron_rifle", dmg: 16, attackMod: 60, color: "§b" },
    eva_unit_01: { pilotName: "Shinji Ikari (AI)", range: 10, strafeSign: 1, weaponId: "progressive_knife", dmg: 18, attackMod: 50, color: "§d" },
    eva_unit_02: { pilotName: "Asuka Langley (AI)", range: 9, strafeSign: 1, weaponId: "progressive_knife", dmg: 18, attackMod: 50, color: "§c" }
  };

  for (const unitId of squad.npcUnits) {
    // Never hijack an EVA that a human player is currently seated in!
    if (humanPilotedUnits.has(unitId)) continue;
    if (ws.evaShutdown?.[unitId]) continue;

    let evaEnt = null;
    try {
      const found = dim.getEntities({ type: `ngtimpact:${unitId}` });
      if (found && found.length > 0) evaEnt = found[0];
    } catch {}
    if (!evaEnt || evaEnt.removed) continue;

    activeNpcUnits.push(unitId);
    const prof = npcProfiles[unitId] || npcProfiles.eva_unit_00;
    const cur = evaEnt.location || { x: 0, y: 70, z: 0 };
    const commonManeuver = ws.commonCommand?.maneuver || null;

    if (enc && enc.hp > 0 && enc.battleState === "ACTIVE" && enc.location) {
      const regrouping = commonManeuver === "regroup_dogma" && Boolean(ws.hqOrigin);
      const tgt = regrouping
        ? {
            x: ws.hqOrigin.x + (unitId === "eva_unit_00" ? -10 : 10),
            y: Math.max(-58, ws.hqOrigin.y + 1),
            z: ws.hqOrigin.z + 18
          }
        : enc.location;
      const dx = tgt.x - cur.x;
      const dz = tgt.z - cur.z;
      const dist = Math.hypot(dx, dz) || 1;
      let desiredRange = prof.range;
      if (commonManeuver === "converge_core") desiredRange = 8;
      else if (commonManeuver === "yashima_formation") desiredRange = unitId === "eva_unit_00" ? 12 : 22;

      const perpX = (-dz / dist) * prof.strafeSign;
      const perpZ = (dx / dist) * prof.strafeSign;
      let vx = 0;
      let vz = 0;
      if (regrouping) {
        const approach = dist > 0.75 ? Math.min(0.09, dist * 0.018) : 0;
        vx = (dx / dist) * approach;
        vz = (dz / dist) * approach;
      } else if (dist > desiredRange + 2) {
        const approach = Math.min(0.11, Math.max(0.035, (dist - desiredRange) * 0.025));
        vx = (dx / dist) * approach + perpX * 0.024;
        vz = (dz / dist) * approach + perpZ * 0.024;
      } else if (dist < desiredRange - 3) {
        vx = -(dx / dist) * 0.045 + perpX * 0.045;
        vz = -(dz / dist) * 0.045 + perpZ * 0.045;
      } else {
        // Slow, continuous orbit; no multi-block AI teleporting between ticks.
        vx = perpX * 0.055;
        vz = perpZ * 0.055;
      }

      const safeNx = Number.isFinite(cur.x + vx * 10) ? cur.x + vx * 10 : cur.x;
      const safeNz = Number.isFinite(cur.z + vz * 10) ? cur.z + vz * 10 : cur.z;
      const safeNy = Number.isFinite(cur.y) ? Math.max(-58, Math.min(280, cur.y)) : 70;
      steerEntitySmoothly(evaEnt, { x: vx, y: 0, z: vz }, cur, tgt, {
        fallbackStep: 0.35,
        fallbackTicks: 10,
        maxTurnDegrees: 8
      });

      // The common regroup maneuver ends at Central Dogma and suspends combat until the next order.
      if (regrouping) continue;

      // Autonomous AI NPC combat strike + silent progress on THIS NPC EVA's private individual order!
      if (currentTick > 0 && currentTick % prof.attackMod === 0 && dist <= prof.range + 18) {
        attacks += 1;
        const proxyPilot = players[0] || {
          id: `npc_${unitId}`,
          name: prof.pilotName,
          location: { x: safeNx, y: safeNy, z: safeNz },
          dimension: dim,
          sendMessage: () => {}
        };
        try {
          if (enc.atFieldUp) {
            neutralizeAngelAtField(proxyPilot, unitId === "eva_unit_00" ? "W" : "E");
          }
          damageActiveAngel(proxyPilot, prof.dmg, prof.weaponId, dim, currentTick);
          advanceUnitCommandProgress(unitId, 20, currentTick);
        } catch {}
      }
    }
  }

  return { activeNpcUnits, attacks, npcUnits: squad.npcUnits };
}




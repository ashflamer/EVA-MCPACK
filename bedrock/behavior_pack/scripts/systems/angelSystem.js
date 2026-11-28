/**
 * Angel System — All 10 Angels (4 Hard Tier), Observation vs Adaptation Learning System,
 * Israfel Twin Split, Sahaquiel Orbital Catch, Angel 9 Moral Choice (Dummy vs Manual),
 * and the Canon Finale: Mass-Production S2-Engine EVA Squadron (00 & 02 fall first -> 01 ascends last!).
 */

import { world } from "@minecraft/server";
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
import { broadcastRadioTransmission, playSpatialAngelCue, playBgmForAll, broadcastSound } from "./audioSystem.js";
import { triggerCutscene, triggerLilithEmergencyHospitalSlot } from "./cutsceneSystem.js";
import { enqueueCityDestruction } from "./worldBuilder.js";

let activeEncounter = null;

function syncEncounterToWorldState() {
  const ws = getWorldState();
  if (!activeEncounter) {
    ws.activeEncounterSync = null;
  } else {
    ws.activeEncounterSync = {
      id: activeEncounter.spec.id,
      hp: activeEncounter.hp,
      maxHp: activeEncounter.maxHp,
      atFieldLayersRemaining: activeEncounter.atFieldLayersRemaining,
      atFieldNeutralized: activeEncounter.atFieldNeutralized,
      phase: activeEncounter.phase
    };
  }
  saveWorldState(ws);
}

export function getActiveEncounter() {
  if (!activeEncounter) {
    const ws = getWorldState();
    if (ws.activeEncounterSync && ws.activeEncounterSync.hp > 0) {
      const spec = SPEC.angels.angels.find(a => a.id === ws.activeEncounterSync.id);
      if (spec) {
        activeEncounter = {
          spec,
          maxHp: ws.activeEncounterSync.maxHp,
          hp: ws.activeEncounterSync.hp,
          atFieldLayersRemaining: ws.activeEncounterSync.atFieldLayersRemaining,
          atFieldNeutralized: ws.activeEncounterSync.atFieldNeutralized,
          splitAlphaHp: spec.id === "israfel" ? Math.round(ws.activeEncounterSync.hp / 2) : 0,
          splitBetaHp: spec.id === "israfel" ? Math.round(ws.activeEncounterSync.hp / 2) : 0,
          splitWindowTicks: 240,
          alphaDefeatedTick: -1,
          betaDefeatedTick: -1,
          sahaquielCaught: false,
          location: { x: 0, y: 80, z: 48 },
          adaptation: computeAngelAdaptation(spec),
          soloSupportActive: world.getAllPlayers().length <= 1 && spec.is_hard_tier,
          halfHpAnnounced: ws.activeEncounterSync.hp <= ws.activeEncounterSync.maxHp * 0.5,
          phase: ws.activeEncounterSync.phase || 1
        };
      }
    }
  }
  return activeEncounter;
}

/**
 * Records pilot combat habits during Observation Phase (Angels 1-5) so Angels 6-10 adapt cleanly.
 */
export function recordBehavioralObservation(direction, weaponId, rangeBucket) {
  const ws = getWorldState();
  const f = ws.behavioralFlags;
  if (direction && f.directionCounts[direction] !== undefined) {
    f.directionCounts[direction] += 1;
    f.atfield_direction = Object.entries(f.directionCounts).sort((a, b) => b[1] - a[1])[0][0];
  }
  if (weaponId) {
    f.weaponCounts[weaponId] = (f.weaponCounts[weaponId] || 0) + 1;
    f.weapon_primary = Object.entries(f.weaponCounts).sort((a, b) => b[1] - a[1])[0][0];
  }
  if (rangeBucket) {
    f.combat_range = rangeBucket;
  }
  saveWorldState(ws);
}

/**
 * Computes cached adaptation modifiers ONLY for Angels 6-10 (zero tick overhead — computed at spawn).
 */
export function computeAngelAdaptation(angelSpec) {
  const ws = getWorldState();
  if (angelSpec.learning_role !== "adapt") {
    return { adapted: false, notes: "Observation Phase Angel (recording pilot telemetry)." };
  }
  const f = ws.behavioralFlags;
  return {
    adapted: true,
    counterDirection: f.atfield_direction === "N" ? "S" : "N",
    prioritizeCables: f.cable_behavior === "frequent_disconnect",
    preferredCounterWeapon: f.weapon_primary,
    targetWeakQuadrant: f.defense_zone === "NE" ? "SW" : "NE",
    notes: `Adapted from Observation Flags (dir=${f.atfield_direction}, weapon=${f.weapon_primary}, cable=${f.cable_behavior})`
  };
}

/**
 * Spawns one of the 10 Angels with solo/duo AI partner scaling & NG+ modifiers.
 */
export function spawnAngelEncounter(angelNumberOrId, dimension, spawnLocation) {
  const ws = getWorldState();
  const angelSpec = SPEC.angels.angels.find(
    a => a.number === Number(angelNumberOrId) || a.id === String(angelNumberOrId)
  );
  if (!angelSpec) return null;

  const onlinePlayers = world.getAllPlayers();
  const isSolo = onlinePlayers.length <= 1;
  const hpMult = ws.ngPlus ? 1.5 : 1.0;
  const maxHp = Math.round(angelSpec.max_health * hpMult);
  const adaptation = computeAngelAdaptation(angelSpec);

  activeEncounter = {
    spec: angelSpec,
    maxHp,
    hp: maxHp,
    atFieldLayersRemaining: angelSpec.at_field_layers,
    atFieldNeutralized: false,
    splitAlphaHp: angelSpec.id === "israfel" ? Math.round(maxHp / 2) : 0,
    splitBetaHp: angelSpec.id === "israfel" ? Math.round(maxHp / 2) : 0,
    splitWindowTicks: isSolo ? 320 : 200,
    alphaDefeatedTick: -1,
    betaDefeatedTick: -1,
    sahaquielCaught: false,
    location: spawnLocation || { x: 0, y: 80, z: 48 },
    adaptation,
    soloSupportActive: isSolo && angelSpec.is_hard_tier,
    halfHpAnnounced: false,
    phase: 1
  };

  ws.activeAngelId = angelSpec.id;
  saveWorldState(ws);
  syncEncounterToWorldState();

  // Spawn entity in world if dimension supports it
  try {
    if (dimension && dimension.spawnEntity) {
      dimension.spawnEntity(`ngtimpact:angel_${angelSpec.id}`, activeEncounter.location);
    }
  } catch {
    // Safe in unloaded/mock dimension
  }

  triggerCutscene("CS-04", { angelName: `${angelSpec.name} (${angelSpec.designation})` });
  playBgmForAll("bgm_04_combat", 0.7);
  playSpatialAngelCue(angelSpec.id, activeEncounter.location);
  broadcastRadioTransmission("shigeru", "Shigeru Aoba", `Pattern Blue confirmed! ${angelSpec.name} (${angelSpec.designation}) inbound on Tokyo-2!`, "§c");

  if (activeEncounter.soloSupportActive) {
    broadcastRadioTransmission("misato", "Misato Katsuragi", "Deploying NERV Autonomous Support Units to cover your flanks for solo operation!", "§b");
  }

  if (angelSpec.number === 7) {
    // Matarael strikes during SEELE Blackout!
    ws.blackoutRemainingSec = 300;
    saveWorldState(ws);
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "Emergency power only! Matarael is descending through the shafts — deploy Illumination Flares!", "§6");
  }

  if (angelSpec.number === 10) {
    // Canon Finale: Mass-Production S2-Engine EVA Squadron!
    ws.mpEvaFinalePhase = 1;
    saveWorldState(ws);
    broadcastRadioTransmission("shigeru", "Shigeru Aoba", "Multiple white bio-signatures dropping from altitude! They carry S2 Engines!", "§c");
    broadcastRadioTransmission("misato", "Misato Katsuragi", "Units 00 and 02 — launch FIRST and hold the perimeter! Unit 01 remains in reserve!", "§b");
  }

  return activeEncounter;
}

/**
 * Neutralizes the Angel's A.T. Field and records behavioral direction during Angels 1-5.
 */
export function neutralizeAngelAtField(player, direction = "N") {
  if (!activeEncounter) return { ok: false };
  const ps = getPilotState(player);
  if (activeEncounter.spec.learning_role === "observe") {
    recordBehavioralObservation(direction, ps.equippedWeapon, "mid");
  }
  activeEncounter.atFieldLayersRemaining = Math.max(0, activeEncounter.atFieldLayersRemaining - 1);
  if (activeEncounter.atFieldLayersRemaining === 0 || activeEncounter.soloSupportActive) {
    activeEncounter.atFieldNeutralized = true;
    broadcastSound("ngtimpact.sfx.at_field_deploy", { volume: 0.9 });
    broadcastRadioTransmission("maya", "Maya Ibuki", `${activeEncounter.spec.name}'s A.T. Field neutralized! Core exposed!`, "§a");
  }
  return { ok: true, neutralized: activeEncounter.atFieldNeutralized };
}

/**
 * Applies EVA weapon damage to the active Angel, handling Spear of Longinus A.T. bypass,
 * Israfel simultaneous dual-kill, Sahaquiel catch, and MP-EVA Finale Phase 1 -> Phase 2!
 */
export function damageActiveAngel(player, rawDamage, weaponId, dimension, currentTick = 0) {
  if (!activeEncounter) return { hit: false };
  const ws = getWorldState();
  const spec = activeEncounter.spec;
  const isSpear = weaponId === "spear_of_longinus";

  if (spec.learning_role === "observe") {
    recordBehavioralObservation(null, weaponId, weaponId === "positron_rifle" ? "long" : "melee");
  }

  // Spear of Longinus bypasses all A.T. Fields & shatters cores
  let effectiveDamage = rawDamage;
  if (!activeEncounter.atFieldNeutralized && !isSpear) {
    effectiveDamage = 1; // A.T. Field nullifies normal attacks until neutralized!
  } else if (isSpear) {
    effectiveDamage = activeEncounter.hp;
    broadcastSound("ngtimpact.sfx.spear_deploy", { volume: 1.0 });
  }

  activeEncounter.hp = Math.max(0, activeEncounter.hp - effectiveDamage);

  if (!activeEncounter.halfHpAnnounced && activeEncounter.hp <= activeEncounter.maxHp * 0.5 && activeEncounter.hp > 0) {
    activeEncounter.halfHpAnnounced = true;
    broadcastRadioTransmission("makoto", "Makoto Hyuga", `${spec.name} at 50% integrity! Keep pressing!`, "§b");

    // Canon Finale Phase 1 -> Phase 2 transition:
    // Eva-00 & Eva-02 fight first and are overwhelmed/wrecked by the S2-Engine EVAs;
    // Eva-01 deploys LAST and ascends suspended in the air!
    if (spec.number === 10 && ws.mpEvaFinalePhase === 1) {
      ws.mpEvaFinalePhase = 2;
      ws.evaArmorIntegrity.eva_unit_00 = 0;
      ws.evaArmorIntegrity.eva_unit_02 = 0;
      saveWorldState(ws);
      triggerCutscene("CS-13", {
        title: "UNITS 00 & 02 OVERWHELMED",
        subtitle: "The Mass-Production S2-Engine EVAs wreck Units 00 and 02. Launching Unit 01 LAST!"
      });
      broadcastRadioTransmission("misato", "Misato Katsuragi", "Units 00 and 02 are down! Launch Eva Unit 01 — it's all on you now!", "§c");
    }
  }

  // City destruction impact on heavy Angel counter-strikes
  if (effectiveDamage > 1 && activeEncounter.hp > 0 && dimension && (currentTick % 5 === 0)) {
    enqueueCityDestruction(dimension, activeEncounter.location, Math.min(18, spec.destruction_radius / 2), spec.name);
  }

  if (activeEncounter.hp <= 0) {
    const result = completeAngelVictory(player, dimension, currentTick);
    syncEncounterToWorldState();
    return result;
  }

  syncEncounterToWorldState();
  return { hit: true, remainingHp: activeEncounter.hp, atBypassed: isSpear };
}

/**
 * Resolves Israfel's twin split simultaneous kill check (within 10s multiplayer / 16s solo).
 */
export function resolveIsrafelTwinKill(half, currentTick) {
  if (!activeEncounter || activeEncounter.spec.id !== "israfel") return { ok: false };
  if (half === "alpha") {
    activeEncounter.splitAlphaHp = 0;
    activeEncounter.alphaDefeatedTick = currentTick;
  } else {
    activeEncounter.splitBetaHp = 0;
    activeEncounter.betaDefeatedTick = currentTick;
  }

  if (activeEncounter.alphaDefeatedTick >= 0 && activeEncounter.betaDefeatedTick >= 0) {
    const diff = Math.abs(activeEncounter.alphaDefeatedTick - activeEncounter.betaDefeatedTick);
    if (diff <= activeEncounter.splitWindowTicks) {
      activeEncounter.hp = 0;
      return { ok: true, simultaneous: true, deltaTicks: diff };
    }
    // Outside window -> surviving half regenerates the destroyed twin!
    activeEncounter.splitAlphaHp = Math.round(activeEncounter.maxHp / 2);
    activeEncounter.splitBetaHp = Math.round(activeEncounter.maxHp / 2);
    activeEncounter.alphaDefeatedTick = -1;
    activeEncounter.betaDefeatedTick = -1;
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "Timing missed! Israfel's surviving twin regenerated its other half!", "§c");
    return { ok: true, simultaneous: false, regenerated: true };
  }
  return { ok: true, simultaneous: false, awaitingOtherTwin: true };
}

/**
 * Angel 9 Moral Choice UI (Option A: Dummy System unanimous vs Option B: Refuse & Manual Duel).
 */
export function presentAngel9MoralChoice(player, onResolved) {
  const form = new ActionFormData()
    .title("EMERGENCY VOTE — ANGEL 9 (DUMMY SYSTEM)")
    .body(
      "Misato: \"If we activate the Dummy System, Eva Unit 01 will tear that corrupted frame apart automatically.\"\n" +
      "Ritsuko: \"There is no other option. The telemetry numbers are clear.\"\n\n" +
      "Choose NERV's response:"
    )
    .button("OPTION A: Activate Dummy System\n(Scripted brutal dismantle, +1 Guilt Trauma)")
    .button("OPTION B: Refuse Dummy System\n(Extreme manual duel, zero guilt Trauma)");

  form.show(player).then(res => {
    const choice = (!res.canceled && res.selection === 0) ? "option_a_dummy" : "option_b_manual";
    const result = applyAngel9Choice(player, choice);
    if (onResolved) onResolved(result);
  }).catch(() => {
    const result = applyAngel9Choice(player, "option_b_manual");
    if (onResolved) onResolved(result);
  });
}

export function applyAngel9Choice(player, choice) {
  const ws = getWorldState();
  ws.angel9Choice = choice;
  saveWorldState(ws);

  if (choice === "option_a_dummy") {
    for (const p of world.getAllPlayers()) {
      tryAddTrauma(p, "dummy_system_guilt");
    }
    triggerCutscene("CS-23", {
      title: "DUMMY SYSTEM ACTIVATED",
      subtitle: "Unit 01 dismantles the corrupted frame with cold mechanical precision."
    });
  } else {
    for (const p of world.getAllPlayers()) {
      const ps = getPilotState(p);
      ps.bonds.misato = Math.min(100, (ps.bonds.misato || 0) + 15);
      savePilotState(p, ps);
    }
    broadcastRadioTransmission("ritsuko", "Ritsuko Akagi", "You chose the harder path. Manual combat authorization granted.", "§b");
  }
  return { choice };
}

export function completeAngelVictory(player, dimension, currentTick = 0) {
  if (!activeEncounter) return null;
  const ws = getWorldState();
  const spec = activeEncounter.spec;

  if (!ws.angelsDefeated.includes(spec.id)) {
    ws.angelsDefeated.push(spec.id);
  }
  ws.activeAngelId = null;
  ws.seeleScenario = Math.min(23, ws.seeleScenario + 2);
  if (spec.number === 7) ws.blackoutRemainingSec = 0;

  // Award +10% Sync Rate to participating pilots
  for (const p of world.getAllPlayers()) {
    adjustSyncRate(p, 10);
  }

  if (spec.number === 8) {
    triggerCutscene("CS-22", {
      title: "SAHAQUIEL INTERCEPTED",
      subtitle: "Tokyo-2 cheers! Divine Artifact Analysis (Spear of Longinus) unlocked at MAGI!"
    });
  } else if (spec.number === 9 && ws.angel9Choice === "option_b_manual") {
    triggerCutscene("CS-24", {
      title: "THE HARDER PATH",
      subtitle: "Ritsuko: \"The numbers don't care. But I understand why.\""
    });
  } else if (spec.number === 10) {
    // Canon Finale Completion -> Eva Unit 01 ascends suspended in the air & triggers Act 4 LCL Void!
    ws.mpEvaFinalePhase = 2;
    ws.act = 4;
    ws.seeleScenario = 23;
    saveWorldState(ws);
    triggerCutscene("CS-14", {
      title: "UNIT 01 SUSPENDED IN THE SKY",
      subtitle: "Encircled by the S2-Engine EVAs, Eva Unit 01 initiates Human Instrumentality..."
    });
    activeEncounter = null;
    return { defeated: spec.id, triggerInstrumentality: true };
  } else {
    triggerCutscene("CS-05", { angelName: spec.name });
  }

  saveWorldState(ws);
  const defeatedId = spec.id;
  activeEncounter = null;
  return { defeated: defeatedId, triggerInstrumentality: false, totalDefeated: ws.angelsDefeated.length };
}

/**
 * Triggers a Lilith pilot emergency cutscene slot if Unit 01 takes a critical hit during an Angel fight.
 */
export function handlePilotCriticalHitInBattle(player, currentTick) {
  const ps = getPilotState(player);
  const angelNum = activeEncounter ? activeEncounter.spec.number : 1;
  if (ps.isLilithPilot) {
    return triggerLilithEmergencyHospitalSlot(player, angelNum, currentTick);
  }
  return { triggered: false };
}

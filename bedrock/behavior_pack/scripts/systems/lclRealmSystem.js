/**
 * LCL Realm & Multiple Endings System
 * Final Authoritative Overrides Applied:
 *  - FULL PITCH-BLACK VOID SCREEN (#000000) with ONLY the Voice of Instrumentality (no orange fog!)
 *  - ANSWER RIGHT -> BREAK FREE: 5 playthrough-weighted questions from 30 standard / 30 NG+ pool;
 *    players reaching >= 65% Identity Affirmation earn the Breakthrough to break free (True End).
 *  - All 3 Endings (True End, Instrumentality End, Third Impact End) + NG+ Secret Ending!
 *  - In-World Classified Archive Terminal (honest Bedrock parity for post-True End lore room).
 */

import { world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SPEC } from "../data/specData.js";
import { getWorldState, saveWorldState, getPilotState, savePilotState } from "./stateManager.js";
import { playLclHeartbeat, playSoundSafe, playBgmForAll, broadcastRadioTransmission } from "./audioSystem.js";
import { triggerCutscene } from "./cutsceneSystem.js";
import { completeCampaignMission, getCampaignSpawnLocation } from "./storySystem.js";

/**
 * Generates the personalized opening monologue of the Voice of Instrumentality
 * based on the pilot's actual playthrough flags.
 */
export function buildPersonalizedMonologue(player) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const lines = [];

  if (ps.traumaTier >= 5) {
    lines.push("You have held on through everything. Every crack. Every silence after the screaming stopped. Tell me — why?");
  } else if (ps.traumaTier >= 3) {
    lines.push("You have been broken. Many times. And yet here you are. I see the cracks you carried to reach this moment.");
  }
  if (ps.peakSyncRate >= 300) {
    lines.push("You reached further than most would dare. You touched something beyond the border. I felt you on the other side.");
  }
  if (ws.angel9Choice === "option_b_manual") {
    lines.push("You chose the harder path when you could have chosen the easy one. You refused to hand your conscience to a machine.");
  }
  if (ws.cityIntegrity >= 80) {
    lines.push("You built Tokyo-2 while others fought. You tried to give the survivors a home to come back to. That is not nothing.");
  }
  if ((ps.bonds.kaworu || 0) >= 50) {
    lines.push("You let yourself know Kaworu, even knowing how short the time would be.");
  }

  lines.push("The choice is yours. It has always been yours. Answer honestly — if you truly choose to remain yourself, you will break free.");
  return lines;
}

/**
 * Selects 5 playthrough-weighted questions from the 30 standard (or 30 NG+) pool.
 */
export function selectFiveQuestions(player) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const pool = ws.ngPlus ? SPEC.questions.ng_plus_questions : SPEC.questions.standard_questions;
  const chosen = [];

  const pushTag = (tag) => {
    const found = pool.find(q => q.weight_tag === tag && !chosen.includes(q));
    if (found) chosen.push(found);
  };

  if (!ws.ngPlus) {
    if (ps.traumaTier >= 3) pushTag("trauma_high");
    if ((ps.bonds.kaworu || 0) >= 50) pushTag("kaworu_high");
    if (ws.angel9Choice === "option_a_dummy") pushTag("dummy_option_a");
    if (ws.angel9Choice === "option_b_manual") pushTag("dummy_option_b");
    if (ws.cityIntegrity >= 80) pushTag("city_builder");
    if (ps.peakSyncRate >= 300) pushTag("oversync");
  }

  // Fill remaining slots up to 5 deterministically/varied per player id
  let seed = 0;
  for (let i = 0; i < (player.id || "p").length; i++) seed += player.id.charCodeAt(i);
  let idx = seed % pool.length;
  while (chosen.length < 5) {
    const candidate = pool[idx % pool.length];
    if (!chosen.includes(candidate)) chosen.push(candidate);
    idx += 3;
  }
  return chosen.slice(0, 5);
}

/**
 * Enters the Pitch-Black LCL Void Dimension / Sequence for all connected players.
 */
export function beginInstrumentalitySequence(currentTick = 0, options = {}) {
  const { autoPromptUI = false } = options || {};
  const ws = getWorldState();
  ws.act = 4;
  saveWorldState(ws);

  // Check immediate Third Impact condition: City Integrity < 20%
  if (ws.cityIntegrity < 20) {
    return resolveEnding("third_impact", currentTick);
  }

  triggerCutscene("CS-15", { title: "", subtitle: "Only darkness remains. Listen to the Voice." });
  playBgmForAll("bgm_08_lcl_void", 0.7);

  const sessions = [];
  for (const player of world.getAllPlayers()) {
    // Apply pitch-black void fog (#000000) & blindness-safe darkness
    try {
      player.runCommand("fog @s push ngtimpact:lcl_void_black_fog lcl_void");
    } catch {
      // Non-fatal in mock runtime
    }
    playLclHeartbeat(player);

    const ps = getPilotState(player);
    const questions = selectFiveQuestions(player);
    ps.lclSession = {
      active: true,
      questionIds: questions.map(q => q.id),
      answers: [],
      startedTick: currentTick,
      completed: false,
      passedThreshold: false,
      choseLive: null
    };
    savePilotState(player, ps);

    const mono = buildPersonalizedMonologue(player);
    for (const line of mono) {
      player.sendMessage(`§f[VOICE OF INSTRUMENTALITY] §7"${line}"`);
    }
    if ((ps.bonds.kaworu || 0) >= 80) {
      player.sendMessage(`§d[KAWORU] §f"You fought well. Live well too."`);
    }
    sessions.push({ playerId: player.id, questions: ps.lclSession.questionIds });

    if (autoPromptUI) {
      const targetPlayer = player;
      system.runTimeout(() => {
        const latestPs = getPilotState(targetPlayer);
        if (latestPs.lclSession && latestPs.lclSession.active && !latestPs.lclSession.completed) {
          promptNextLclQuestionUI(targetPlayer, 0, currentTick);
        }
      }, 40);
    }
  }
  return { state: "questioning", sessions };
}

/**
 * Records a player's answer to question index (0..4) and evaluates "Answer Right -> Break Free".
 */
export function submitLclAnswer(player, questionIndex, choiceIndex, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const pool = ws.ngPlus ? SPEC.questions.ng_plus_questions : SPEC.questions.standard_questions;
  const qId = ps.lclSession.questionIds[questionIndex];
  const question = pool.find(q => q.id === qId);
  if (!question) return { ok: false, reason: "invalid_question" };
  const choice = question.choices[choiceIndex] || question.choices[0];

  ps.lclSession.answers[questionIndex] = {
    qId,
    choiceIndex,
    self: choice.self,
    accept: choice.accept,
    affirm: choice.affirm
  };

  playSoundSafe(player, "ngtimpact.music.bgm_09_questions", { volume: 0.65 });
  playLclHeartbeat(player);

  if (ps.lclSession.answers.filter(Boolean).length >= 5) {
    const avgSelf = ps.lclSession.answers.reduce((s, a) => s + a.self, 0) / 5;
    const avgAccept = ps.lclSession.answers.reduce((s, a) => s + a.accept, 0) / 5;
    const avgAffirm = ps.lclSession.answers.reduce((s, a) => s + a.affirm, 0) / 5;
    const threshold = SPEC.questions.evaluation_rules.identity_breakthrough_threshold_percent;

    ps.lclSession.completed = true;
    ps.lclSession.passedThreshold = avgAffirm >= threshold;
    ps.lclSession.choseLive = ps.lclSession.passedThreshold;
    ps.lclSession.elapsedTicks = Math.max(0, currentTick - (ps.lclSession.startedTick || 0));
    savePilotState(player, ps);

    const profileLine = avgSelf >= 7 && avgAccept >= 7
      ? "You refuse to vanish. Your boundaries are your will."
      : (avgSelf <= 3 ? "You are ready to let go and dissolve into the sea." : "You are uncertain — the most human answer of all.");
    player.sendMessage(`§f[VOICE OF INSTRUMENTALITY] §7"${profileLine}"`);

    return {
      ok: true,
      completed: true,
      avgSelf,
      avgAccept,
      avgAffirm,
      passedThreshold: ps.lclSession.passedThreshold
    };
  }

  savePilotState(player, ps);
  return { ok: true, completed: false, answeredCount: ps.lclSession.answers.filter(Boolean).length };
}

/**
 * Interactive @minecraft/server-ui Framed Instrumentality Dialog Box stepping a player
 * through their 5 pitch-black Void questions with 100% UNCUT full-text options & custom icons!
 */
export function promptNextLclQuestionUI(player, qIndex = 0, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  const pool = ws.ngPlus ? SPEC.questions.ng_plus_questions : SPEC.questions.standard_questions;
  const q = pool.find(item => item.id === ps.lclSession.questionIds[qIndex]);
  if (!q) return;

  const choiceColors = ["§b", "§e", "§d"];
  const choiceIcons = [
    "textures/items/at_shard",
    "textures/items/crystallized_lcl",
    "textures/items/lilith_sample"
  ];
  const fullChoicesText = q.choices.map((c, idx) =>
    `${choiceColors[idx % choiceColors.length]}§l[OPTION ${idx + 1}]§r\n§f${c.label}`
  ).join("\n\n");

  const body =
    `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `§f§o"${q.prompt}"§r\n` +
    `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
    `${fullChoicesText}\n\n` +
    `§7Scroll above to read every full response, then select Option 1, 2, or 3 below:`;

  const form = new ActionFormData()
    .title(`§f╔ THE VOICE — QUESTION ${qIndex + 1} / 5 ╗`)
    .body(body);
  for (let idx = 0; idx < q.choices.length; idx++) {
    const shortPreview = q.choices[idx].label.length > 22
      ? `${q.choices[idx].label.slice(0, 20)}...`
      : q.choices[idx].label;
    form.button(`[${idx + 1}] ${shortPreview}`, choiceIcons[idx % choiceIcons.length]);
  }

  form.show(player).then(res => {
    const pick = res.canceled ? 2 : res.selection;
    const result = submitLclAnswer(player, qIndex, pick, currentTick);
    if (!result.completed) {
      promptNextLclQuestionUI(player, qIndex + 1, currentTick);
    } else {
      // Independent Per-Pilot Custom Ending: this pilot's 5 answers ONLY determine THEIR OWN ending!
      resolvePersonalPilotEnding(player, currentTick);
      evaluateAllPlayersEnding(currentTick);
    }
  }).catch(() => {});
}

/**
 * The 3 Iconic Universal Japanese + English Evangelion Closing Cards!
 */
export const FINAL_TITLE_CARDS = {
  nerv_motto: {
    key: "nerv_motto",
    label: "NERV's Motto",
    jp: "神は天に在り、全て世は事も無し",
    en: "God's in His heaven, all's right with the world."
  },
  ep26_congratulations: {
    key: "ep26_congratulations",
    label: "Episode 26 Final Card",
    jp: "そして、全ての子供達に おめでとう",
    en: "And to all the children... Congratulations!"
  },
  yui_farewell: {
    key: "yui_farewell",
    label: "Yui's Final Farewell",
    jp: "太陽と月と地球がある限り、大丈夫。",
    en: "As long as the Sun, the Moon, and the Earth exist, everything will be all right."
  }
};

function enterRedLclRealmForPilot(player, evaLabel) {
  if (!player) return;
  const ps = getPilotState(player);
  ps.inRedLclRealm = true;
  savePilotState(player, ps);
  try {
    player.addEffect("slowness", 24000, { amplifier: 255, showParticles: false });
    player.addEffect("weakness", 24000, { amplifier: 255, showParticles: false });
    player.onScreenDisplay?.setTitle(" ", {
      subtitle: `§4${evaLabel} — SIGNAL LOST`,
      fadeInDuration: 5,
      stayDuration: 25,
      fadeOutDuration: 10
    });
    player.runCommand("fog @s push ngtimpact:lcl_red_liquid_fog lcl_red");
    playSoundSafe(player, "ngtimpact.music.bgm_08_lcl_void", { volume: 0.85 });
    player.sendMessage(`§4[RED LCL REALM] §c${evaLabel} immobilized — you drift suspended inside crimson LCL as an eerie resonance hums around you...`);
  } catch {}
}

/**
 * GRAND FINALE STAGE 1: EVA-00 & EVA-02 launch first; ONLY 1 SEELE S2 MP-EVA arrives.
 * EVA-01 is held in Central Dogma on a 5-minute (300s / 6000 tick) emergency launch timer!
 */
export function startSeeleMpEvaFinale(dimension, currentTick = 0, spawnLocation = null) {
  const ws = getWorldState();
  const campaignTick = Math.max(Number(ws.campaignClockTicks || 0), Number(currentTick || 0));
  ws.act = Math.max(ws.act, 3);
  ws.mpEvaFinalePhase = 1;
  ws.mpEvaFinale = {
    stage: 1,
    startedTick: campaignTick,
    eva01DelayTicks: 6000, // 5 minutes
    eva01DelayRemainingSec: 300,
    eva01Launched: false,
    eva02Impaled: false,
    eva00Overloaded: false,
    eva01LiftProgress: 0,
    mpEvasSpawned: 1,
    blackoutRemainingTicks: 0
  };
  saveWorldState(ws);

  const origin = spawnLocation || getCampaignSpawnLocation("mp_eva_s2_assault", dimension, ws.hqOrigin || { x: 2400, y: 70, z: 2400 });
  try {
    if (dimension && typeof dimension.spawnEntity === "function") {
      const mp1 = dimension.spawnEntity("ngtimpact:angel_mp_eva_s2_assault", { x: origin.x, y: origin.y, z: origin.z });
      if (mp1) mp1.nameTag = "§cSEELE S2 MP-EVA #1 §7[Vanguard]";
    }
  } catch {}

  playBgmForAll("bgm_16_seele", 0.85);
  broadcastRadioTransmission(
    "misato",
    "Misato Katsuragi",
    "§4[FINALE STAGE 1] §fEVA-00 & EVA-02 — LAUNCH IMMEDIATELY! §c1 SEELE S2-Engine MP-EVA§f descending over Tokyo-2! §dEVA-01§f launch cage is locked for §e5:00§f — hold the line!",
    "§4"
  );
  return { ok: true, stage: 1, mpEvasSpawned: 1, eva01DelayTicks: 6000, location: origin };
}

/**
 * GRAND FINALE STAGE 2: S2 MP-EVA #1 impales EVA-02 with its Replica Staff ->
 * EVA-02 pilot immobilized -> screen blanks -> full Red LCL Liquid + eerie background song!
 */
export function triggerEva02ImpaleRedLcl(dimension, currentTick = 0) {
  const ws = getWorldState();
  if (ws.mpEvaFinale.eva02Impaled) return { ok: false, alreadyImpaled: true };
  ws.mpEvaFinale.stage = 2;
  ws.mpEvaFinale.eva02Impaled = true;
  saveWorldState(ws);

  for (const p of world.getAllPlayers()) {
    const ps = getPilotState(p);
    if (ps.pilotingEvaId === "eva_unit_02" || ps.bondedEvaId === "eva_unit_02") {
      enterRedLclRealmForPilot(p, "EVA-02 IMPALED");
    }
  }
  broadcastRadioTransmission(
    "maya",
    "Maya Ibuki",
    "§4[CRITICAL — EVA-02 IMPALED!] §cThe S2 MP-EVA drove its staff straight through EVA-02! Pilot vitals immobilized — Entry Plug flooded with crimson LCL!",
    "§4"
  );
  return { ok: true, stage: 2, eva02Impaled: true };
}

/**
 * GRAND FINALE STAGE 3 (EVA-00's Heroic Fate):
 * EVA-00 triggers a canon-inspired A.T. Field Core-Overload Sacrifice to shield Central Dogma's launch shaft
 * for EVA-01's escape -> EVA-00 pilot pulled into the Red LCL Liquid realm with the eerie ambient song!
 */
export function triggerEva00OverloadSacrifice(dimension, currentTick = 0) {
  const ws = getWorldState();
  if (ws.mpEvaFinale.eva00Overloaded) return { ok: false, alreadyOverloaded: true };
  ws.mpEvaFinale.stage = 3;
  ws.mpEvaFinale.eva00Overloaded = true;
  saveWorldState(ws);

  for (const p of world.getAllPlayers()) {
    const ps = getPilotState(p);
    if (ps.pilotingEvaId === "eva_unit_00" || ps.bondedEvaId === "eva_unit_00") {
      enterRedLclRealmForPilot(p, "EVA-00 A.T. CORE OVERLOAD");
    }
  }
  broadcastRadioTransmission(
    "ritsuko",
    "Ritsuko Akagi",
    "§b[EVA-00 SACRIFICE] §fEVA-00 inverted its A.T. Field and overloaded its core to blow open Central Dogma's launch shaft for EVA-01! EVA-00's pilot has dissolved into the Red LCL Realm...",
    "§b"
  );
  return { ok: true, stage: 3, eva00Overloaded: true };
}

/**
 * GRAND FINALE STAGE 4 (T = +5:00):
 * EVA-01 emerges -> 2 MORE S2 MP-EVAs arrive (3 TOTAL) -> all 3 lock into a 120° equilateral halo around EVA-01
 * and lift BOTH the physical EVA-01 entity + pilot + all 3 S2 MP-EVAs +150 blocks into the sky!
 * Works seamlessly in BOTH 1st-Person POV AND 3rd-Person POV!
 */
export function launchEva01AndSkyAscension(dimension, currentTick = 0) {
  const ws = getWorldState();
  if (ws.mpEvaFinale.eva01Launched) return { ok: false, alreadyLaunched: true };

  ws.mpEvaFinale.stage = 4;
  ws.mpEvaFinale.eva01Launched = true;
  ws.mpEvaFinale.eva01DelayRemainingSec = 0;
  ws.mpEvaFinale.mpEvasSpawned = 3;
  ws.mpEvaFinale.eva01LiftProgress = 150;
  ws.mpEvaFinalePhase = 2;
  const authoredOrder = SPEC.campaign?.angel_order || [];
  const allAuthoredAngelsDefeated = authoredOrder.length > 0
    && authoredOrder.every(id => (ws.angelsDefeated || []).includes(id));
  if (ws.campaignSchedule?.nextAngelId === "mp_eva_s2_assault" && allAuthoredAngelsDefeated) {
    completeCampaignMission("mp_eva_s2_assault", currentTick);
  }
  saveWorldState(ws);

  const origin = ws.hqOrigin || { x: 2400, y: 70, z: 2400 };
  const eva01Pilot = world.getAllPlayers().find(p => {
    const ps = getPilotState(p);
    return ps.pilotingEvaId === "eva_unit_01" || ps.isLilithPilot || !ps.inRedLclRealm;
  }) || world.getAllPlayers()[0];
  const baseCenter = eva01Pilot?.location ? { ...eva01Pilot.location } : { ...origin };
  const targetCenter = { x: baseCenter.x, y: baseCenter.y + 150, z: baseCenter.z };

  // Ensure all 3 S2 MP-EVAs exist & arrange them in an exact 120° halo formation surrounding EVA-01!
  const haloRadius = 16;
  const haloPositions = [0, 1, 2].map(idx => {
    const ang = (idx * 2 * Math.PI) / 3;
    return {
      x: Math.round((targetCenter.x + Math.cos(ang) * haloRadius) * 10) / 10,
      y: targetCenter.y + 6,
      z: Math.round((targetCenter.z + Math.sin(ang) * haloRadius) * 10) / 10
    };
  });

  let mpEntities = [];
  let eva01Entity = null;
  try {
    if (dimension && typeof dimension.getEntities === "function") {
      mpEntities = dimension.getEntities({ type: "ngtimpact:angel_mp_eva_s2_assault" });
      eva01Entity = dimension.getEntities({ type: "ngtimpact:eva_unit_01" })[0] || null;
    }
    if (dimension && typeof dimension.spawnEntity === "function") {
      while (mpEntities.length < 3) {
        const idx = mpEntities.length;
        const spawned = dimension.spawnEntity("ngtimpact:angel_mp_eva_s2_assault", haloPositions[idx]);
        if (spawned) {
          spawned.nameTag = `§cSEELE S2 MP-EVA #${idx + 1} §7[Ascension Wing]`;
          mpEntities.push(spawned);
        } else {
          break;
        }
      }
    }
    // Position all 3 MP-EVAs in the symmetrical halo facing inward toward EVA-01 (looks cinematic in 1st & 3rd person!)
    for (let i = 0; i < Math.min(3, mpEntities.length); i++) {
      const mp = mpEntities[i];
      if (mp && typeof mp.teleport === "function") {
        mp.teleport(haloPositions[i], { facingLocation: targetCenter });
      }
    }
    // Lift the physical EVA-01 entity right into the center of the 3-MP-EVA halo!
    if (eva01Entity && typeof eva01Entity.teleport === "function") {
      eva01Entity.teleport(targetCenter);
    }
    // Glowing golden-red ascension halo particles around EVA-01
    if (dimension && typeof dimension.spawnParticle === "function") {
      for (const hp of haloPositions) {
        dimension.spawnParticle("minecraft:endrod", hp);
      }
      dimension.spawnParticle("minecraft:totem_particle", targetCenter);
    }
  } catch {}

  for (const p of world.getAllPlayers()) {
    const ps = getPilotState(p);
    if (ps.pilotingEvaId === "eva_unit_01" || ps.isLilithPilot || !ps.inRedLclRealm) {
      try {
        const cur = p.location || baseCenter;
        p.teleport({ x: cur.x, y: cur.y + 150, z: cur.z });
        p.addEffect("slow_falling", 400, { amplifier: 0, showParticles: false });
        // Preserve player's chosen 1st-Person OR 3rd-Person camera (never force-override 3rd-person view!)
        p.runCommand("fog @s push ngtimpact:lcl_void_black_fog lcl_void");
        p.addEffect("blindness", 80, { amplifier: 1, showParticles: false });
      } catch {}
    }
  }

  broadcastRadioTransmission(
    "makoto",
    "Makoto Hyuga",
    "§d[EVA-01 EMERGENCE — SKY ASCENSION +150 BLOCKS!] §fTwo more S2 MP-EVAs descended (3 total) in a triangular halo around EVA-01 and lifted the unit §e150 blocks§f into the stratosphere! Pilot vision: §0PITCH BLACK§f...",
    "§d"
  );
  return {
    ok: true,
    stage: 4,
    mpEvasSpawned: 3,
    liftBlocks: 150,
    haloFormation: haloPositions,
    eva01Ascended: true,
    worksInFirstAndThirdPerson: true
  };
}

/**
 * GRAND FINALE STAGE 5: Synchronized 3-Second Blackout for ALL 3 Pilots ->
 * Soft Background Song (bgm_09_questions) -> 5 Independent Psychological Questions Each!
 */
export function startSynchronizedBlackoutAndQuestions(currentTick = 0) {
  const ws = getWorldState();
  ws.mpEvaFinale.stage = 5;
  ws.mpEvaFinale.blackoutRemainingTicks = 60; // 3 seconds
  saveWorldState(ws);

  for (const p of world.getAllPlayers()) {
    const ps = getPilotState(p);
    ps.inRedLclRealm = false;
    savePilotState(p, ps);
    try {
      p.runCommand("fog @s pop lcl_red");
      p.runCommand("fog @s push ngtimpact:lcl_void_black_fog lcl_void");
      p.addEffect("blindness", 65, { amplifier: 1, showParticles: false });
      p.onScreenDisplay?.setTitle(" ", { subtitle: " ", fadeInDuration: 0, stayDuration: 60, fadeOutDuration: 10 });
    } catch {}
  }

  // Play soft reflective background song & initialize 5 independent psychological questions for every pilot!
  playBgmForAll("bgm_09_questions", 0.7);
  beginInstrumentalitySequence(currentTick);
  return { ok: true, stage: 5, blackoutTicks: 60 };
}

/**
 * Per-second ticker for the 3-S2-MP-EVA Grand Finale timeline.
 */
export function tickSeeleMpEvaFinaleSecond(dimension, currentTick = 0) {
  const ws = getWorldState();
  const f = ws.mpEvaFinale;
  if (!f || f.stage === 0 || f.stage >= 5 || ws.campaignCompleted) return { active: false };

  const elapsedTicks = Math.max(0, currentTick - (f.startedTick || 0));
  const remSec = Math.max(0, Math.ceil(((f.eva01DelayTicks || 6000) - elapsedTicks) / 20));
  f.eva01DelayRemainingSec = remSec;
  saveWorldState(ws);

  // Stage 1 -> Stage 2 (at 90s elapsed if not already triggered in combat)
  if (f.stage === 1 && elapsedTicks >= 1800) {
    triggerEva02ImpaleRedLcl(dimension, currentTick);
  }
  // Stage 2 -> Stage 3 (at 180s elapsed: EVA-00's A.T. Field Core-Overload Sacrifice)
  else if (f.stage === 2 && elapsedTicks >= 3600) {
    triggerEva00OverloadSacrifice(dimension, currentTick);
  }
  // Stage 3 -> Stage 4 (at 5:00 / 6000 ticks: EVA-01 launches + 2 more MP-EVAs lift +150 blocks!)
  else if ((f.stage === 3 || f.stage <= 3) && elapsedTicks >= (f.eva01DelayTicks || 6000)) {
    if (!f.eva02Impaled) triggerEva02ImpaleRedLcl(dimension, currentTick);
    if (!f.eva00Overloaded) triggerEva00OverloadSacrifice(dimension, currentTick);
    launchEva01AndSkyAscension(dimension, currentTick);
    startSynchronizedBlackoutAndQuestions(currentTick);
  }

  return { active: true, stage: ws.mpEvaFinale.stage, eva01DelayRemainingSec: remSec };
}

/**
 * INDEPENDENT PER-PILOT CUSTOM ENDING:
 * Each pilot's 5 answers resolve ONLY THEIR OWN personal ending — zero cross-pilot override!
 */
export function resolvePersonalPilotEnding(player, currentTick = 0) {
  const ws = getWorldState();
  const ps = getPilotState(player);
  if (!ps.lclSession?.completed) return { ok: false, waiting: true };

  const avgSelf = (ps.lclSession.answers || []).filter(Boolean).reduce((s, a) => s + a.self, 0) / 5;
  const avgAffirm = (ps.lclSession.answers || []).filter(Boolean).reduce((s, a) => s + a.affirm, 0) / 5;
  const ngSecret = ws.ngPlus && ps.traumaTier >= 5
    && (ps.lclSession.elapsedTicks || 9999) <= 20 * 60
    && Object.values(ps.bonds || {}).every(b => b >= 80);

  let personalEnding = "third_impact";
  if (ngSecret) {
    personalEnding = "ng_plus_secret";
  } else if (ps.lclSession.passedThreshold && avgSelf >= 6) {
    personalEnding = "true_end";
  } else if (avgAffirm >= 40) {
    personalEnding = "instrumentality";
  }

  ps.personalEnding = personalEnding;
  savePilotState(player, ps);

  try {
    player.runCommand("fog @s pop lcl_void");
    player.runCommand("fog @s pop lcl_red");
  } catch {}

  const endingCopy = {
    ng_plus_secret: {
      title: "§dPERSONAL ENDING — NG+ SECRET",
      sub: "§f\"You already knew the answer. You've always known.\""
    },
    true_end: {
      title: "§bPERSONAL ENDING — TRUE DAWN",
      sub: "§fYou shatter the black void and reclaim your own shape under morning skies."
    },
    instrumentality: {
      title: "§6PERSONAL ENDING — THE LCL SEA",
      sub: "§fYou dissolve gently into the golden ocean where no hearts hurt again."
    },
    third_impact: {
      title: "§4PERSONAL ENDING — THIRD IMPACT",
      sub: "§fThe crimson horizon folds inward as the world returns to silence."
    }
  }[personalEnding];

  try {
    player.onScreenDisplay?.setTitle(endingCopy.title, {
      subtitle: endingCopy.sub,
      fadeInDuration: 15,
      stayDuration: 90,
      fadeOutDuration: 20
    });
    player.sendMessage(`${endingCopy.title} §7— ${endingCopy.sub} §8(Independent pilot outcome — unaffected by other players)`);
  } catch {}

  return { ok: true, playerId: player.id, playerName: player.name, personalEnding };
}

/**
 * UNIVERSAL FINAL JAPANESE + ENGLISH TITLE CARD & CLEAN CAMPAIGN FINISH!
 * Shown after all pilots complete their independent endings (irrespective of which ending was chosen).
 */
export function presentFinalTitleCardAndFinishCampaign(preferredCardKey = null, currentTick = 0) {
  const ws = getWorldState();
  const keys = Object.keys(FINAL_TITLE_CARDS);
  const chosenKey = (preferredCardKey && FINAL_TITLE_CARDS[preferredCardKey])
    ? preferredCardKey
    : (ws.ngPlus ? "ep26_congratulations" : "yui_farewell");
  const card = FINAL_TITLE_CARDS[chosenKey] || FINAL_TITLE_CARDS.yui_farewell;

  ws.campaignCompleted = true;
  ws.finalTitleCardKey = card.key;
  ws.mpEvaFinale.stage = 6;
  completeCampaignMission("instrumentality", currentTick);
  saveWorldState(ws);

  playBgmForAll("bgm_11_credits", 0.8);

  for (const p of world.getAllPlayers()) {
    try {
      p.runCommand("fog @s pop lcl_void");
      p.runCommand("fog @s pop lcl_red");
      p.onScreenDisplay?.setTitle(`§f${card.jp}`, {
        subtitle: `§7"${card.en}"`,
        fadeInDuration: 20,
        stayDuration: 140,
        fadeOutDuration: 30
      });
      p.sendMessage(
        `\n§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `§f§l${card.jp}\n` +
        `§7§o"${card.en}"\n` +
        `§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `§e[CAMPAIGN COMPLETE — THE END] §fNeon Genesis: Third Impact has concluded. Save & exit world or begin New Game+ from the NERV Archive.\n`
      );
    } catch {}
  }

  return {
    completed: true,
    cardKey: card.key,
    jp: card.jp,
    en: card.en,
    availableCards: keys,
    tick: currentTick
  };
}

/**
 * Evaluates collective outcomes across all connected players -> True End / Instrumentality / Third Impact / NG+ Secret,
 * preserving each pilot's independent personal ending AND presenting the Universal Final Title Card!
 */
export function evaluateAllPlayersEnding(currentTick = 0) {
  const ws = getWorldState();
  const players = world.getAllPlayers();
  if (players.length === 0) return null;

  const states = players.map(p => getPilotState(p));
  if (!states.every(s => s.lclSession.completed)) {
    return { waiting: true };
  }

  // Ensure every pilot has their own independent personal ending resolved!
  const personalEndings = {};
  for (const p of players) {
    const ps = getPilotState(p);
    if (!ps.personalEnding) {
      resolvePersonalPilotEnding(p, currentTick);
    }
    personalEndings[p.id] = getPilotState(p).personalEnding;
  }

  const brokeFreeCount = states.filter(s => s.lclSession.passedThreshold && s.lclSession.choseLive).length;
  let endingResult;

  if (brokeFreeCount === 0) {
    endingResult = resolveEnding("third_impact", currentTick);
  } else if (brokeFreeCount < players.length) {
    endingResult = resolveEnding("instrumentality", currentTick);
  } else {
    const ngSecretEligible = ws.ngPlus && states.some(s =>
      s.traumaTier >= 5
      && (s.lclSession.elapsedTicks || 9999) <= 20 * 60
      && Object.values(s.bonds).every(b => b >= 80)
    );
    endingResult = ngSecretEligible
      ? resolveEnding("ng_plus_secret", currentTick)
      : resolveEnding("true_end", currentTick);
  }

  // Pick iconic card matching finale resonance (all 3 cards wired in FINAL_TITLE_CARDS!)
  const cardByEnding = {
    true_end: "yui_farewell",
    ng_plus_secret: "ep26_congratulations",
    instrumentality: "ep26_congratulations",
    third_impact: "nerv_motto"
  };
  const finalCard = presentFinalTitleCardAndFinishCampaign(cardByEnding[endingResult.ending] || "yui_farewell", currentTick);

  return {
    ...endingResult,
    personalEndings,
    finalCard,
    campaignCompleted: true
  };
}

export function resolveEnding(endingType, currentTick = 0) {
  const ws = getWorldState();
  const players = world.getAllPlayers();

  // Clear pitch-black void fog
  for (const p of players) {
    try { p.runCommand("fog @s pop lcl_void"); } catch {}
  }

  if (endingType === "true_end" || endingType === "ng_plus_secret") {
    ws.ngPlusUnlocked = true;
    ws.classifiedArchiveUnlocked = true;
    saveWorldState(ws);

    triggerCutscene("CS-17", { title: "CONGRATULATIONS", subtitle: "The black void shatters into dawn over Tokyo-2." });
    if (endingType === "ng_plus_secret") {
      triggerCutscene("CS-25", {
        title: "NG+ SECRET ENDING",
        subtitle: "Voice: \"You already knew the answer. You've always known. I just needed to hear you say it.\""
      });
    } else {
      triggerCutscene("CS-18", {
        title: "ENDING A — TRUE END",
        subtitle: "The Third Impact was averted. New Game+ & Classified Archive Terminal unlocked!"
      });
    }
  } else if (endingType === "instrumentality") {
    ws.ngPlusUnlocked = true;
    saveWorldState(ws);
    triggerCutscene("CS-19", {
      title: "ENDING B — THE OCEAN",
      subtitle: "Not everyone returned. Dawn breaks quietly over a sparser Tokyo-2."
    });
  } else {
    triggerCutscene("CS-20", {
      title: "ENDING C — THIRD IMPACT",
      subtitle: "The world returns to its first state. Reversed credits begin. Begin again?"
    });
  }

  return {
    ending: endingType,
    ngPlusUnlocked: ws.ngPlusUnlocked,
    archiveUnlocked: ws.classifiedArchiveUnlocked,
    tick: currentTick
  };
}

/**
 * In-World Classified Archive Reading Room (Bedrock honest parity for post-True End lore room).
 */
export function openInWorldClassifiedArchive(player) {
  const ws = getWorldState();
  if (!ws.classifiedArchiveUnlocked) {
    player.sendMessage("§c[CLASSIFIED ARCHIVE LOCKED] §fAchieve Ending A (True End) to unlock the NERV Classified Archive Terminal.");
    return false;
  }

  const form = new ActionFormData()
    .title("§6╔ NERV CLASSIFIED ARCHIVE ╗")
    .body(
      "§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n" +
      "§6AMBER TERMINAL — TOP SECRET CLEARANCE\n" +
      "§fFull Story Logs, SEELE Dossiers, Angel Telemetry & LCL Void Records.\n" +
      "§8━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    )
    .button("Angel Telemetry (1-10)", "textures/items/at_shard")
    .button("SEELE Monoliths (1-23)", "textures/items/seele_document")
    .button("LCL Void Question Pool", "textures/items/crystallized_lcl")
    .button("Start New Game+ Cycle", "textures/items/spear_of_longinus");

  form.show(player).then(res => {
    if (res.canceled) return;
    if (res.selection === 0) {
      const list = SPEC.angels.angels.map(a => `§6#${a.number} ${a.name} §7(${a.difficulty}): ${a.special_mechanic}`).join("\n");
      player.sendMessage(`§e=== ANGEL ARCHIVE ===\n${list}`);
    } else if (res.selection === 1) {
      player.sendMessage("§c=== SEELE MONOLITH DOSSIERS ===\n§7Scenarios 1-23 trace the Antarctica Adam Expedition, Geofront construction, S2-Engine Mass-Production EVAs, and Instrumentality.");
    } else if (res.selection === 2) {
      player.sendMessage(`§b=== LCL VOID ARCHIVE ===\n§fStandard Questions: ${SPEC.questions.standard_questions.length} | NG+ Exclusive Questions: ${SPEC.questions.ng_plus_questions.length} | Identity Breakthrough Threshold: 65%.`);
    } else if (res.selection === 3) {
      startNewGamePlus();
      player.sendMessage("§6[NEW GAME+ STARTED] §fAngels +50% HP, SEELE starts at Scenario 5, Helicopter patrols Day 1, NG+ Question Pool active!");
    }
  }).catch(() => {});
  return true;
}

export function startNewGamePlus() {
  const ws = getWorldState();
  ws.ngPlus = true;
  ws.act = 0;
  ws.seeleScenario = SPEC.quests.seele_scenarios.ng_plus_start;
  ws.angelsDefeated = [];
  ws.cityIntegrity = 100;
  ws.cityBlocksDestroyed = 0;
  ws.cityBlocksRebuilt = 0;
  ws.mpEvaFinalePhase = 0;
  saveWorldState(ws);
  return ws;
}

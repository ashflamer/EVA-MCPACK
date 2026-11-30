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
import { playLclHeartbeat, playSoundSafe, playBgmForAll } from "./audioSystem.js";
import { triggerCutscene } from "./cutsceneSystem.js";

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
      evaluateAllPlayersEnding(currentTick);
    }
  }).catch(() => {});
}

/**
 * Evaluates collective outcomes across all connected players -> True End / Instrumentality / Third Impact / NG+ Secret.
 */
export function evaluateAllPlayersEnding(currentTick = 0) {
  const ws = getWorldState();
  const players = world.getAllPlayers();
  if (players.length === 0) return null;

  const states = players.map(p => getPilotState(p));
  if (!states.every(s => s.lclSession.completed)) {
    return { waiting: true };
  }

  const brokeFreeCount = states.filter(s => s.lclSession.passedThreshold && s.lclSession.choseLive).length;

  if (brokeFreeCount === 0) {
    return resolveEnding("third_impact", currentTick);
  }
  if (brokeFreeCount < players.length) {
    return resolveEnding("instrumentality", currentTick);
  }

  // Check NG+ Secret Ending (NG+ active, all Bonds 80+, Trauma 5, completed under 60s)
  const ngSecretEligible = ws.ngPlus && states.some(s =>
    s.traumaTier >= 5
    && (s.lclSession.elapsedTicks || 9999) <= 20 * 60
    && Object.values(s.bonds).every(b => b >= 80)
  );
  if (ngSecretEligible) {
    return resolveEnding("ng_plus_secret", currentTick);
  }
  return resolveEnding("true_end", currentTick);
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

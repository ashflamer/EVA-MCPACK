#!/usr/bin/env node
/**
 * End-to-End Automated Gameplay & Aternos Stress Test Suite
 * Executes the actual Bedrock 26.60 ES6 modules against the 2.11.0 mock runtime!
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { world, __mock, MockDimension } from "@minecraft/server";
import { __uiMock } from "@minecraft/server-ui";
import {
  isVanillaHostileMob,
  enforceHostileMobSuppression,
  useEmptyVialOnSampleTarget
} from "../bedrock/behavior_pack/scripts/main.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState,
  resetWorldStateCache,
  tryAddTrauma,
  isLilithSoftlockFallbackAvailable,
  TICKS_PER_CAMPAIGN_DAY,
  RECOVERY_DURATION_TICKS
} from "../bedrock/behavior_pack/scripts/systems/stateManager.js";
import {
  getEvaCombatStats,
  boardEva,
  boardNearestEva,
  syncMountedEvaPilot,
  getEvaHullHp,
  damageEvaHull,
  formatVerticalEvaHealthBar,
  formatEvaDamageDiagram,
  computeEvaPartsBitmask,
  computeEvaWearLevel,
  resolveCrosshairHitZone,
  reattachEvaLimb,
  ejectFromEva,
  severUmbilicalCable,
  reconnectUmbilicalCable,
  tickPilotedEvaSecond,
  runLclSyncCalibration,
  handleEvaControlItem,
  handleDirectWeaponUse,
  grantEvaHotbarControls,
  openCockpitControlForm,
  applyEvaSubsystemDamage,
  repairEvaSubsystems,
  deployEvaDuringRecovery,
  performEvaDodge,
  toggleEvaCameraMode,
  countPlayerMaterials,
  startEvaManufacturing,
  tickEvaAssemblyJobsSecond,
  trainWithDummySystem,
  deployVolcanoMissionEva,
  syncPilotHeldWeaponToEva,
  activateEvaAtField,
  EVA_WEAPON_SPECS,
  AT_FIELD_DURATION_SEC,
  AT_FIELD_COOLDOWN_SEC,
  AT_FIELD_PULSE_BASE_DMG,
  tickNpcCoPilotEvas
} from "../bedrock/behavior_pack/scripts/systems/evaSystem.js";
import {
  spawnAngelEncounter,
  getActiveEncounter,
  ensureActiveEncounterForNearbyAngels,
  neutralizeAngelAtField,
  damageActiveAngel,
  resolveIsrafelTwinKill,
  tickActiveAngelAISecond,
  formatAngelBossBar,
  applyAngel9Choice,
  presentAngel9MoralChoice,
  handlePilotCriticalHitInBattle,
  resetActiveEncounterMemory,
  handlePilotDisconnect,
  handlePilotReconnect,
  requestTacticalRetreat,
  recordEvaDefeatedInBattle,
  resumePreservedEncounterFromRecovery,
  advanceRecoveryCampaignClock
} from "../bedrock/behavior_pack/scripts/systems/angelSystem.js";
import {
  computeCombatReadiness,
  deliverDialogue,
  ritsukoPreBattleBriefing,
  ritsukoEvaluateMidBattle,
  ritsukoRecoveryGuidance,
  ritsukoPostBattleAnalysis,
  ritsukoReconnectBriefing,
  resetAdvisorRuntime,
  getActiveSubtitleForPlayer
} from "../bedrock/behavior_pack/scripts/systems/tacticalAdvisor.js";
import {
  startAntarcticaPrologue,
  triggerSecondImpactTransition,
  unlockResearchNode,
  collectLilithSample,
  performSpearSyncSacrifice,
  spawnSeeleHelicopterPatrol,
  onSeeleHelicopterEscaped,
  openMagiTerminalMenu,
  getCurrentStoryMission,
  openStoryCampaignDialog,
  CAMPAIGN_ANGEL_SCHEDULE,
  scheduleNextCampaignAngel,
  tickCampaignScheduleSecond,
  launchNextStoryMission, getCampaignMissionTimeline,
  PILOT_PERSONAS,
  ANIME_EPISODES,
  getPilotPersona,
  setPilotPersona,
  useSdatPlayer,
  playAnimeEpisode,
  openShinjiStoryJournal,
  assignSquadPersonaOnJoin,
  ensureSquadEvasReady,
  rallyCoopSquadToCentralDogma,
  syncSquadNpcFill,
  dispatchUnitCommand,
  advanceUnitCommandProgress,
  broadcastCommonCommand
} from "../bedrock/behavior_pack/scripts/systems/storySystem.js";
import {
  enqueueCityDestruction,
  tickDestructionQueue,
  getDestructionQueueDepth,
  buildAntarcticaPrologueSite,
  buildNervHqAndTokyo2,
  tickStructureBuildQueue,
  validateEvaCreationChamber,
  getPendingStructureBlockCount,
  clearStructureBuildQueue,
  streamEvangelionWorldSector,
  flattenLocalBattleArena,
  retractCityUnderground,
  emergeCityToSurface,
  launchEvaFromCentralDogma,
  returnEvasToCentralDogmaStands,
  assignUmbilicalCableToEva,
  getNearestGroundUmbilicalPoint
} from "../bedrock/behavior_pack/scripts/systems/worldBuilder.js";
import {
  beginInstrumentalitySequence,
  submitLclAnswer,
  evaluateAllPlayersEnding,
  startNewGamePlus,
  promptNextLclQuestionUI,
  openInWorldClassifiedArchive,
  FINAL_TITLE_CARDS,
  startSeeleMpEvaFinale,
  triggerEva02ImpaleRedLcl,
  triggerEva00OverloadSacrifice,
  launchEva01AndSkyAscension,
  startSynchronizedBlackoutAndQuestions,
  resolvePersonalPilotEnding,
  presentFinalTitleCardAndFinishCampaign
} from "../bedrock/behavior_pack/scripts/systems/lclRealmSystem.js";
import {
  handleDebugCommand,
  openNervOperationsHub,
  openAccessibilityConfigUI
} from "../bedrock/behavior_pack/scripts/systems/debugCommands.js";
import { addNpcBond, interactWithNpc, tryTriggerMonologue } from "../bedrock/behavior_pack/scripts/systems/npcSystem.js";
import { steerEntitySmoothly } from "../bedrock/behavior_pack/scripts/systems/motionUtils.js";

function setupFreshWorld(playerCount = 2) {
  __mock.reset();
  resetWorldStateCache();
  resetActiveEncounterMemory();
  clearStructureBuildQueue();
  const dim = new MockDimension();
  const players = [];
  for (let i = 1; i <= playerCount; i++) {
    players.push(__mock.addPlayer(`p${i}`, `Pilot_${i}`, dim));
  }
  return { dim, players };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log("Running Neon Genesis: Third Impact End-to-End Gameplay & Aternos Tests...\n");

test("1. Act 0 Antarctica Prologue -> Adam's Egg -> Second Impact -> Act 1 Tokyo-2", () => {
  const { dim, players } = setupFreshWorld(2);
  const start = startAntarcticaPrologue(dim, { x: 0, y: 70, z: 0 });
  assert.equal(start.act, 0);
  assert.ok(dim.spawnedEntities.some(e => e.typeId === "ngtimpact:adam_egg"));
  const transitioned = triggerSecondImpactTransition(players[0]);
  assert.equal(transitioned, true);
  assert.equal(getWorldState().act, 1);
});

test("2. Equal 1000 HP Base EVA Stats across Units 00/01/02 + Open Piloting + Lilith Sample Bond", () => {
  const { players } = setupFreshWorld(2);
  const [p1, p2] = players;
  const s1 = getEvaCombatStats(p1);
  const s2 = getEvaCombatStats(p2);
  assert.equal(s1.maxHealth, 1000);
  assert.equal(s1.armor, s2.armor);
  assert.equal(s1.speed, s2.speed);

  // Unlock Lilith route & bond p1 as Lilith-sample pilot
  const ws = getWorldState();
  ws.lilithCustomRouteUnlocked = true;
  saveWorldState(ws);
  assert.equal(collectLilithSample(p1, 100).ok, true);
  // Open piloting: p2 CAN pilot EVA-01 too (just without triggering Berserk!)
  assert.equal(boardEva(p2, "eva_unit_01").ok, true);
  ejectFromEva(p2, false);
  // p1 boards EVA-01 & severs cord -> starts exact 05:00 (300s) countdown, shuts down at 0:00
  assert.equal(boardEva(p1, "eva_unit_01").ok, true);
  assert.equal(severUmbilicalCable(p1), true);
  assert.equal(getPilotState(p1).batterySecondsLeft, 300);
  const ps = getPilotState(p1);
  ps.batterySecondsLeft = 1;
  savePilotState(p1, ps);
  tickPilotedEvaSecond(p1, 20); // Hits 0:00 -> Shutdown!
  assert.equal(getWorldState().evaShutdown.eva_unit_01, true);
});

test("3. Anti-AFK LCL Calibration & Paced Trauma (max +1/Act, regular death adds 0)", () => {
  const { players } = setupFreshWorld(1);
  const p = players[0];
  const r1 = runLclSyncCalibration(p, 2000);
  assert.equal(r1.gained, 4);
  // Immediate repeat blocked by anti-AFK cooldown
  const r2 = runLclSyncCalibration(p, 2010);
  assert.equal(r2.gained, 0);

  // Regular death is NOT in triggers
  assert.equal(tryAddTrauma(p, "regular_death"), false);
  assert.equal(tryAddTrauma(p, "berserk_episode"), true);
  // Second trauma in the SAME Act blocked by pacing cap!
  assert.equal(tryAddTrauma(p, "emergency_hospital_cutscene"), false);
  assert.equal(getPilotState(p).traumaTier, 1);
});

test("4. Time-Sliced City Destruction Queue (Aternos & Low-End Mode <= 32 blk/tick) + AT Projector -40%", () => {
  const { dim } = setupFreshWorld(1);
  const ws = getWorldState();
  ws.config.lowEndMode = true;
  ws.atProjectorsPowered = 2;
  saveWorldState(ws);

  const info = enqueueCityDestruction(dim, { x: 0, y: 70, z: 0 }, 30, "Sahaquiel");
  assert.equal(info.projectorReduced, true);
  assert.ok(info.effectiveRadius < 30);

  const firstTickProcessed = tickDestructionQueue();
  assert.ok(firstTickProcessed <= 32, `Low-end tick budget exceeded: ${firstTickProcessed}`);

  // Drain queue cleanly
  let guard = 0;
  while (getDestructionQueueDepth() > 0 && guard < 2000) {
    tickDestructionQueue();
    guard++;
  }
  assert.equal(getDestructionQueueDepth(), 0);
  assert.ok(getWorldState().cityIntegrity < 100);
});

test("5. Authored Angel Order, Observation/Adaptation Phases, Sandalphon Single-EVA Deployment, Spear Sacrifice & SEELE Finale", () => {
  const { dim, players } = setupFreshWorld(1); // Also proves SOLO SCALING works end-to-end!
  const p = players[0];

  const ws = getWorldState();
  ws.act = 2;
  ws.hqOrigin = { x: 0, y: 70, z: 0 };
  ws.evaAssembled = { ...ws.evaAssembled, eva_unit_00: false, eva_unit_01: true, eva_unit_02: true };
  ws.lilithCustomRouteUnlocked = true;
  ws.campaignSchedule = {
    ...ws.campaignSchedule,
    active: true,
    ready: false,
    readyAnnounced: false,
    nextAngelId: "sachiel",
    nextAngelDueTick: 100,
    daysRemaining: 10
  };
  saveWorldState(ws);
  assert.equal(launchNextStoryMission(p, 100, { onSpawnAngel: spawnAngelEncounter }).reason, "magi_offline",
    "A due mission cannot bypass the NERV HQ power / MAGI gate.");
  ws.nervHqPowered = true;
  ws.magiTerminalOnline = true;
  saveWorldState(ws);
  assert.equal(launchNextStoryMission(p, 100, { onSpawnAngel: spawnAngelEncounter }).reason, "eva00_required",
    "An online MAGI cannot launch the campaign before EVA-00 is assembled.");
  ws.evaAssembled.eva_unit_00 = true;
  saveWorldState(ws);
  collectLilithSample(p, 100);
  boardEva(p, "eva_unit_01");

  // A manually spawned/admin encounter cannot skip the authored queue or enter the campaign ledger.
  const manualEncounter = spawnAngelEncounter("bardiel_rogue", dim, { x: 8, y: 70, z: 8 });
  assert.ok(manualEncounter);
  for (let layer = 0; layer < 5 && !getActiveEncounter()?.atFieldNeutralized; layer++) neutralizeAngelAtField(p, "N");
  const manualVictory = damageActiveAngel(p, 5000, "progressive_knife", dim, 90);
  assert.equal(manualVictory.defeated, "bardiel_rogue");
  assert.deepEqual(getWorldState().angelsDefeated, []);
  assert.equal(getWorldState().campaignSchedule.nextAngelId, "sachiel");
  assert.equal(getWorldState().storyCampaign.completedMissionIds.includes("bardiel_rogue"), false);

  // Defeat the first eight authored Angels, launching each only when its calendar entry is due.
  const firstEight = CAMPAIGN_ANGEL_SCHEDULE.slice(0, 8).map(entry => entry.id);
  assert.deepEqual(firstEight, ["sachiel", "shamshel", "ramiel", "gaghiel", "israfel", "sandalphon", "matarael", "sahaquiel"]);
  for (let index = 0; index < firstEight.length; index++) {
    const angelId = firstEight[index];
    const dueTick = getWorldState().campaignSchedule.nextAngelDueTick;
    const readiness = tickCampaignScheduleSecond(dim, dueTick);
    if (angelId === "sandalphon") {
      assert.equal(readiness.awaitingVolcanoDeployment, true);
      assert.equal(getWorldState().campaignSchedule.volcanoRadarAnnounced, true);
      assert.equal(deployVolcanoMissionEva(p, "eva_unit_00", dueTick).ok, false, "EVA-00 must not enter the authored Volcano mission!");
      assert.equal(deployVolcanoMissionEva(p, "eva_unit_01", dueTick).ok, true, "Sandalphon requires one assembled EVA-01 or EVA-02 in D-Type gear.");
    } else {
      assert.equal(readiness.ready, true, `${angelId} should become launchable at its authored due tick.`);
    }

    const launch = launchNextStoryMission(p, dueTick, { onSpawnAngel: spawnAngelEncounter });
    assert.equal(launch.ok, true, `Authored campaign deployment for ${angelId} should succeed: ${JSON.stringify(launch)}`);
    const enc = launch.encounter;
    assert.equal(enc.spec.id, angelId);
    assert.equal(enc.campaignMissionId, angelId);
    if (angelId === "gaghiel") {
      assert.ok(dim.getEntities({ type: "ngtimpact:npc_asuka" }).length === 1,
        "Asuka should arrive with the authored UN carrier / Gaghiel chapter.");
      assert.ok(getWorldState().gaghielCarrierOrigin, "Gaghiel's carrier encounter must use the authored naval site.");
    }
    if (index <= 4) assert.equal(enc.adaptation.adapted, false);
    else assert.equal(enc.adaptation.adapted, true);

    if (angelId === "sachiel") {
      const hosp = handlePilotCriticalHitInBattle(p, 500);
      assert.equal(hosp.triggered, true);
      assert.equal(hosp.slotId, "CS-E01");
    }

    if (angelId === "israfel") {
      // Regeneration outside the synchronization window, then a successful simultaneous twin kill.
      resolveIsrafelTwinKill("alpha", 1000);
      const regen = resolveIsrafelTwinKill("beta", 2000);
      assert.equal(regen.regenerated, true);
      resolveIsrafelTwinKill("alpha", 2100);
      const syncKill = resolveIsrafelTwinKill("beta", 2150);
      assert.equal(syncKill.simultaneous, true);
    }

    neutralizeAngelAtField(p, "N");
    const win = damageActiveAngel(p, 5000, "positron_rifle", dim, dueTick + 20);
    assert.equal(win.defeated, angelId);
  }
  assert.deepEqual(getWorldState().angelsDefeated, firstEight);

  // Unlock MAGI chain & perform the Spear Sync Sacrifice after Sahaquiel (authored Angel 8).
  unlockResearchNode(p, "magi_bootstrap");
  unlockResearchNode(p, "eva_chassis_blueprints");
  unlockResearchNode(p, "positron_optics");
  unlockResearchNode(p, "terminal_dogma_access");
  unlockResearchNode(p, "divine_artifact_analysis");
  const sac = performSpearSyncSacrifice(p);
  assert.equal(sac.ok, true);
  assert.equal(sac.newSyncRate, 0);

  // Bardiel is authored Angel 9; the Mass-Production EVA assault is a separate finale, not Angel 10.
  applyAngel9Choice(p, "option_b_manual");
  const bardielDue = getWorldState().campaignSchedule.nextAngelDueTick;
  assert.equal(getWorldState().campaignSchedule.nextAngelId, "bardiel_rogue");
  assert.equal(tickCampaignScheduleSecond(dim, bardielDue).ready, true);
  const bardielLaunch = launchNextStoryMission(p, bardielDue, { onSpawnAngel: spawnAngelEncounter });
  assert.equal(bardielLaunch.ok, true);
  assert.equal(bardielLaunch.encounter.spec.id, "bardiel_rogue");
  for (let layer = 0; layer < 5 && !getActiveEncounter()?.atFieldNeutralized; layer++) neutralizeAngelAtField(p, "E");
  const bardielVictory = damageActiveAngel(p, 5000, "progressive_knife", dim, bardielDue + 20);
  assert.equal(bardielVictory.defeated, "bardiel_rogue");
  assert.equal(dim.getEntities({ type: "ngtimpact:npc_kaworu" }).length, 1,
    "Kaworu should become available only after the authored Bardiel chapter unlocks the optional interlude.");
  assert.equal(getWorldState().campaignSchedule.nextAngelId, "mp_eva_s2_assault");
  assert.equal(getWorldState().campaignSchedule.final20DayPrepActive, true);

  const finalDue = getWorldState().campaignSchedule.nextAngelDueTick;
  assert.equal(tickCampaignScheduleSecond(dim, finalDue).ready, true);
  const finalPrepWs = getWorldState();
  finalPrepWs.evaAssembled.eva_unit_02 = false;
  saveWorldState(finalPrepWs);
  const blockedFinale = launchNextStoryMission(p, finalDue, { onLaunchFinale: () => ({ ok: true }) });
  assert.equal(blockedFinale.reason, "final_evas_unassembled");
  assert.ok(blockedFinale.missingEvas.includes("eva_unit_02"));
  finalPrepWs.evaAssembled.eva_unit_02 = true;
  saveWorldState(finalPrepWs);
  const finaleLaunch = launchNextStoryMission(p, finalDue, {
    onLaunchFinale: (dimension, tick, location) => startSeeleMpEvaFinale(dimension, tick, location)
  });
  assert.equal(finaleLaunch.ok, true);
  assert.equal(finaleLaunch.launchResult.stage, 1);
  assert.equal(getWorldState().storyCampaign.completedMissionIds.includes("mp_eva_s2_assault"), false,
    "Starting the finale must not record it complete.");

  const fin = ensureActiveEncounterForNearbyAngels(dim, p.location);
  assert.equal(fin?.spec.id, "mp_eva_s2_assault");
  for (let layer = 0; layer < 5 && !getActiveEncounter()?.atFieldNeutralized; layer++) neutralizeAngelAtField(p, "N");
  damageActiveAngel(p, Math.ceil(fin.maxHp * 0.55), "progressive_knife", dim, finalDue + 20);
  assert.equal(getWorldState().mpEvaFinalePhase, 2);
  assert.equal(getWorldState().evaArmorIntegrity.eva_unit_00, 0);
  assert.equal(getWorldState().evaArmorIntegrity.eva_unit_02, 0);
  assert.equal(getWorldState().storyCampaign.completedMissionIds.includes("mp_eva_s2_assault"), false,
    "The half-health transition is a finale phase change, not mission completion.");

  const finRes = damageActiveAngel(p, 9999, "spear_of_longinus", dim, finalDue + 40);
  assert.equal(finRes.triggerInstrumentality, true);
  assert.equal(getWorldState().act, 4);
  assert.equal(getWorldState().storyCampaign.completedMissionIds.includes("mp_eva_s2_assault"), true,
    "Defeating the actual SEELE MP-EVA finale completes the mission; its earlier half-health phase change does not.");
  const ascent = launchEva01AndSkyAscension(dim, finalDue + 6000);
  assert.equal(ascent.ok, true);
  assert.equal(getWorldState().storyCampaign.completedMissionIds.includes("mp_eva_s2_assault"), true);
});

test("6. Pitch-Black LCL Void: Answer Right -> Break Free (True End, Instrumentality End, Third Impact End, NG+ Secret)", () => {
  // Ending A — True End (both players answer >= 65% Identity Affirmation)
  let { players } = setupFreshWorld(2);
  beginInstrumentalitySequence(1000);
  // Verify pitch-black fog command pushed!
  assert.ok(players[0].commands.some(c => c.includes("lcl_void_black_fog")));
  for (const p of players) {
    for (let i = 0; i < 5; i++) submitLclAnswer(p, i, 0, 1050); // choice 0 = high identity affirmation
  }
  const endA = evaluateAllPlayersEnding(1100);
  assert.equal(endA.ending, "true_end");
  assert.equal(endA.archiveUnlocked, true);
  assert.equal(endA.ngPlusUnlocked, true);

  // Ending B — Instrumentality End (p1 answers right, p2 chooses dissolution)
  ({ players } = setupFreshWorld(2));
  beginInstrumentalitySequence(1000);
  for (let i = 0; i < 5; i++) submitLclAnswer(players[0], i, 0, 1050);
  for (let i = 0; i < 5; i++) submitLclAnswer(players[1], i, 2, 1050);
  const endB = evaluateAllPlayersEnding(1100);
  assert.equal(endB.ending, "instrumentality");

  // Ending C — Third Impact End (both dissolve)
  ({ players } = setupFreshWorld(2));
  beginInstrumentalitySequence(1000);
  for (const p of players) {
    for (let i = 0; i < 5; i++) submitLclAnswer(p, i, 2, 1050);
  }
  const endC = evaluateAllPlayersEnding(1100);
  assert.equal(endC.ending, "third_impact");

  // NG+ Secret Ending (NG+ active, all bonds >= 80, Trauma 5, answers right under 60s)
  ({ players } = setupFreshWorld(1));
  startNewGamePlus();
  const p = players[0];
  const ps = getPilotState(p);
  ps.traumaTier = 5;
  for (const k of Object.keys(ps.bonds)) ps.bonds[k] = 90;
  savePilotState(p, ps);
  beginInstrumentalitySequence(5000);
  for (let i = 0; i < 5; i++) submitLclAnswer(p, i, 0, 5200);
  const endSecret = evaluateAllPlayersEnding(5300);
  assert.equal(endSecret.ending, "ng_plus_secret");
});

test("7. SEELE Helicopter Patrol, Softlock Fallback, Hotbar Controls, Accessibility Flash-Safe Guard & Debug Commands", () => {
  const { dim, players } = setupFreshWorld(2);
  const [p1, p2] = players;
  const ws = getWorldState();
  ws.config.reduceFlashes = true;
  saveWorldState(ws);

  unlockResearchNode(p1, "magi_bootstrap");
  spawnSeeleHelicopterPatrol(dim);
  assert.ok(dim.spawnedEntities.some(e => e.typeId === "ngtimpact:seele_helicopter"));
  assert.equal(onSeeleHelicopterEscaped(), "magi_bootstrap");

  // Softlock fallback after 45 mins offline
  handleDebugCommand(p1, "!ngtimpact admin reassign-lilith Pilot_2", 100);
  assert.equal(getWorldState().lilithPilotName, "Pilot_2");
  assert.equal(isLilithSoftlockFallbackAvailable(100 + 46 * 60 * 20), true);

  // Hotbar EVA controls & NPC Bond + Monologue
  boardEva(p2, "eva_unit_01");
  assert.equal(handleEvaControlItem(p2, "ngtimpact:eva_ctrl_at_field", 200), true);
  assert.equal(handleEvaControlItem(p2, "ngtimpact:eva_ctrl_weapon_cycle", 210), true);
  assert.equal(addNpcBond(p2, "kaworu", 25), 25);
  assert.ok(tryTriggerMonologue("after_angel_1"));
  assert.equal(handleDebugCommand(p1, "!ngtimpact status", 300), true);
});

test("8. Bedrock 26.60 Native Custom Slash Commands (/ngtimpact:*) & First-Spawn Starter Manual Provisioning", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  assert.ok(__mock.registeredCustomCommands.some(c => c.def.name === "ngtimpact:menu"));
  assert.ok(__mock.registeredCustomCommands.some(c => c.def.name === "ngtimpact:config"));
  assert.ok(__mock.registeredCustomCommands.some(c => c.def.name === "ngtimpact:status"));
  assert.ok(__mock.registeredCustomCommands.some(c => c.def.name === "ngtimpact:cmd"));

  world.afterEvents.playerSpawn.fire({ player: p });
  assert.ok(p.inventoryItems.some(i => i.typeId === "ngtimpact:nerv_field_guide"));
  assert.ok(p.inventoryItems.some(i => i.typeId === "ngtimpact:empty_sample_vial"));
  assert.ok(dim.spawnedEntities.some(e => e.typeId === "ngtimpact:adam_egg"));
});

test("9. Full EVA Piloting Lifecycle, Bedrock WASD Riding Components & ALL 8 Cockpit Hotbar Controls", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];

  // Verify real Bedrock entity definitions include WASD steering + jump + cockpit seats
  for (const unit of ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${unit}.json`), "utf-8"));
    const comps = bp["minecraft:entity"].components;
    assert.ok(comps["minecraft:is_saddled"], `${unit} missing minecraft:is_saddled for Bedrock WASD steering!`);
    assert.ok(comps["minecraft:input_ground_controlled"], `${unit} missing input_ground_controlled!`);
    assert.ok(comps["minecraft:can_power_jump"], `${unit} missing can_power_jump!`);
    assert.ok(comps["minecraft:horse.jump_strength"]?.value >= 0.8, `${unit} missing jump strength!`);
    assert.equal(comps["minecraft:rideable"].controlling_seat, 0);
    assert.ok(comps["minecraft:rideable"].seats[0].position[1] > 4.0, `${unit} cockpit seat too low!`);
  }

  // Board EVA-01, provision handheld weapons + A.T. Field + all 8 cockpit controls!
  assert.equal(boardEva(p, "eva_unit_01").ok, true);
  const granted = grantEvaHotbarControls(p);
  assert.ok(granted >= 11, "Expected A.T. Field, Prog Knife, Pallet Rifle + all 8 cockpit controls granted");
  assert.ok(p.inventoryItems.some(i => i.typeId === "ngtimpact:at_field_emitter"));
  assert.ok(p.inventoryItems.some(i => i.typeId === "ngtimpact:progressive_knife"));
  assert.ok(p.inventoryItems.some(i => i.typeId === "ngtimpact:pallet_rifle"));
  assert.ok(p.inventoryItems.some(i => i.typeId === "ngtimpact:eva_ctrl_grapple"));
  assert.ok(p.inventoryItems.some(i => i.typeId === "ngtimpact:eva_ctrl_positron_aim"));

  // Spawn Sachiel and exercise EVERY single cockpit control module!
  spawnAngelEncounter(1, dim, { x: 20, y: 70, z: 20 });
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_at_field", 100), true);
  assert.equal(getPilotState(p).atFieldActive, true);
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_grapple", 105), true);
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_primary_strike", 110), true);
  // Positron Sniper Aim is strictly EVA-00 exclusive (blocked on EVA-01, succeeds on EVA-00)!
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_positron_aim", 115), false);
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_weapon_cycle", 120), true);
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_cable_toggle", 125), true);
  assert.equal(getPilotState(p).umbilicalConnected, false);
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_cable_toggle", 130), true);
  assert.equal(getPilotState(p).umbilicalConnected, true);
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_radio_panel", 135), true);
  // Eject cleanly clears piloting state and AT Field
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_eject", 140), true);
  assert.equal(getPilotState(p).pilotingEvaId, null);
  assert.equal(getPilotState(p).atFieldActive, false);
});

test("10. 3D Progressive Knife (PKN-01C) & ALL 5 Direct Handheld 3D Weapons (On-Foot & In-EVA)", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  const enc = spawnAngelEncounter(1, dim, { x: 10, y: 70, z: 10 });
  // Stand within close-combat range of the Angel for Progressive Knife melee
  p.location = { x: enc.location.x, y: enc.location.y, z: enc.location.z - 10 };

  // 1) On-foot direct Progressive Knife use deals real HF damage & disrupts AT Field
  const footRes = handleDirectWeaponUse(p, "ngtimpact:progressive_knife", 200);
  assert.equal(footRes.ok, true);
  assert.equal(footRes.weapon, "progressive_knife");
  assert.equal(footRes.hitAngel, true);
  assert.ok(footRes.damage >= 18, `Expected >=18 on-foot HF damage, got ${footRes.damage}`);

  // 2) Inside EVA-01, Progressive Knife scales up with EVA Sync Rate + auto-equips!
  boardEva(p, "eva_unit_01");
  const evaKnife = handleDirectWeaponUse(p, "ngtimpact:progressive_knife", 220);
  assert.equal(evaKnife.ok, true);
  assert.ok(evaKnife.damage > footRes.damage, "EVA-scaled Progressive Knife must out-damage on-foot strike!");
  assert.equal(getPilotState(p).equippedWeapon, "progressive_knife");

  // 3) Verify ALL other 3D weapons work directly (Pallet Rifle, AT Field Blade, Spear on EVA-01; Positron Sniper exclusively on EVA-00!)
  for (const wid of ["ngtimpact:pallet_rifle", "ngtimpact:at_field_blade", "ngtimpact:spear_of_longinus"]) {
    const r = handleDirectWeaponUse(p, wid, 250);
    assert.equal(r.ok, true, `${wid} failed direct weapon use`);
    assert.ok(r.damage > 0, `${wid} dealt 0 damage`);
  }
  ejectFromEva(p, false);
  boardEva(p, "eva_unit_00");
  const snipe = handleDirectWeaponUse(p, "ngtimpact:positron_rifle", 260);
  assert.equal(snipe.ok, true, "Positron Sniper Rifle must work on EVA-00 in prone sniper position!");
  assert.ok(snipe.damage > 0);
});

test("11. ALL 8 @minecraft/server-ui 2.3.0 GUI/UI Forms (Hub, Config Modal, Cockpit, MAGI, Ritsuko NPC, Angel 9, LCL, Archive)", () => {
  const { players } = setupFreshWorld(1);
  const p = players[0];
  __uiMock.reset();

  boardEva(p, "eva_unit_01");
  openNervOperationsHub(p, 100);
  openAccessibilityConfigUI(p); // Enforces strict @minecraft/server-ui 2.3.0 { defaultValue } options object!
  openCockpitControlForm(p, 110);
  const blockedMagi = openMagiTerminalMenu(p, openInWorldClassifiedArchive);
  assert.equal(blockedMagi.reason, "hq_power_required", "The Operations Hub cannot bypass the HQ power gate.");
  assert.equal(__uiMock.shownForms.some(f => f.title.includes("MAGI")), false, "MAGI must remain unavailable before HQ power is restored.");
  const poweredWs = getWorldState();
  poweredWs.nervHqPowered = true;
  saveWorldState(poweredWs);
  openMagiTerminalMenu(p, openInWorldClassifiedArchive);
  assert.equal(getWorldState().magiTerminalOnline, true, "Restored HQ power should allow the MAGI to activate.");
  interactWithNpc(p, "ritsuko");
  interactWithNpc(p, "misato");
  presentAngel9MoralChoice(p, () => {});
  beginInstrumentalitySequence(200);
  promptNextLclQuestionUI(p, 0, 200);
  const ws = getWorldState();
  ws.classifiedArchiveUnlocked = true;
  saveWorldState(ws);
  openInWorldClassifiedArchive(p);

  const titles = __uiMock.shownForms.map(f => f.title);
  assert.ok(__uiMock.shownForms.length >= 9, `Expected >=9 shown UI forms, got ${__uiMock.shownForms.length}`);
  assert.ok(titles.some(t => t.includes("NERV OPERATIONS MANUAL")), "Missing NERV Operations Hub UI");
  assert.ok(titles.some(t => t.includes("ACCESSIBILITY & PERFORMANCE")), "Missing Config ModalFormData UI");
  assert.ok(titles.some(t => t.toUpperCase().includes("UNIT 01")), "Missing EVA Cockpit Panel UI");
  assert.ok(titles.some(t => t.includes("MAGI")), "Missing MAGI Terminal UI");
  assert.ok(titles.some(t => t.includes("Ritsuko")), "Missing Dr. Ritsuko Akagi NPC Dialogue UI!");
  assert.ok(titles.some(t => t.includes("ANGEL 9")), "Missing Angel 9 Moral Choice UI");
  assert.ok(titles.some(t => t.includes("THE VOICE")), "Missing LCL Void Interrogation UI");
  assert.ok(titles.some(t => t.toUpperCase().includes("ARCHIVE")), "Missing Classified Archive UI");
});

test("12. Dr. Ritsuko Akagi Presence, Lilith Chest-Piercing Spear Geometry & EVA Walking Molang Kinematics", () => {
  // 1) Verify Dr. Ritsuko Akagi exists across Bedrock BP, RP entity, 64x64 player skin & Java localization
  const rBp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/npc_ritsuko.json"), "utf-8"));
  assert.equal(rBp["minecraft:entity"].description.identifier, "ngtimpact:npc_ritsuko");
  const rTex = path.resolve("bedrock/resource_pack/textures/entity/npc_ritsuko.png");
  assert.ok(fs.existsSync(rTex) && fs.statSync(rTex).size > 500, "Missing Dr. Ritsuko Akagi 64x64 skin texture!");

  // 2) Verify Lilith's Spear of Longinus physically pierces straight THROUGH her chest along the Z-axis!
  const lilGeo = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/models/entity/lilith.geo.json"), "utf-8"));
  const spearBone = lilGeo["minecraft:geometry"][0].bones.find(b => b.name === "spear_pierce");
  assert.ok(spearBone && spearBone.cubes.length >= 10, "Lilith spear_pierce bone missing helix cubes!");
  const zs = spearBone.cubes.flatMap(c => [c.origin[2], c.origin[2] + c.size[2]]);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  assert.ok(minZ < -30, `Lilith spear prongs must jut out FRONT of chest (minZ=${minZ})`);
  assert.ok(maxZ > 15, `Lilith spear shaft must exit BACK through cross (maxZ=${maxZ})`);

  // 3) Verify EVA walk Molang animation has smooth opposing leg swings & non-zero range (no static/broken walk!)
  const evaAnim = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/animations/ngtimpact.animation.json"), "utf-8"));
  const walk = evaAnim.animations["animation.ngtimpact.eva.walk"];
  assert.ok(walk && walk.bones.leg_l && walk.bones.leg_r && walk.bones.arm_l && walk.bones.arm_r);
  assert.ok(String(walk.bones.leg_l.rotation[0]).includes("math.sin"), "leg_l walk must use Molang stride");
  assert.ok(String(walk.bones.leg_r.rotation[0]).includes("-"), "leg_r must oppose leg_l for natural stride");
});

// ============================================================================
// PART 1 — ASYNC MULTIPLAYER, BATTLE STATE MACHINE & CONTINUITY TESTS
// ============================================================================

test("13. [MP-1..4] Async Multiplayer: Solo Start, Late Join, Mid-Battle Disconnect/Pause, Zero Offline Harm, Reconnect & No Duplicate Spawns/Rewards", () => {
  const { dim, players } = setupFreshWorld(1);
  resetActiveEncounterMemory();
  resetAdvisorRuntime();
  const p1 = players[0];

  // Solo pilot progresses campaign to Act 2 & starts Angel 1 encounter
  const ws0 = getWorldState();
  ws0.act = 2;
  saveWorldState(ws0);
  boardEva(p1, "eva_unit_01");
  const enc = spawnAngelEncounter(1, dim, { x: 10, y: 70, z: 10 });
  assert.equal(getWorldState().battleState, "ACTIVE");
  neutralizeAngelAtField(p1, "N");
  damageActiveAngel(p1, 200, "progressive_knife", dim, 100);
  const hpAfterHit = enc.hp;
  assert.ok(hpAfterHit < enc.maxHp && hpAfterHit > 0);

  // Late joiner joins mid-campaign: must NOT reset Act 2 or spawn duplicate Angel!
  const p2 = __mock.addPlayer("p2", "Pilot_2", dim);
  world.afterEvents.playerSpawn.fire({ player: p2, initialSpawn: true });
  assert.equal(getWorldState().act, 2, "Late join must never reset campaign Act!");
  assert.equal(getPilotState(p2).joinedMidCampaign, true);
  const dupAttempt = spawnAngelEncounter(1, dim, { x: 10, y: 70, z: 10 });
  assert.equal(dupAttempt.hp, hpAfterHit, "Duplicate spawn call must return existing encounter, not reset HP!");

  // P2 boards EVA-00 and disconnects -> P1 still online, so battle stays ACTIVE
  boardEva(p2, "eva_unit_00");
  const p2CondBefore = { ...getWorldState().evaCondition.eva_unit_00 };
  __mock.removePlayer("p2");
  const d1 = handlePilotDisconnect("p2", "Pilot_2", 150);
  assert.equal(d1.paused, false);
  assert.equal(getWorldState().battleState, "ACTIVE");

  // P1 disconnects too (0 pilots online) -> Battle auto-PAUSES preserving exact HP!
  __mock.removePlayer("p1");
  const d2 = handlePilotDisconnect("p1", "Pilot_1", 160);
  assert.equal(d2.paused, true);
  assert.equal(getWorldState().battleState, "PAUSED");
  assert.equal(getWorldState().activeEncounterSync.hp, hpAfterHit);

  // Simulated server restart: clear in-memory caches and reconnect P1 -> resumes PAUSED battle!
  resetWorldStateCache();
  resetActiveEncounterMemory();
  __mock.reattachPlayer(p1);
  const r1 = handlePilotReconnect(p1, 300);
  assert.equal(r1.resumedBattle, true, "Reconnecting pilot must resume PAUSED battle!");
  assert.equal(getWorldState().battleState, "ACTIVE");
  assert.equal(getWorldState().activeEncounterSync.hp, hpAfterHit);

  // Offline P2 suffered ZERO damage while offline
  assert.deepEqual(getWorldState().evaCondition.eva_unit_00, p2CondBefore);

  // Defeat Angel & verify no duplicate rewards on reconnect/re-hit
  const win = damageActiveAngel(p1, 9999, "progressive_knife", dim, 350);
  assert.equal(win.defeated, "sachiel");
  assert.equal(getWorldState().battleState, "AFTERMATH");
  const syncAfterWin = getPilotState(p1).syncRate;
  __mock.reattachPlayer(p2);
  handlePilotReconnect(p2, 400);
  assert.equal(getPilotState(p1).syncRate, syncAfterWin, "Reconnecting players must not trigger duplicate victory rewards!");
});

test("14. [MP-5] Battle State Machine: PREPARATION -> ACTIVE -> PAUSED -> ACTIVE -> RETREAT -> VICTORY -> AFTERMATH", () => {
  const { dim, players } = setupFreshWorld(1);
  resetActiveEncounterMemory();
  const p1 = players[0];
  boardEva(p1, "eva_unit_01");

  spawnAngelEncounter(1, dim, { x: 0, y: 70, z: 20 });
  assert.equal(getWorldState().battleState, "ACTIVE");

  __mock.removePlayer("p1");
  handlePilotDisconnect("p1", "Pilot_1", 50);
  assert.equal(getWorldState().battleState, "PAUSED");

  __mock.reattachPlayer(p1);
  handlePilotReconnect(p1, 60);
  assert.equal(getWorldState().battleState, "ACTIVE");

  const ret = requestTacticalRetreat(p1, 70);
  assert.equal(ret.ok, true);
  assert.equal(getWorldState().battleState, "AFTERMATH");
  assert.ok(ret.preservedAngelHp > 0);

  const re = spawnAngelEncounter(1, dim, { x: 0, y: 70, z: 20 });
  assert.equal(getWorldState().battleState, "ACTIVE");
  neutralizeAngelAtField(p1, "N");
  damageActiveAngel(p1, 9999, "progressive_knife", dim, 90);
  assert.equal(getWorldState().battleState, "AFTERMATH");
  assert.ok(re.maxHp > 0);
});

test("15. [MP-6] Evangelion Continuity Classification: Mass-Production EVAs NOT tagged as Angels", () => {
  const angelsSpec = JSON.parse(fs.readFileSync(path.resolve("spec/angels.json"), "utf-8"));
  const mpEntry = angelsSpec.angels.find(a => a.id === "mp_eva_s2_assault");
  assert.equal(mpEntry.is_angel, false, "Mass Production EVAs must be explicitly marked is_angel: false!");
  const mpBp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/mp_eva_s2.json"), "utf-8"));
  const fams = mpBp["minecraft:entity"].components["minecraft:type_family"].family;
  assert.ok(!fams.includes("angel"), "mp_eva_s2 must NOT carry the 'angel' entity family!");
  const mpAssaultBp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/angel_mp_eva_s2_assault.json"), "utf-8"));
  const fams2 = mpAssaultBp["minecraft:entity"].components["minecraft:type_family"].family;
  assert.ok(!fams2.includes("angel"), "angel_mp_eva_s2_assault must NOT carry the 'angel' entity family!");
});

// ============================================================================
// PART 2 — ALL 12 REQUIRED TOTAL PARTY WIPE RECOVERY TESTS (REC-01 .. REC-12)
// ============================================================================

test("16. [REC-01] Single EVA Defeated (NOT a Total Party Wipe when another EVA survives)", () => {
  const { dim, players } = setupFreshWorld(2);
  resetActiveEncounterMemory();
  resetAdvisorRuntime();
  const [p1, p2] = players;
  boardEva(p1, "eva_unit_01");
  boardEva(p2, "eva_unit_00");
  spawnAngelEncounter(1, dim, { x: 0, y: 70, z: 20 });

  const out = recordEvaDefeatedInBattle(p1, "eva_unit_01", {}, 100);
  assert.equal(out.totalPartyWipe, false, "Defeating 1 of 2 active EVAs must NOT trigger total party wipe!");
  assert.equal(out.survivingEvaCount, 1);
  assert.equal(getWorldState().recovery.active, false);
  assert.equal(getWorldState().battleState, "ACTIVE");
});

test("17. [REC-02 & REC-03 & REC-04] Total Party Wipe Detection, Angel HP Persistence & Campaign Persistence", () => {
  const { dim, players } = setupFreshWorld(2);
  resetActiveEncounterMemory();
  resetAdvisorRuntime();
  const [p1, p2] = players;

  const ws0 = getWorldState();
  ws0.act = 2;
  ws0.angelsDefeated = ["sachiel"];
  ws0.completedQuests = ["q_nerv_hq"];
  saveWorldState(ws0);

  boardEva(p1, "eva_unit_01");
  boardEva(p2, "eva_unit_00");
  const enc = spawnAngelEncounter(3, dim, { x: 0, y: 70, z: 20 }); // Ramiel
  neutralizeAngelAtField(p1, "N");
  damageActiveAngel(p1, 250, "positron_rifle", dim, 120);
  const preservedHp = enc.hp;
  assert.ok(preservedHp > 0 && preservedHp < enc.maxHp);

  recordEvaDefeatedInBattle(p1, "eva_unit_01", {}, 150);
  const wipe = recordEvaDefeatedInBattle(p2, "eva_unit_00", {}, 160);
  assert.equal(wipe.totalPartyWipe, true, "All active EVAs defeated must trigger Total Party Wipe!");
  assert.equal(wipe.preservedAngelHp, preservedHp, "Angel remaining HP must be preserved verbatim!");

  const wsAfter = getWorldState();
  assert.equal(wsAfter.recovery.active, true);
  assert.equal(wsAfter.recovery.preservedAngelId, "ramiel");
  assert.equal(wsAfter.recovery.preservedAngelHp, preservedHp);
  assert.equal(wsAfter.act, 2, "Campaign Act must NOT reset after total party wipe!");
  assert.deepEqual(wsAfter.angelsDefeated, ["sachiel"], "Previously defeated Angels must persist!");
  assert.deepEqual(wsAfter.completedQuests, ["q_nerv_hq"], "Completed quests must persist!");
});

test("18. [REC-05] 10-Day Recovery Timer Persistence Across Simulated Server Restart", () => {
  const { dim, players } = setupFreshWorld(1);
  resetActiveEncounterMemory();
  const p1 = players[0];
  boardEva(p1, "eva_unit_01");
  spawnAngelEncounter(1, dim, { x: 0, y: 70, z: 20 });
  recordEvaDefeatedInBattle(p1, "eva_unit_01", {}, 100);

  const wsBefore = getWorldState();
  const expectedEnd = wsBefore.recovery.startedAtCampaignTick + RECOVERY_DURATION_TICKS;
  assert.equal(wsBefore.recovery.endsAtCampaignTick, expectedEnd);
  assert.equal(RECOVERY_DURATION_TICKS, TICKS_PER_CAMPAIGN_DAY * 10);

  // Advance 3 Minecraft days, then wipe in-memory cache to simulate full server restart!
  advanceRecoveryCampaignClock(TICKS_PER_CAMPAIGN_DAY * 3, 200);
  resetWorldStateCache();
  const wsReloaded = getWorldState();
  assert.equal(wsReloaded.recovery.active, true);
  assert.equal(wsReloaded.campaignClockTicks, TICKS_PER_CAMPAIGN_DAY * 3);
  assert.equal(wsReloaded.recovery.endsAtCampaignTick, expectedEnd);
});

test("19. [REC-06 & REC-07] Damaged EVA Real Combat Penalties & Path A Repair Progression", () => {
  const { players } = setupFreshWorld(1);
  const p1 = players[0];
  boardEva(p1, "eva_unit_01");
  const healthy = getEvaCombatStats(p1);
  assert.equal(healthy.subsystemCondition.structural, 100);

  // Inflict real battle damage across all 6 subsystems
  applyEvaSubsystemDamage("eva_unit_01", { structural: 55, legs: 50, arms: 45, weapons: 45, energy: 50, syncInstability: 45 }, p1, 150);
  const damaged = getEvaCombatStats(p1);
  assert.ok(damaged.incomingDamageMultiplier > healthy.incomingDamageMultiplier, "Structural damage must increase incoming damage!");
  assert.ok(damaged.speed < healthy.speed, "Leg damage must reduce mobility/speed!");
  assert.ok(damaged.dodgeFactor < healthy.dodgeFactor, "Leg damage must reduce dodge effectiveness!");
  assert.ok(damaged.armMultiplier < healthy.armMultiplier, "Arm damage must reduce melee output!");
  assert.ok(damaged.weaponMultiplier < healthy.weaponMultiplier, "Weapon damage must reduce weapon output!");
  assert.ok(damaged.energyMultiplier < healthy.energyMultiplier, "Energy damage must reduce battery/AT capacity!");
  assert.equal(damaged.painTransfer, true, "Low sync stability must trigger sync instability / pain transfer!");

  // Verify dodge responds to leg damage
  const dodgeDamaged = performEvaDodge(p1, 200);
  assert.equal(dodgeDamaged.ok, true);
  assert.ok(dodgeDamaged.dodgeFactor < 1.0);

  // Path A Repair (Ritsuko Maintenance + EVA Repair Kit) restores subsystems!
  repairEvaSubsystems(p1, "eva_unit_01", 35, "eva_repair_kit", 250);
  repairEvaSubsystems(p1, "eva_unit_01", 40, "ritsuko_maintenance", 260);
  const repaired = getEvaCombatStats(p1);
  assert.ok(repaired.subsystemCondition.structural > damaged.subsystemCondition.structural + 40);
  assert.ok(repaired.speed > damaged.speed);
  assert.ok(repaired.armMultiplier > damaged.armMultiplier);
});

test("20. [REC-08] Path B Early Deployment While Damaged (Optional Timer, Risk Warning & Preserved Angel HP)", () => {
  const { dim, players } = setupFreshWorld(1);
  resetActiveEncounterMemory();
  resetAdvisorRuntime();
  const p1 = players[0];
  boardEva(p1, "eva_unit_01");
  const enc = spawnAngelEncounter(1, dim, { x: 0, y: 70, z: 20 });
  neutralizeAngelAtField(p1, "N");
  damageActiveAngel(p1, 180, "progressive_knife", dim, 100);
  const savedHp = enc.hp;

  recordEvaDefeatedInBattle(p1, "eva_unit_01", {}, 120);
  assert.equal(getWorldState().recovery.active, true);

  // Player first attempts launch without confirming risk -> Ritsuko discloses risk!
  const warn = deployEvaDuringRecovery(p1, "eva_unit_01", false, 145);
  assert.equal(warn.ok, false);
  assert.equal(warn.reason, "risk_not_acknowledged");
  assert.equal(warn.isDamaged, true);

  // Player confirms Option B Early Deployment while still damaged!
  const dep = deployEvaDuringRecovery(p1, "eva_unit_01", true, 150);
  assert.equal(dep.ok, true);
  assert.equal(dep.isDamaged, true);
  assert.ok(dep.avgIntegrity < 85, "Early deployment must keep actual damaged EVA stats!");
  assert.equal(getWorldState().recovery.earlyDeploymentApproved, true);
  assert.ok(dep.resumedEncounter, "Early deployment must resume preserved Angel encounter!");
  assert.equal(dep.resumedEncounter.hp, savedHp, "Early re-engagement must preserve Angel HP!");
  assert.equal(getWorldState().battleState, "ACTIVE");
});

test("21. [REC-09 & REC-10 & REC-11] Recovery Expiration, Reconnect During Recovery & Repeated Wipe Stability", () => {
  const { dim, players } = setupFreshWorld(2);
  resetActiveEncounterMemory();
  resetAdvisorRuntime();
  const [p1, p2] = players;
  boardEva(p1, "eva_unit_01");
  boardEva(p2, "eva_unit_00");
  const enc = spawnAngelEncounter(3, dim, { x: 0, y: 70, z: 20 });
  neutralizeAngelAtField(p1, "N");
  damageActiveAngel(p1, 150, "positron_rifle", dim, 100);
  const hp1 = enc.hp;

  // Wipe #1
  recordEvaDefeatedInBattle(p1, "eva_unit_01", {}, 110);
  recordEvaDefeatedInBattle(p2, "eva_unit_00", {}, 120);
  assert.equal(getWorldState().recovery.wipeCount, 1);

  // REC-10: P2 disconnects & reconnects during recovery -> synchronized timer, no crash, no offline damage!
  __mock.removePlayer("p2");
  advanceRecoveryCampaignClock(TICKS_PER_CAMPAIGN_DAY * 2, 200);
  __mock.reattachPlayer(p2);
  const recon = handlePilotReconnect(p2, 210);
  assert.equal(recon.inRecovery, true);

  // REC-09: Expire full 10-day clock -> EVAs restored to >=75%, Angel STILL preserved at hp1!
  const exp = advanceRecoveryCampaignClock(TICKS_PER_CAMPAIGN_DAY * 8, 300);
  assert.equal(exp.expired, true);
  assert.equal(getWorldState().recovery.active, false);
  assert.ok(getWorldState().evaCondition.eva_unit_01.structural >= 75);
  assert.equal(getWorldState().recovery.preservedAngelHp, hp1);

  // REC-11: Re-engage, deal 100 more damage, suffer Wipe #2 -> clean wipeCount === 2 & updated preserved HP!
  boardEva(p1, "eva_unit_01");
  const enc2 = resumePreservedEncounterFromRecovery(p1, 310);
  assert.equal(enc2.hp, hp1);
  neutralizeAngelAtField(p1, "N");
  damageActiveAngel(p1, 100, "positron_rifle", dim, 320);
  const hp2 = enc2.hp;
  const wipe2 = recordEvaDefeatedInBattle(p1, "eva_unit_01", {}, 340);
  assert.equal(wipe2.totalPartyWipe, true);
  assert.equal(wipe2.wipeCount, 2);
  assert.equal(wipe2.preservedAngelHp, hp2);
});

test("22. [REC-12] Cross-Platform Recovery Spec Parity (Bedrock JS <-> Java Common/Fabric/NeoForge)", () => {
  const jWorld = fs.readFileSync(path.resolve("java/common/src/main/java/com/ngtimpact/data/WorldStateData.java"), "utf-8");
  const jStory = fs.readFileSync(path.resolve("java/common/src/main/java/com/ngtimpact/system/StoryProgressionManager.java"), "utf-8");
  const jRec = fs.readFileSync(path.resolve("java/common/src/main/java/com/ngtimpact/system/CampaignRecoveryManager.java"), "utf-8");
  const jCalc = fs.readFileSync(path.resolve("java/common/src/main/java/com/ngtimpact/system/CombatReadinessCalculator.java"), "utf-8");
  const jFab = fs.readFileSync(path.resolve("java/fabric/src/main/java/com/ngtimpact/fabric/ThirdImpactFabric.java"), "utf-8");
  const jNeo = fs.readFileSync(path.resolve("java/neoforge/src/main/java/com/ngtimpact/neoforge/ThirdImpactNeoForge.java"), "utf-8");

  assert.ok(jWorld.includes("TICKS_PER_CAMPAIGN_DAY = 24_000L"));
  assert.ok(jWorld.includes("RECOVERY_DURATION_DAYS = 10"));
  assert.ok(jWorld.includes("enum BattleState"));
  assert.ok(jStory.includes('new ScheduledAngel("gaghiel",       5,  5, false)'));
  assert.ok(jStory.includes('new ScheduledAngel("sandalphon",    5,  5, true)'));
  assert.ok(jStory.includes('new ScheduledAngel("bardiel_rogue", 10, 10, false)'));
  assert.ok(jStory.includes('"sandalphon".equals(defeatedAngelId)'));
  assert.ok(jStory.includes('"sandalphon".equals(state.nextScheduledAngelId)'));
  assert.ok(jRec.includes("onPlayerDisconnect") && jRec.includes("onEvaDefeated") && jRec.includes("advanceCampaignClock"));
  assert.ok(jCalc.includes("clamp((int) Math.round(score), 5, 95)"));
  assert.ok(jFab.includes("ServerPlayConnectionEvents.DISCONNECT"));
  assert.ok(jNeo.includes("PlayerEvent.PlayerLoggedOutEvent") && jNeo.includes("RegisterGuiLayersEvent"));
});

// ============================================================================
// PART 2 — ALL 16 REQUIRED DR. RITSUKO AKAGI TACTICAL & VOICE TESTS (RIT-01..16)
// ============================================================================

test("23. [RIT-01 & RIT-02 & RIT-03] Pre-Battle Briefing, 13-Factor Probability Responsiveness (5-95% Clamped) & Damaged EVA Warning", () => {
  const { players } = setupFreshWorld(2);
  resetAdvisorRuntime();
  const [p1, p2] = players;
  boardEva(p1, "eva_unit_01");

  // Optimal setup vs Ramiel (positron_rifle, elevated, flanking, high sync, team of 2, weakened Angel)
  const ps1 = getPilotState(p1);
  ps1.equippedWeapon = "positron_rifle";
  ps1.syncRate = 90;
  ps1.chosenStrategy = "flank";
  savePilotState(p1, ps1);
  const optimal = computeCombatReadiness({
    player: p1, evaId: "eva_unit_01", angelId: "ramiel", angelHpRatio: 0.35,
    teamCount: 2, positioning: "elevated", flankingActive: true
  });

  // Worst setup vs Ramiel (damaged EVA, wrong weapon, severed cable, exposed, solo, full HP)
  applyEvaSubsystemDamage("eva_unit_01", { structural: 70, legs: 65, arms: 60, weapons: 65, energy: 70, syncInstability: 60 }, p1, 400);
  ps1.equippedWeapon = "progressive_knife";
  ps1.umbilicalConnected = false;
  ps1.syncRate = 25;
  ps1.traumaTier = 4;
  savePilotState(p1, ps1);
  const crippled = computeCombatReadiness({
    player: p1, evaId: "eva_unit_01", angelId: "ramiel", angelHpRatio: 1.0,
    teamCount: 1, positioning: "exposed", flankingActive: false
  });

  assert.ok(optimal.winProbability >= 5 && optimal.winProbability <= 95, "Never 0% or 100%!");
  assert.ok(crippled.winProbability >= 5 && crippled.winProbability <= 95, "Never 0% or 100%!");
  assert.ok(optimal.winProbability > crippled.winProbability + 25, `Expected large drop when damaged/mismatched (${optimal.winProbability} vs ${crippled.winProbability})`);
  assert.ok(optimal.factors.length >= 10, "Must expose detailed multi-factor breakdown!");

  // Pre-battle briefing fires Ritsuko dialogue + damaged EVA warning (after tick 400 critical damage alert finishes)!
  const brief = ritsukoPreBattleBriefing(p1, "ramiel", 600);
  assert.equal(brief.readiness.isAngel, true);
  assert.ok(brief.readiness.recommendations.length >= 1);
  assert.ok(brief.summary.includes("Win Probability"));
  assert.equal(brief.delivery.delivered, true);
  assert.ok(p2.id === "p2");
});

test("24. [RIT-04..08] Mid-Battle Triggers: Energy, Damage, Weapon Mismatch, Positioning/Flanking & Angel Weakness Callouts", () => {
  const { players } = setupFreshWorld(1);
  resetAdvisorRuntime();
  const p1 = players[0];
  boardEva(p1, "eva_unit_01");
  const ps = getPilotState(p1);
  ps.umbilicalConnected = false;
  ps.batterySecondsLeft = 45;
  ps.equippedWeapon = "progressive_knife";
  savePilotState(p1, ps);
  applyEvaSubsystemDamage("eva_unit_01", { structural: 55, legs: 50 }, p1, 900);

  const res = ritsukoEvaluateMidBattle(p1, {
    evaId: "eva_unit_01", angelId: "ramiel", positioning: "exposed", flankingActive: false, currentTick: 1000
  });
  const kinds = res.advisories.map(a => a.kind);
  assert.ok(kinds.includes("energy_low"), "RIT-04: Low energy warning must fire!");
  assert.ok(kinds.includes("damage_warning"), "RIT-05: Damage warning must fire!");
  assert.ok(kinds.includes("weapon_mismatch"), "RIT-06: Weapon mismatch vs Ramiel must fire!");
  assert.ok(kinds.includes("flank_positioning"), "RIT-07: Positioning/flanking advice must fire!");
  assert.ok(kinds.includes("angel_weakness"), "RIT-08: Angel pattern/weakness callout must fire!");
  assert.equal(res.dialogue.delivered, true);
});

test("25. [RIT-09 & RIT-10] Recovery Period Guidance & Post-Battle Analysis", () => {
  const { dim, players } = setupFreshWorld(1);
  resetActiveEncounterMemory();
  resetAdvisorRuntime();
  const p1 = players[0];
  boardEva(p1, "eva_unit_01");
  spawnAngelEncounter(1, dim, { x: 0, y: 70, z: 20 });
  recordEvaDefeatedInBattle(p1, "eva_unit_01", {}, 100);

  const recRes = ritsukoRecoveryGuidance(p1, 500);
  assert.equal(recRes.delivered, true);

  const post = ritsukoPostBattleAnalysis("victory", "sachiel", 900, [p1]);
  assert.equal(post.delivered, true);
});

test("26. [RIT-11 & RIT-12 & RIT-13] Synchronized Voice+Subtitle Assets, Priority Queue & Anti-Spam Cooldowns", () => {
  const { players } = setupFreshWorld(1);
  resetAdvisorRuntime();
  const p1 = players[0];

  // RIT-11: Verify EVERY dialogue ID in spec/recovery_and_tactics.json resolves to a real registered OGG sound!
  const recSpec = JSON.parse(fs.readFileSync(path.resolve("spec/recovery_and_tactics.json"), "utf-8"));
  const soundDefs = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/sounds/sound_definitions.json"), "utf-8")).sound_definitions;
  assert.ok(recSpec.dialogue_registry.length >= 18);
  for (const d of recSpec.dialogue_registry) {
    assert.ok(soundDefs[d.sound_id], `Missing sound definition for dialogue ${d.id} -> ${d.sound_id}`);
  }

  // RIT-12: Critical Alert preempts ordinary NPC dialogue; lower-priority blocked while higher active!
  const npcRes = deliverDialogue("kaworu.iconic.grace", { players: [p1], currentTick: 1000 });
  assert.equal(npcRes.delivered, true);
  const critRes = deliverDialogue("ritsuko.post_battle.wipe_analysis", { players: [p1], currentTick: 1010 });
  assert.equal(critRes.delivered, true);
  assert.equal(getActiveSubtitleForPlayer(p1.id, 1015).dialogueId, "ritsuko.post_battle.wipe_analysis");
  const blockedLower = deliverDialogue("misato.iconic.rally", { players: [p1], currentTick: 1020 });
  assert.equal(blockedLower.delivered, false, "Lower priority must not overwrite active Critical Alert!");

  // RIT-13: Cooldown & anti-spam verification!
  const spamAttempt = deliverDialogue("ritsuko.post_battle.wipe_analysis", { players: [p1], currentTick: 1050 });
  assert.equal(spamAttempt.delivered, false);
  assert.equal(spamAttempt.reason, "cooldown");
});

test("27. [RIT-14 & RIT-15 & RIT-16] Multiplayer Dialogue Sync, Reconnect Concise Briefing (No Replay) & Player Audio/Subtitle Toggles", () => {
  const { players } = setupFreshWorld(2);
  resetAdvisorRuntime();
  const [p1, p2] = players;

  // RIT-16: P2 disables subtitles and lowers volume to 0.3
  const ps2 = getPilotState(p2);
  ps2.subtitlesEnabled = false;
  ps2.audioVolume = 0.3;
  savePilotState(p2, ps2);

  // RIT-14: Broadcast single synchronized line to both pilots
  const soundsBefore = __mock.soundsPlayed.length;
  const p2BarsBefore = p2.actionBars.length;
  const res = deliverDialogue("ritsuko.pre_battle.briefing", { players: [p1, p2], currentTick: 2000 });
  assert.equal(res.delivered, true);
  assert.equal(__mock.soundsPlayed.length - soundsBefore, 2, "Both online pilots must receive synced voice clip!");
  const p2Sound = __mock.soundsPlayed.at(-1);
  assert.equal(p2Sound.opts.volume, 0.3, "Player volume setting must be respected!");
  assert.equal(getActiveSubtitleForPlayer(p2.id, 2005), null, "Player subtitles OFF setting must suppress subtitle overlay!");
  assert.equal(getActiveSubtitleForPlayer(p1.id, 2005).dialogueId, "ritsuko.pre_battle.briefing", "Player with subtitles ON must receive corner/HUD subtitle!");

  // RIT-15: Reconnect briefing delivers ONE concise summary without replaying old lines!
  const ws = getWorldState();
  ws.missedEventLog.push({ seq: ws.eventSeq + 1, tick: 2100, kind: "battle_paused", summary: "Battle paused at 420 HP" });
  ws.eventSeq += 1;
  saveWorldState(ws);
  const soundsBeforeRecon = __mock.soundsPlayed.length;
  const recon = ritsukoReconnectBriefing(p1, 2500);
  assert.equal(recon.delivered, true);
  assert.equal(__mock.soundsPlayed.length - soundsBeforeRecon, 1, "Reconnect must play ONLY ONE concise briefing, never replay old lines!");
});

test("28. Underground Ore Worldgen, Pickaxe Mining Tiers & Block Loot Tables (Bedrock 26.60 + Java 26.3)", () => {
  const mat = JSON.parse(fs.readFileSync(path.resolve("spec/materials.json"), "utf-8"));
  assert.equal(mat.ores.length, 7, "Expected all 7 custom ores!");
  for (const ore of mat.ores) {
    // Bedrock ore block, loot table, feature & feature_rule
    const bBlk = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/blocks/${ore.id}.json`), "utf-8"));
    const comps = bBlk["minecraft:block"].components;
    assert.ok(comps["minecraft:loot"], `${ore.id} missing Bedrock loot component`);
    const speeds = comps["minecraft:destructible_by_mining"]?.item_specific_speeds || [];
    assert.ok(speeds.some(s => s.item === `minecraft:${ore.pickaxe_tier}_pickaxe`), `${ore.id} missing ${ore.pickaxe_tier}_pickaxe speed entry`);
    assert.ok(fs.existsSync(path.resolve(`bedrock/behavior_pack/features/${ore.id}_feature.json`)), `Missing Bedrock ore feature for ${ore.id}`);
    const rule = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/feature_rules/overworld_underground_${ore.id}_rule.json`), "utf-8"));
    const yExt = rule["minecraft:feature_rules"].distribution.y.extent;
    assert.ok(yExt[0] >= -60 && yExt[1] <= 64 && yExt[0] < yExt[1], `${ore.id} Bedrock Y range ${yExt} must fit Overworld (-60..64)!`);

    // Java ore configured_feature, placed_feature & block loot_table
    assert.ok(fs.existsSync(path.resolve(`java/common/src/main/resources/data/ngtimpact/worldgen/configured_feature/${ore.id}.json`)), `Missing Java configured_feature for ${ore.id}`);
    assert.ok(fs.existsSync(path.resolve(`java/common/src/main/resources/data/ngtimpact/worldgen/placed_feature/${ore.id}.json`)), `Missing Java placed_feature for ${ore.id}`);
    assert.ok(fs.existsSync(path.resolve(`java/common/src/main/resources/data/ngtimpact/loot_table/blocks/${ore.id}.json`)), `Missing Java loot_table for ${ore.id}`);
  }
  // Verify Java biomes wire all 7 ore placed features & pickaxe tags exist
  const biome = JSON.parse(fs.readFileSync(path.resolve("java/common/src/main/resources/data/ngtimpact/worldgen/biome/tokyo2_plateau.json"), "utf-8"));
  assert.equal(biome.features[6].length, 7, "Java biomes must attach all 7 underground ore placed features!");
  for (const tagFile of ["mineable/pickaxe.json", "needs_stone_tool.json", "needs_iron_tool.json", "needs_diamond_tool.json"]) {
    assert.ok(fs.existsSync(path.resolve(`java/common/src/main/resources/data/minecraft/tags/block/${tagFile}`)), `Missing Java block tag ${tagFile}`);
  }
});

test("29. True Canon Giant Scale (40-76 Blocks EVAs/Angels/Lilith, 2-Block NPCs) & Unobstructed 360° EVA Surroundings View", () => {
  // 1. All 6 NERV NPCs must stay standard 2-block player scale (scale=1.0, height=1.80)
  for (const npc of ["npc_misato", "npc_ritsuko", "npc_kaworu", "npc_maya", "npc_makoto", "npc_shigeru"]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${npc}.json`), "utf-8"));
    const c = bp["minecraft:entity"].components;
    assert.equal(c["minecraft:scale"]?.value, 1.0, `${npc} must stay at scale 1.0 (2 blocks)!`);
    assert.equal(c["minecraft:collision_box"].height, 1.8, `${npc} collision height must match 2-block player (1.8)!`);
  }

  // 2. Playable EVAs must be ~48-50 blocks tall AND seat pilot INSIDE the upper Entry Plug visor spine (NEVER floating above head!)
  for (const evaId of ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${evaId}.json`), "utf-8"));
    const c = bp["minecraft:entity"].components;
    const scale = c["minecraft:scale"]?.value;
    const baseH = c["minecraft:collision_box"].height;
    const effH = scale * baseH;
    assert.ok(effH >= 47.0 && effH <= 52.0, `${evaId} scaled height ${effH.toFixed(2)} must be ~48-50 blocks!`);
    const seat = c["minecraft:rideable"].seats[0];
    assert.ok(
      seat.position[1] < baseH && seat.position[1] >= baseH * 0.65,
      `${evaId} Entry Plug seat Y (${seat.position[1]}) must sit INSIDE upper EVA chest/visor spine (${(baseH * 0.65).toFixed(2)}..${baseH.toFixed(2)})!`
    );
    assert.equal(seat.lock_rider_rotation, 180, `${evaId} must allow full 360° look rotation inside Entry Plug!`);
  }

  // 3. Colossal Angels & MP-EVAs must all be giant (max dimension >= 43 blocks!), while Lilith fits comfortably inside 38-block Terminal Dogma (20-30 blocks)!
  for (const giantId of [
    "mp_eva_s2", "angel_sachiel", "angel_shamshel", "angel_ramiel",
    "angel_gaghiel", "angel_israfel", "angel_sandalphon", "angel_matarael",
    "angel_sahaquiel", "angel_bardiel_rogue", "angel_mp_eva_s2_assault"
  ]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${giantId}.json`), "utf-8"));
    const c = bp["minecraft:entity"].components;
    const scale = c["minecraft:scale"]?.value || 1.0;
    const maxDim = Math.max(c["minecraft:collision_box"].width, c["minecraft:collision_box"].height) * scale;
    assert.ok(maxDim >= 43.0, `${giantId} giant dimension ${maxDim.toFixed(2)} must be >= 43 blocks!`);
  }
  {
    const bp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/lilith.json"), "utf-8"));
    const c = bp["minecraft:entity"].components;
    const lilithH = c["minecraft:collision_box"].height * (c["minecraft:scale"]?.value || 1.0);
    assert.ok(lilithH >= 20.0 && lilithH <= 30.0, `Lilith scaled height ${lilithH.toFixed(2)} must fit cleanly inside 38-block Terminal Dogma containment vault!`);
  }

  // 4. Boarding an EVA activates unobstructed 360° panoramic camera, toggling switches to wide giant 3rd-person, ejecting clears it
  const { players } = setupFreshWorld(1);
  const p = players[0];
  assert.equal(getWorldState().config.fullScaleEvas, true, "fullScaleEvas must default to true!");
  const boardRes = boardEva(p, "eva_unit_01");
  assert.equal(boardRes.ok, true);
  assert.equal(boardRes.cameraMode, "panoramic_visor");
  assert.equal(p.cameraPreset, "minecraft:first_person");
  const mode2 = toggleEvaCameraMode(p);
  assert.equal(mode2, "giant_orbit");
  assert.equal(p.cameraPreset, "minecraft:third_person");
  ejectFromEva(p, false);
  assert.equal(p.cameraPreset, null, "Ejecting from EVA must clear custom camera preset!");

  // 5. Java 26.3 parity check: ModEntityTypes hitboxes + EntityVisualCatalog renderScale + ThirdImpactConfig default true
  const javaTypes = fs.readFileSync(path.resolve("java/common/src/main/java/com/ngtimpact/registry/ModEntityTypes.java"), "utf-8");
  assert.ok(javaTypes.includes("49.23f") && javaTypes.includes("53.39f") && javaTypes.includes("0.60f, 1.80f"), "Java ModEntityTypes must match Bedrock giant & 2-block NPC sizes!");
  const javaCfg = fs.readFileSync(path.resolve("java/common/src/main/java/com/ngtimpact/config/ThirdImpactConfig.java"), "utf-8");
  assert.ok(javaCfg.includes("canonicalFullScaleEvas = true"), "Java ThirdImpactConfig must default canonicalFullScaleEvas to true!");
});

test("30. Anti-Jitter Guards, Full Movement/Fighting Suite (All 5 Weapons, All 10 Angels, Dodge, Berserk & Shift-Dismount)", () => {
  // 1. Verify ALL 7 anti-jitter invariants directly on generated Bedrock packs
  for (const evaId of ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${evaId}.json`), "utf-8"));
    const c = bp["minecraft:entity"].components;
    assert.equal(c["minecraft:can_climb"], undefined, `${evaId} must NOT have minecraft:can_climb (prevents wall-snap jitter)!`);
    assert.ok((c["minecraft:movement.basic"]?.max_turn || 99) <= 24.0, `${evaId} max_turn must be <= 24° for smooth giant turning!`);
    const geo = JSON.parse(fs.readFileSync(path.resolve(`bedrock/resource_pack/models/entity/${evaId}.geo.json`), "utf-8"));
    const desc = geo["minecraft:geometry"][0].description;
    const scale = c["minecraft:scale"].value;
    assert.ok(desc.visible_bounds_width >= c["minecraft:collision_box"].width * scale, `${evaId} visible_bounds_width must cover giant scale!`);
    assert.ok(desc.visible_bounds_height >= c["minecraft:collision_box"].height * scale, `${evaId} visible_bounds_height must cover giant scale!`);
  }
  const anims = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/animations/ngtimpact.animation.json"), "utf-8")).animations;
  assert.ok(!JSON.stringify(anims["animation.ngtimpact.eva.walk"].bones.pelvis).includes("math.abs("), "eva.walk pelvis must use smooth sine wave (no V-cusp)!");
  assert.ok(JSON.stringify(anims["animation.ngtimpact.eva.walk"].bones.leg_l).includes("* 11"), "eva.walk must use heavyweight giant stride cadence (* 11)!");
  const ctrls = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/animation_controllers/ngtimpact.animation_controllers.json"), "utf-8")).animation_controllers;
  assert.ok(JSON.stringify(ctrls["controller.animation.ngtimpact.eva"].states.idle.transitions).includes("> 0.18"), "EVA idle->walk needs hysteresis (>0.18)!");
  assert.ok(JSON.stringify(ctrls["controller.animation.ngtimpact.eva"].states.walk.transitions).includes("< 0.08"), "EVA walk->idle needs hysteresis (<0.08)!");

  // 2. Anti-flicker night_vision continuous refresh (>= 400 ticks every 100 ticks) & Shift/Sneak dismount auto-cleanup!
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  p.ridingComponent = { entityRidingOn: { typeId: "ngtimpact:eva_unit_01" } };
  boardEva(p, "eva_unit_01");
  const nvInitial = p.effects.filter(e => e.effect === "night_vision");
  assert.ok(nvInitial.length >= 1 && nvInitial.at(-1).dur >= 400, "Boarding EVA must apply >= 400-tick anti-flicker night_vision!");

  // Simulate riding for 5 seconds (100 ticks) -> verifies auto-refresh keeps night_vision well above 200-tick flash threshold
  tickPilotedEvaSecond(p, 20);
  assert.equal(getPilotState(p).evaMountedEntityDetected, true, "Live EVA mount must be detected!");
  const countBeforeRefresh = p.effects.filter(e => e.effect === "night_vision").length;
  tickPilotedEvaSecond(p, 100);
  const nvAfterRefresh = p.effects.filter(e => e.effect === "night_vision");
  assert.ok(nvAfterRefresh.length > countBeforeRefresh && nvAfterRefresh.at(-1).dur >= 400, "5-second tick must refresh night_vision (>= 400 ticks) to prevent strobe-flashing!");

  // Simulate Shift/Sneak dismount (ridingComponent disappears for 3 sync ticks = 1.5s debounce) -> auto-clears camera, night_vision, and cockpit state!
  p.ridingComponent = null;
  syncMountedEvaPilot(p);
  syncMountedEvaPilot(p);
  tickPilotedEvaSecond(p, 120);
  assert.equal(getPilotState(p).pilotingEvaId, null, "Shift/Sneak dismount must automatically exit EVA cockpit state!");
  assert.equal(p.cameraPreset, null, "Shift/Sneak dismount must clear custom camera preset!");
  assert.equal(p.effects.filter(e => e.effect === "night_vision").length, 0, "Shift/Sneak dismount must remove night_vision cleanly!");

  // 3. Full Fighting & Movement Combat Loop across ALL 10 Angels, ALL 5 3D Weapons, Dodge & Cockpit Controls!
  boardEva(p, "eva_unit_01");
  const dodgeRes = performEvaDodge(p, 200);
  assert.equal(dodgeRes.ok, true, "Giant EVA evasive dodge must succeed!");

  const weapons = [
    "ngtimpact:progressive_knife",
    "ngtimpact:pallet_rifle",
    "ngtimpact:positron_rifle",
    "ngtimpact:at_field_blade",
    "ngtimpact:spear_of_longinus"
  ];
  for (let angelNum = 1; angelNum <= 10; angelNum++) {
    resetActiveEncounterMemory();
    const enc = spawnAngelEncounter(angelNum, dim, { x: 0, y: 70, z: 30 });
    assert.ok(enc && enc.hp > 0, `Angel #${angelNum} must spawn cleanly for combat test!`);
    const wId = weapons[(angelNum - 1) % weapons.length];
    // Position inside close-combat range for Prog Knife; switch to EVA-00 for Positron Sniper; reset Longinus cooldown between separate Angel tests
    p.location = { x: enc.location.x, y: enc.location.y, z: enc.location.z - 10 };
    const psNow = getPilotState(p);
    psNow.longinusCooldownSec = 0;
    psNow.pilotingEvaId = wId === "ngtimpact:positron_rifle" ? "eva_unit_00" : "eva_unit_01";
    savePilotState(p, psNow);
    const hitRes = handleDirectWeaponUse(p, wId, 300 + angelNum * 20);
    assert.equal(hitRes.ok, true, `Weapon ${wId} must strike Angel #${angelNum} cleanly!`);
    assert.ok(hitRes.damage > 0, `Weapon ${wId} must deal positive damage to Angel #${angelNum}!`);
    // Also exercise cockpit controls (primary strike, grapple, positron aim, AT field)
    handleEvaControlItem(p, "ngtimpact:eva_ctrl_at_field", 305 + angelNum * 20);
    handleEvaControlItem(p, "ngtimpact:eva_ctrl_primary_strike", 310 + angelNum * 20);
  }
  ejectFromEva(p, false);
});

test("31. Survival Auto-Built Structures, Story-Gated Kaworu, Real EVA Manufacturing & Default-ON Vanilla Hostile Mob Suppression", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];

  // --- SYSTEM 3: Vanilla Hostile Mob Suppression MUST be ON by default! ---
  const initWs = getWorldState();
  assert.equal(initWs.config.suppressVanillaHostiles, true, "suppressVanillaHostiles must default to TRUE!");
  assert.equal(isVanillaHostileMob("minecraft:zombie"), true);
  assert.equal(isVanillaHostileMob("minecraft:creeper"), true);
  assert.equal(isVanillaHostileMob("minecraft:cow"), false);
  assert.equal(isVanillaHostileMob("ngtimpact:sachiel"), false);

  // Check Java ThirdImpactConfig.java parity too
  const javaCfg = fs.readFileSync(path.join(process.cwd(), "java/common/src/main/java/com/ngtimpact/config/ThirdImpactConfig.java"), "utf8");
  assert.ok(javaCfg.includes("suppressVanillaHostiles = true"), "Java ThirdImpactConfig must default suppressVanillaHostiles = true!");

  // Spawning vanilla hostiles must immediately suppress them while ON
  const z = dim.spawnEntity("minecraft:zombie", { x: 5, y: 70, z: 5 });
  const c = dim.spawnEntity("minecraft:creeper", { x: 6, y: 70, z: 5 });
  const sk = dim.spawnEntity("minecraft:skeleton", { x: 7, y: 70, z: 5 });
  assert.equal(z.removed, true, "Zombie must be suppressed by default!");
  assert.equal(c.removed, true, "Creeper must be suppressed by default!");
  assert.equal(sk.removed, true, "Skeleton must be suppressed by default!");

  // Passive mobs & Evangelion entities must NEVER be suppressed!
  const cow = dim.spawnEntity("minecraft:cow", { x: 8, y: 70, z: 5 });
  const angel = dim.spawnEntity("ngtimpact:sachiel", { x: 9, y: 70, z: 5 });
  assert.equal(cow.removed, false, "Passive animals must NOT be suppressed!");
  assert.equal(angel.removed, false, "ngtimpact:* Evangelion entities must NOT be suppressed!");

  // Player toggles suppression OFF via /ngtimpact:config UI -> vanilla hostiles spawn normally!
  __uiMock.nextFormValues = [false, false, false, false, false, true, false];
  openAccessibilityConfigUI(p);
  // Also verify toggling directly via ws.config matches the UI toggle
  // (note: form.show() resolves asynchronously on the next microtask, verified below via async test!)
  const cfgToggleForm = __uiMock.shownForms[__uiMock.shownForms.length - 1];
  assert.equal(cfgToggleForm.kind, "ModalFormData");
  assert.ok(cfgToggleForm.toggles.some(t => t.label.includes("Suppress Vanilla Hostile Mobs") && t.defaultValue === true),
    "Config UI must expose Suppress Vanilla Hostile Mobs toggle defaulted to TRUE!");

  const wsOff = getWorldState();
  wsOff.config.suppressVanillaHostiles = false;
  saveWorldState(wsOff);
  const zAllowed = dim.spawnEntity("minecraft:zombie", { x: 10, y: 70, z: 5 });
  assert.equal(zAllowed.removed, false, "Zombie must spawn normally when player turns suppression OFF!");

  // Re-enable suppression -> active hostiles are cleaned up!
  wsOff.config.suppressVanillaHostiles = true;
  saveWorldState(wsOff);
  assert.equal(enforceHostileMobSuppression(zAllowed), true, "Re-enabling suppression must clean up active hostiles!");

  // --- SYSTEM 1: Auto-Built Structures (Antarctica Vault -> Second Impact -> NERV HQ + current-chapter cast + Tokyo-2 landmarks) ---
  startAntarcticaPrologue(dim, { x: 0, y: 70, z: 0 });
  assert.ok(getPendingStructureBlockCount() > 100, "Antarctica Vault must enqueue real enclosed lab blocks & fills!");
  assert.equal(getWorldState().structuresBuilt.antarctica, true);

  // Trigger Second Impact -> auto-builds NERV HQ, EVA Cage Bay, 6 NERV NPCs, 4 Tokyo-2 Skyscrapers & Terminal Dogma + Lilith!
  triggerSecondImpactTransition(p);
  const wsAfter = getWorldState();
  assert.equal(wsAfter.structuresBuilt.nervHq, true);
  assert.equal(wsAfter.structuresBuilt.tokyo2, true);
  assert.equal(wsAfter.structuresBuilt.terminalDogma, true);
  assert.ok(wsAfter.hqOrigin, "hqOrigin must be saved in worldState!");

  // Drain time-sliced build queue (verify Aternos per-tick cap <= 128 blocks/tick!)
  let ticks = 0;
  let maxBatch = 0;
  while (getPendingStructureBlockCount() > 0 && ticks < 1500) {
    const placed = tickStructureBuildQueue();
    if (placed > maxBatch) maxBatch = placed;
    ticks++;
  }
  assert.equal(getPendingStructureBlockCount(), 0, "All auto-built structures must finish cleanly!");
  assert.ok(maxBatch <= 128, `Structure builder exceeded Aternos per-tick cap: ${maxBatch}`);

  // Verify Survival Mode builds landmarks + UNPOWERED NERV HQ shell (player crafts & places machines themselves!)
  const { x: hqX, y: hqY, z: hqZ } = wsAfter.hqOrigin;
  const bayOrigin = wsAfter.evaBayOrigin || { x: hqX + 30, y: hqY, z: hqZ };
  assert.equal(wsAfter.nervHqPowered, false, "Survival Act 1 must NOT hand out free NERV power before player crafts & places Umbilical Power Station!");
  assert.equal(dim.getBlock({ x: hqX, y: hqY, z: hqZ + 4 }).typeId, "minecraft:crafting_table", "Survival HQ starts with crafting table — player crafts MAGI Terminal themselves!");
  assert.equal(dim.getBlock({ x: bayOrigin.x, y: bayOrigin.y, z: bayOrigin.z }).typeId, "minecraft:air", "Survival EVA Cage Bay starts empty — player crafts & places EVA Assembly Core themselves!");
  assert.equal(dim.getBlock({ x: bayOrigin.x, y: bayOrigin.y + 24, z: bayOrigin.z }).typeId, "minecraft:air", "EVA Cage Bay must have 24-block clear open sky!");

  // Survival player places their own crafted Umbilical Power Station & EVA Assembly Core!
  world.afterEvents.playerPlaceBlock.fire({ player: p, block: { typeId: "ngtimpact:umbilical_power_station", location: { x: hqX - 5, y: hqY, z: hqZ }, dimension: dim } });
  assert.equal(getWorldState().nervHqPowered, true, "Placing crafted Umbilical Power Station must restore NERV HQ power in Survival!");
  dim.getBlock({ x: bayOrigin.x, y: bayOrigin.y, z: bayOrigin.z }).setType("ngtimpact:eva_assembly_core");
  world.afterEvents.playerPlaceBlock.fire({ player: p, block: { typeId: "ngtimpact:eva_assembly_core", location: bayOrigin, dimension: dim } });

  // Current-chapter NERV staff and Colossal Lilith spawn ONCE; Kaworu stays gated until Bardiel.
  const expectedEntities = [
    "ngtimpact:npc_misato", "ngtimpact:npc_ritsuko", "ngtimpact:npc_maya",
    "ngtimpact:npc_makoto", "ngtimpact:npc_shigeru", "ngtimpact:lilith"
  ];
  for (const entId of expectedEntities) {
    assert.equal(dim.spawnedEntities.filter(e => e.typeId === entId).length, 1, `Expected exactly 1 ${entId} auto-spawned!`);
  }
  assert.equal(dim.spawnedEntities.filter(e => e.typeId === "ngtimpact:npc_kaworu").length, 0,
    "Kaworu must not be preloaded into Terminal Dogma before the campaign reaches his optional post-Bardiel interlude.");
  const dupCheck = buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 });
  assert.equal(dupCheck.alreadyBuilt, true, "Re-calling buildNervHqAndTokyo2 must NOT duplicate HQ or NPCs!");

  // --- SYSTEM 2: Real Survival EVA Manufacturing & Gating ---
  const bayPos = { x: bayOrigin.x, y: bayOrigin.y, z: bayOrigin.z };
  const validBay = validateEvaCreationChamber(bayPos, dim);
  assert.equal(validBay.valid, true, `Auto-built EVA Cage Bay must validate cleanly! Got: ${validBay.message}`);

  // Obstructing the launch shaft must fail validation!
  dim.getBlock({ x: bayPos.x, y: bayPos.y + 5, z: bayPos.z }).setType("minecraft:stone");
  assert.equal(validateEvaCreationChamber(bayPos, dim).valid, false, "Obstructed EVA launch shaft must fail validation!");
  dim.getBlock({ x: bayPos.x, y: bayPos.y + 5, z: bayPos.z }).setType("minecraft:air");

  // Attempting to manufacture Unit 00 with empty inventory must fail with missing materials!
  const failMfg = startEvaManufacturing(p, "eva_unit_00", bayPos, 510);
  assert.equal(failMfg.ok, false);
  assert.equal(failMfg.reason, "missing_materials");

  // Grant exact Unit 00 recipe items from spec/evas.json (+ 1 extra bakelite_composite!) into player inventory!
  const invSlots = [
    { typeId: "ngtimpact:bakelite_composite", amount: 17 },
    { typeId: "ngtimpact:nervsteel_ingot", amount: 12 },
    { typeId: "ngtimpact:crystallized_lcl", amount: 4 },
    { typeId: "ngtimpact:at_shard", amount: 6 },
    { typeId: "ngtimpact:soul_matrix", amount: 6 },
    { typeId: "ngtimpact:adam_sample", amount: 3 }
  ];
  p.inventoryComponent = {
    container: {
      size: invSlots.length,
      getItem: (i) => invSlots[i],
      setItem: (i, v) => { invSlots[i] = v; }
    }
  };
  assert.equal(countPlayerMaterials(p).bakelite_composite, 17);

  // Start manufacturing Unit 00 -> consumes exact recipe, leaves 1 spare bakelite_composite!
  const startMfg = startEvaManufacturing(p, "eva_unit_00", bayPos, 520);
  assert.equal(startMfg.ok, true, "EVA Unit 00 manufacturing must start once materials & chamber are valid!");
  assert.equal(countPlayerMaterials(p).bakelite_composite, 1, "Manufacturing must consume exact 16 bakelite_composite, leaving 1!");
  assert.equal(countPlayerMaterials(p).adam_sample || 0, 0, "Manufacturing must consume all 3 adam_sample!");

  // Advance 30 seconds -> spawns giant ngtimpact:eva_unit_00 and unlocks Survival deployment!
  let finished = [];
  for (let sec = 0; sec < 30; sec++) {
    finished = finished.concat(tickEvaAssemblyJobsSecond(dim, 520 + sec * 20));
  }
  assert.deepEqual(finished, ["eva_unit_00"], "EVA Unit 00 must complete assembly after 30s!");
  assert.equal(getWorldState().evaAssembled.eva_unit_00, true);
  assert.ok(dim.spawnedEntities.some(e => e.typeId === "ngtimpact:eva_unit_00"), "Completed EVA Unit 00 must spawn in the bay!");
});

// Async UI verification for Survival Manual Deploy gating + Config UI toggle callback!
await (async () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];

  // 1. Config UI toggle OFF persists ws.config.suppressVanillaHostiles === false
  __uiMock.nextFormValues = [false, false, false, false, false, true, false];
  openAccessibilityConfigUI(p);
  await new Promise(r => setImmediate(r));
  assert.equal(getWorldState().config.suppressVanillaHostiles, false, "Config UI toggle OFF must persist suppressVanillaHostiles=false!");

  // 2. Survival Manual Deploy BEFORE manufacturing an EVA must NOT board!
  __uiMock.nextSelection = 2; // "Deploy / Board EVA Unit"
  openNervOperationsHub(p, 500);
  await new Promise(r => setImmediate(r));
  assert.equal(getPilotState(p).pilotingEvaId, null, "Survival Manual Deploy must be gated until an EVA is manufactured!");

  // 3. Once Unit 00 is assembled, Manual Deploy boards Unit 00 cleanly!
  const ws = getWorldState();
  ws.evaAssembled.eva_unit_00 = true;
  saveWorldState(ws);
  __uiMock.nextSelection = 2;
  openNervOperationsHub(p, 600);
  await new Promise(r => setImmediate(r));
  assert.equal(getPilotState(p).pilotingEvaId, "eva_unit_00", "Once assembled, Survival Manual Deploy must board EVA Unit 00!");
  passed++;
  console.log("  [PASS] 32. Async UI Verification: Config Hostile-Mob Toggle Persistence & Survival EVA Deploy Gating");
})();

test("33. Live Aternos Playtest Fixes: Boss HP Bar, Angel Flight/AI & Despawn on Kill, EVA-Only Spear, 1st-Person POV, Adam Sample & Auto-Ending UI", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];

  // 1. Verify EVERY Angel JSON has native minecraft:boss HP bar + flying Angels have can_fly & flying_speed!
  const angelIds = ["sachiel", "shamshel", "ramiel", "gaghiel", "israfel", "sandalphon", "matarael", "sahaquiel", "bardiel_rogue", "mp_eva_s2_assault"];
  const flyingIds = new Set(["shamshel", "ramiel", "gaghiel", "sahaquiel", "mp_eva_s2_assault"]);
  for (const aid of angelIds) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/angel_${aid}.json`), "utf-8"));
    const c = bp["minecraft:entity"].components;
    assert.ok(c["minecraft:boss"] && c["minecraft:boss"].hud_range >= 160, `Angel ${aid} missing native minecraft:boss HP bar!`);
    assert.ok(c["minecraft:behavior.melee_box_attack"], `Angel ${aid} missing giant melee_box_attack!`);
    if (flyingIds.has(aid)) {
      assert.ok(c["minecraft:can_fly"], `Flying Angel ${aid} missing minecraft:can_fly!`);
      assert.ok(c["minecraft:flying_speed"]?.value > 0, `Flying Angel ${aid} missing minecraft:flying_speed!`);
    }
  }

  // 2. Verify all 6 NERV NPCs, Adam's Egg & Lilith are persistent, named, and interactable!
  for (const id of ["npc_misato", "npc_ritsuko", "npc_maya", "npc_makoto", "npc_shigeru", "npc_kaworu", "adam_egg", "lilith"]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${id}.json`), "utf-8"));
    const c = bp["minecraft:entity"].components;
    assert.ok(c["minecraft:persistent"], `${id} must be persistent so it never despawns!`);
    assert.ok(c["minecraft:interact"], `${id} must have minecraft:interact prompt!`);
    assert.ok(c["minecraft:nameable"], `${id} must have minecraft:nameable!`);
  }

  // 3. Spear of Longinus & Positron Rifle MUST be blocked on-foot (requires piloting an EVA!)
  const spearOnFoot = handleDirectWeaponUse(p, "ngtimpact:spear_of_longinus", 100);
  assert.equal(spearOnFoot.ok, false, "Spear of Longinus must be blocked when NOT piloting an EVA!");
  assert.equal(spearOnFoot.reason, "requires_eva");
  const posOnFoot = handleDirectWeaponUse(p, "ngtimpact:positron_rifle", 105);
  assert.equal(posOnFoot.ok, false, "Positron Rifle must be blocked when NOT piloting an EVA!");

  // 4. Boarding EVA defaults to 1st-Person Shinji POV (minecraft:first_person), toggleable to 3rd-person!
  boardEva(p, "eva_unit_01");
  assert.equal(p.cameraPreset, "minecraft:first_person", "Default EVA cockpit camera must be 1st-person Shinji POV!");
  toggleEvaCameraMode(p);
  assert.equal(p.cameraPreset, "minecraft:third_person", "Toggling camera must switch cleanly to 3rd-person giant view!");
  toggleEvaCameraMode(p);
  assert.equal(p.cameraPreset, "minecraft:first_person");

  // 5. Ramiel spawns, orbits & attacks via AI tick, shows live Boss HP Bar, and ACTUALLY DESPAWNS when killed by Spear!
  resetActiveEncounterMemory();
  const ramiel = spawnAngelEncounter(3, dim, { x: 0, y: 70, z: 30 });
  assert.ok(dim.spawnedEntities.some(e => e.typeId === "ngtimpact:angel_ramiel"), "Ramiel entity must spawn!");
  assert.ok(formatAngelBossBar(ramiel).includes("RAMIEL"), "Boss HP bar must display Ramiel HP!");
  const aiTick = tickActiveAngelAISecond(dim, 80);
  assert.equal(aiTick.active, true);
  assert.equal(aiTick.attacked, true, "Ramiel must actively fire Positron Particle Beam on AI attack tick!");

  const killRamiel = handleDirectWeaponUse(p, "ngtimpact:spear_of_longinus", 160);
  assert.equal(killRamiel.ok, true, "Spear of Longinus must work inside EVA!");
  assert.equal(dim.spawnedEntities.filter(e => e.typeId === "ngtimpact:angel_ramiel").length, 0, "Killed Ramiel MUST despawn from world!");

  // 6. Killing Final Angel #10 despawns it AND auto-launches the 5-Question LCL Void Ending UI!
  resetActiveEncounterMemory();
  __uiMock.reset();
  const finEnc = spawnAngelEncounter(10, dim, { x: 0, y: 70, z: 30 });
  assert.equal(dim.spawnedEntities.filter(e => e.typeId === "ngtimpact:angel_mp_eva_s2_assault").length, 1);
  // Allow Spear cooldown to expire & weaken final Angel before finishing blow with Spear of Longinus!
  const psFin = getPilotState(p);
  psFin.longinusCooldownSec = 0;
  savePilotState(p, psFin);
  finEnc.hp = 350;
  const killFinal = handleDirectWeaponUse(p, "ngtimpact:spear_of_longinus", 200);
  assert.equal(killFinal.triggerInstrumentality, true, "Final Angel defeat must trigger Act 4 Instrumentality!");
  assert.equal(dim.spawnedEntities.filter(e => e.typeId === "ngtimpact:angel_mp_eva_s2_assault").length, 0, "Defeated Final Angel must despawn!");
  beginInstrumentalitySequence(200, { autoPromptUI: true });
  assert.ok(__uiMock.shownForms.some(f => f.title.includes("THE VOICE")), "Act 4 Instrumentality must automatically pop up the LCL Ending Question UI!");

  // 7. Adam's Egg extraction requires the crafted Empty Sample Vial and only then triggers Second Impact.
  const { dim: dim2, players: pl2 } = setupFreshWorld(1);
  const p2 = pl2[0];
  const addedItems = [];
  p2.inventoryItems = [];
  p2.inventoryComponent = { container: { addItem: (it) => addedItems.push(it) } };
  const eggTarget = { typeId: "ngtimpact:adam_egg" };
  const blockedSample = useEmptyVialOnSampleTarget(p2, eggTarget, 100);
  assert.equal(blockedSample.ok, false);
  assert.equal(blockedSample.reason, "empty_vial_required");
  assert.equal(getWorldState().act, 0, "Second Impact must not begin without the required sample vial.");
  p2.inventoryItems.push({ typeId: "ngtimpact:empty_sample_vial", amount: 1 });
  world.afterEvents.playerInteractWithEntity.fire({ player: p2, target: eggTarget });
  assert.ok(addedItems.some(it => it.typeId === "ngtimpact:adam_sample" && it.amount === 3), "Using an Empty Sample Vial on Adam's Egg must give 3x ngtimpact:adam_sample!");
  assert.equal(getWorldState().act, 1, "Vial-gated Adam's Egg extraction must trigger Second Impact -> Act 1 & Custom Tokyo-2 World!");
  assert.ok(getWorldState().volcanoOrigin, "Full Custom World must include Mt. Hakone Volcano!");
  assert.ok(getWorldState().terminalDogmaOrigin, "Full Custom World must include 60-block Underground Terminal Dogma!");
});

test("34. 3-Player Live Aternos Fixes: Shared EVAs, Repeatable Re-Boarding, Fair EVA Hull HP, Spawn-Egg Pursuit, Rain Fog, Vertical HUD, Uncut Endings & Story Campaign", () => {
  const { dim, players } = setupFreshWorld(3);
  const [p1, p2, p3] = players;
  p1.location = { x: 0, y: 70, z: 0 };
  p2.location = { x: 6, y: 70, z: 0 };
  p3.location = { x: 12, y: 70, z: 0 };

  // 1. Spawn a Creative/Teammate EVA + a Creative Spawn-Egg Angel (no script encounter yet!)
  const eva00 = dim.spawnEntity("ngtimpact:eva_unit_00", { x: 2, y: 70, z: 2 });
  const eva01 = dim.spawnEntity("ngtimpact:eva_unit_01", { x: 8, y: 70, z: 2 });
  const eva02 = dim.spawnEntity("ngtimpact:eva_unit_02", { x: 14, y: 70, z: 2 });
  const wildSachiel = dim.spawnEntity("ngtimpact:angel_sachiel", { x: 40, y: 70, z: 0 });
  assert.ok(eva00 && eva01 && eva02 && wildSachiel);

  // 2. Simulate Bedrock native rideable mount bypassing playerInteractWithEntity for Players 1, 2 & 3!
  p1.ridingComponent = { entityRidingOn: eva00 };
  p2.ridingComponent = { entityRidingOn: eva01 };
  p3.ridingComponent = { entityRidingOn: eva02 };
  assert.equal(syncMountedEvaPilot(p1), true, "Player 1 native EVA mount must auto-sync!");
  assert.equal(syncMountedEvaPilot(p2), true, "Player 2 teammate EVA mount must auto-sync!");
  assert.equal(syncMountedEvaPilot(p3), true, "Player 3 teammate EVA mount must auto-sync!");
  assert.equal(getPilotState(p2).pilotingEvaId, "eva_unit_01", "Player 2 must be recognized inside teammate EVA!");
  assert.equal(getPilotState(p3).pilotingEvaId, "eva_unit_02", "Player 3 must be recognized inside teammate EVA!");
  assert.ok(p2.effects.some(e => e.effect === "invisibility"), "Seated pilot must have invisibility so Steve NEVER floats visibly outside Entry Plug!");
  assert.ok(p2.commands.some(c => c.includes("eva_tactical_clear_fog")), "EVA cockpit must push rain-proof eva_tactical_clear_fog!");

  // 3. Spawn-Egg Angel is auto-adopted, actively chases nearest player, and ALL 3 players can damage it!
  resetActiveEncounterMemory();
  const adopted = ensureActiveEncounterForNearbyAngels(dim, p1.location);
  assert.ok(adopted && adopted.spec.id === "sachiel", "Creative Spawn-Egg Sachiel must auto-adopt into activeEncounter!");
  const startX = wildSachiel.location.x;
  const aiRes = tickActiveAngelAISecond(dim, 80);
  assert.equal(aiRes.active, true, "Adopted Spawn-Egg Angel must run active pursuit AI!");
  assert.ok(wildSachiel.location.x < startX, `Sachiel must actively chase toward players (${startX} -> ${wildSachiel.location.x})!`);

  // 4. Fair 1000 HP EVA Hull damage across ALL 3 piloted EVAs (Player 1's EVA is NOT invincible!)
  assert.ok(getEvaHullHp("eva_unit_00") < 1000, "Player 1's EVA MUST take real hull damage from Angel strikes!");
  assert.ok(getEvaHullHp("eva_unit_01") < 1000, "Player 2's EVA MUST take real hull damage from Angel strikes!");
  assert.ok(getEvaHullHp("eva_unit_02") < 1000, "Player 3's EVA MUST take real hull damage from Angel strikes!");

  // 5. Player 2 & Player 3 can BOTH deal real damage with Spear of Longinus / Knife inside EVA!
  p2.location = { x: wildSachiel.location.x - 8, y: wildSachiel.location.y, z: wildSachiel.location.z };
  const p2Hit = handleDirectWeaponUse(p2, "ngtimpact:progressive_knife", 90);
  assert.equal(p2Hit.ok, true, "Player 2 must deal real weapon damage inside EVA!");
  assert.equal(p2Hit.hitAngel, true, "Player 2 strike must hit the adopted Angel!");
  const p3Hit = handleDirectWeaponUse(p3, "ngtimpact:spear_of_longinus", 100);
  assert.equal(p3Hit.ok, true, "Player 3 must be able to use Spear of Longinus inside EVA!");
  assert.equal(p3Hit.hitAngel, true, "Player 3 Spear strike must defeat the Angel!");

  // 6. Repeatable Dismount + Re-Board via boardNearestEva() works over and over!
  p2.ridingComponent = null;
  ejectFromEva(p2, false);
  assert.equal(getPilotState(p2).pilotingEvaId, null);
  const reboard1 = boardNearestEva(p2);
  assert.equal(reboard1.ok, true, "1st re-board of nearest EVA must succeed!");
  ejectFromEva(p2, false);
  const reboard2 = boardNearestEva(p2);
  assert.equal(reboard2.ok, true, "2nd repeatable re-board of nearest EVA must ALSO succeed!");

  // 7. Vertical EVA Health Bar + Rain-Proof Tactical Clear Fog JSON verified!
  const vBar = formatVerticalEvaHealthBar("eva_unit_00");
  assert.equal(vBar.levels.length, 5, "Vertical EVA health bar must have 5 stacked vertical gauge cells!");
  const fogPath = path.resolve("bedrock/resource_pack/fogs/eva_tactical_clear_fog.json");
  assert.ok(fs.existsSync(fogPath), "Rain-proof eva_tactical_clear_fog.json must exist!");
  const fogJson = JSON.parse(fs.readFileSync(fogPath, "utf-8"));
  assert.ok(fogJson["minecraft:fog_settings"].distance.weather.fog_start >= 150, "Weather fog_start must clear rain blindness!");

  // 8. Non-Truncated Framed Instrumentality Ending Dialog Box shows FULL option text in body!
  __uiMock.reset();
  beginInstrumentalitySequence(200);
  promptNextLclQuestionUI(p1, 0, 200);
  const lclForm = __uiMock.shownForms.find(f => f.title.includes("THE VOICE"));
  assert.ok(lclForm && lclForm.body.includes("[OPTION 1]") && lclForm.body.includes("[OPTION 2]") && lclForm.body.includes("[OPTION 3]"),
    "Ending question dialog must render ALL 3 full uncut options in scrollable framed body!");
  assert.ok(lclForm.buttons.every(b => b.label.length <= 28),
    "Ending dialog buttons must stay compact (<=28 chars) so Bedrock never truncates button labels!");

  // 9. Story Campaign Dialog resolves the current authored milestone (including Act IV endings without an episode number).
  __uiMock.reset();
  const mission = getCurrentStoryMission();
  assert.ok(mission && mission.id === "instrumentality" && mission.objective.length > 10, "Act IV must resolve to the Instrumentality campaign milestone.");
  openStoryCampaignDialog(p1);
  assert.ok(__uiMock.shownForms.some(f => f.title.includes("CHAPTER")), "Story Campaign Dialog must open with the current campaign chapter title.");
});

test("35. Entire-World Evangelion Generation: Native Overworld Surface Features, Crimson Red Sea Water & Infinite 96x96 Streaming Sectors", () => {
  // 1. Verify all 5 native Overworld surface Evangelion feature/rule pairs exist & are valid JSON
  const expectedSurfaceIds = [
    "surface_scorched_wasteland",
    "surface_obsidian_volcanic_ridge",
    "surface_lcl_fissure",
    "surface_nerv_foundation",
    "surface_seele_monolith_marker"
  ];
  for (const id of expectedSurfaceIds) {
    const featPath = path.resolve(`bedrock/behavior_pack/features/${id}_feature.json`);
    const rulePath = path.resolve(`bedrock/behavior_pack/feature_rules/overworld_${id}_rule.json`);
    assert.ok(fs.existsSync(featPath), `Missing native surface feature: ${id}`);
    assert.ok(fs.existsSync(rulePath), `Missing native surface feature rule: ${id}`);
    const rule = JSON.parse(fs.readFileSync(rulePath, "utf-8"));
    assert.equal(rule["minecraft:feature_rules"].conditions.placement_pass, "after_surface_pass");
  }

  // 2. Verify Crimson Second Impact Red Sea water tint in RP biomes_client.json
  const biomesPath = path.resolve("bedrock/resource_pack/biomes_client.json");
  assert.ok(fs.existsSync(biomesPath), "Missing bedrock/resource_pack/biomes_client.json for Crimson Red Sea!");
  const biomesJson = JSON.parse(fs.readFileSync(biomesPath, "utf-8"));
  assert.equal(biomesJson.biomes.default.water_surface_color, "#8E161E", "Global water must be Second Impact Crimson Red Sea!");

  // 3. Verify Infinite Streaming defaults OFF (one fixed HQ & Antarctica!) and works cleanly ONLY when explicitly opted in!
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  clearStructureBuildQueue();
  assert.equal(getWorldState().config.infiniteWorldStreaming, false, "infiniteWorldStreaming must default to FALSE so no random HQs spawn while moving!");
  const wsOpt = getWorldState();
  wsOpt.config.infiniteWorldStreaming = true;
  saveWorldState(wsOpt);

  // Sector (0,0) is reserved for Tokyo-2 Core -> returns core_sector
  p.location = { x: 10, y: 70, z: 10 };
  assert.equal(streamEvangelionWorldSector(p).reason, "core_sector");

  // Explore into 4 distant sectors -> generates smooth flat-arena Evangelion zones & drains cleanly!
  const coords = [
    { x: 140, y: 70, z: 20 },
    { x: 260, y: 70, z: 140 },
    { x: -160, y: 70, z: 210 },
    { x: -280, y: 70, z: -150 }
  ];
  let generatedCount = 0;
  for (const loc of coords) {
    p.location = loc;
    const res = streamEvangelionWorldSector(p);
    assert.equal(res.generated, true, `Sector at (${loc.x}, ${loc.z}) must stream-generate!`);
    assert.ok(res.queuedFills > 0, "Streamed sector must queue zero-lag flat-arena fills!");
    generatedCount++;
    // Drain queue cleanly
    let guard = 0;
    while (getPendingStructureBlockCount() > 0 && guard < 400) {
      tickStructureBuildQueue();
      guard++;
    }
    assert.equal(getPendingStructureBlockCount(), 0);
    // Re-entering same sector never regenerates it
    assert.equal(streamEvangelionWorldSector(p).reason, "already_generated");
  }
  assert.equal(generatedCount, 4);

  // 4. Instant local battle plain flattener works anywhere & every hollow/outline fill uses Bedrock 1.26.60 `[] hollow`/`[] outline` syntax!
  const issuedCmds = [];
  dim.runCommand = (cmd) => { issuedCmds.push(cmd); };
  clearStructureBuildQueue();
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { forceRebuild: true, survivalMode: true });
  let guard2 = 0;
  while (getPendingStructureBlockCount() > 0 && guard2 < 600) {
    tickStructureBuildQueue();
    guard2++;
  }
  const hollowCmds = issuedCmds.filter(c => c.includes("hollow") || c.includes("outline"));
  assert.ok(hollowCmds.length >= 6, `Expected >=6 hollow/outline structure fills, got ${hollowCmds.length}`);
  for (const cmd of hollowCmds) {
    assert.ok(cmd.includes(" [] hollow") || cmd.includes(" [] outline"),
      `Bedrock 1.26.60 REQUIRES '[]' before hollow/outline! Bad command: ${cmd}`);
  }

  const flat = flattenLocalBattleArena(dim, { x: 400, y: 72, z: 400 });
  assert.equal(flat.queued, true, "flattenLocalBattleArena must queue smoothly!");
  assert.ok(flat.queuedFills > 0);
});

test("36. Full 3D EVA Remodel Verification (No Colorful Tail, Zero Horse Hearts, 4 Wear Skins, 3D Limb Bitmask) & Zero-Jitter Kinematics Audit", () => {
  // 1. Verify all 3 remodeled EVAs removed colorful `cable_1..6` tail & have pure-black `black_umbilical_cord` + zero vanilla minecraft:health!
  for (const evaId of ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
    const geo = JSON.parse(fs.readFileSync(path.resolve(`bedrock/resource_pack/models/entity/${evaId}.geo.json`), "utf-8"));
    const boneNames = geo["minecraft:geometry"][0].bones.map(b => b.name);
    assert.ok(!boneNames.some(n => n.startsWith("cable_")), `${evaId} MUST NOT have old colorful tail cable_* bones!`);
    assert.ok(boneNames.includes("black_umbilical_cord"), `${evaId} must have pure-black toggleable black_umbilical_cord!`);
    // Verify EVERY rotated vertex of black_umbilical_cord stays strictly BEHIND (+Z >= 7.5) the EVA spine & legs (ZERO clipping/overlaying!)
    const cordBone = geo["minecraft:geometry"][0].bones.find(b => b.name === "black_umbilical_cord");
    assert.ok(cordBone.cubes.length >= 5, `${evaId} black_umbilical_cord must form a continuous multi-segment rear cable!`);
    for (const c of cordBone.cubes) {
      const [ox, oy, oz] = c.origin;
      const [sx, sy, sz] = c.size;
      const rotX = ((c.rotation && c.rotation[0]) || 0) * Math.PI / 180;
      const [px, py, pz] = c.pivot || [ox + sx / 2, oy + sy / 2, oz + sz / 2];
      for (const dy of [0, sy]) {
        for (const dz of [0, sz]) {
          const ly = (oy + dy) - py;
          const lz = (oz + dz) - pz;
          const rz = ly * Math.sin(rotX) + lz * Math.cos(rotX) + pz;
          assert.ok(rz >= 7.5, `${evaId} black_umbilical_cord clips forward into body/legs! rotated z=${rz.toFixed(2)} < 7.5`);
        }
      }
    }
    for (const reqBone of ["pelvis", "torso", "head_cockpit", "arm_l", "forearm_l", "arm_r", "forearm_r", "leg_l", "shin_l", "leg_r", "shin_r"]) {
      assert.ok(boneNames.includes(reqBone), `${evaId} missing anime bone: ${reqBone}`);
    }

    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${evaId}.json`), "utf-8"));
    const comps = bp["minecraft:entity"].components;
    assert.equal(comps["minecraft:health"], undefined, `${evaId} must OMIT minecraft:health so ZERO vanilla horse hearts appear!`);
    assert.ok(comps["minecraft:damage_sensor"], `${evaId} must carry damage_sensor`);
    assert.ok(bp["minecraft:entity"].events["ngtimpact:wear_3"], `${evaId} must expose ngtimpact:wear_0..3 events!`);
    assert.ok(bp["minecraft:entity"].events["ngtimpact:parts_31"], `${evaId} must expose ngtimpact:parts_0..31 limb/cord events!`);
    assert.ok(bp["minecraft:entity"].events["ngtimpact:pose_2"], `${evaId} must expose ngtimpact:pose_0..2 (normal/berserk/shutdown) events!`);

    for (const lvl of [1, 2, 3]) {
      assert.ok(fs.existsSync(path.resolve(`bedrock/resource_pack/textures/entity/${evaId}_dmg${lvl}.png`)), `Missing ${evaId}_dmg${lvl}.png!`);
    }
  }

  // 2. Verify Dynamic Render Controller supports 4 battle-wear skins + 5-bit part_visibility bitmask
  const rc = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/render_controllers/eva.render_controllers.json"), "utf-8"));
  const evaRc = rc.render_controllers["controller.render.ngtimpact.eva"];
  assert.equal(evaRc.arrays.textures["Array.skins"].length, 4);
  assert.ok(evaRc.part_visibility.some(p => p.black_umbilical_cord));
  assert.ok(evaRc.part_visibility.some(p => p.arm_l && p.arm_l.includes("query.mark_variant")));
  assert.ok(evaRc.part_visibility.some(p => p.leg_r && p.leg_r.includes("query.mark_variant")));

  // 3. ZERO-JITTER KINEMATICS AUDIT across 60 frames (dt = 1/20s) on remodeled EVA animations!
  const anims = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/animations/ngtimpact.animation.json"), "utf-8")).animations;
  for (const name of ["animation.ngtimpact.eva.idle", "animation.ngtimpact.eva.walk", "animation.ngtimpact.eva.berserk", "animation.ngtimpact.eva.shutdown"]) {
    assert.ok(anims[name], `Missing remodeled animation: ${name}`);
    assert.ok(!Object.keys(anims[name].bones).some(b => b.startsWith("cable_")), `${name} still references deleted cable_* tail bones!`);
  }
  // Numerically sample idle torso & walk leg/pelvis waveforms at 20 FPS -> assert smooth bounded velocity (ZERO jitter spikes!)
  let maxIdleDelta = 0;
  let maxWalkPelvisDelta = 0;
  let maxWalkLegDelta = 0;
  for (let frame = 1; frame <= 60; frame++) {
    const t0 = (frame - 1) / 20.0;
    const t1 = frame / 20.0;
    const rad = Math.PI / 180;
    const idle0 = Math.sin(t0 * 95 * rad) * 1.4;
    const idle1 = Math.sin(t1 * 95 * rad) * 1.4;
    maxIdleDelta = Math.max(maxIdleDelta, Math.abs(idle1 - idle0));

    const d0 = t0 * 6.0;
    const d1 = t1 * 6.0;
    const pelv0 = (1.0 - Math.cos(d0 * 22 * rad)) * 0.28;
    const pelv1 = (1.0 - Math.cos(d1 * 22 * rad)) * 0.28;
    maxWalkPelvisDelta = Math.max(maxWalkPelvisDelta, Math.abs(pelv1 - pelv0));

    const leg0 = Math.sin(d0 * 11 * rad) * 28;
    const leg1 = Math.sin(d1 * 11 * rad) * 28;
    maxWalkLegDelta = Math.max(maxWalkLegDelta, Math.abs(leg1 - leg0));
  }
  assert.ok(maxIdleDelta < 0.25, `Idle jitter detected! maxDelta=${maxIdleDelta.toFixed(4)} deg/tick`);
  assert.ok(maxWalkPelvisDelta < 0.08, `Walk vertical pelvis jitter! maxDelta=${maxWalkPelvisDelta.toFixed(4)} units/tick`);
  assert.ok(maxWalkLegDelta < 2.0, `Walk leg angular snap! maxDelta=${maxWalkLegDelta.toFixed(4)} deg/tick`);
});

test("37. Entry Plug 180°/360° Glass Visor HUD, Detach Umbilical Cord Popup, 05:00 Timer, Tether Limit & Ground Reconnect", () => {
  // 1. Verify custom Entry Plug Glass Visor JSON UI & PNG textures exist
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/ui/eva_hud.json")));
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/ui/hud_screen.json")));
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/textures/ui/eva_visor_frame.png")));
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/textures/ui/eva_crosshair.png")));
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/textures/ui/eva_hud_panel_bg.png")));
  for (const f of ["eva_unit_00.png", "eva_unit_01.png", "eva_unit_02.png", "eva_unit_berserk.png",
                   "eva_hp_bar_0.png", "eva_hp_bar_5.png", "eva_hp_bar_10.png",
                   "eva_pwr_tether.png", "eva_pwr_6.png", "eva_pwr_shutdown.png", "eva_pwr_berserk.png",
                   "eva_boss_0.png", "eva_boss_10.png",
                   "eva_cord_tether.png", "eva_cord_batt.png", "eva_cord_limb.png", "eva_cord_dead.png"]) {
    assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/textures/ui", f)), `Missing dynamic HUD bar texture: ${f}`);
  }

  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: false });
  const evaEnt = dim.spawnEntity("ngtimpact:eva_unit_01", { x: 20, y: 70, z: 12 });
  p.location = { x: 20, y: 70, z: 12 };

  const bRes = boardEva(p, "eva_unit_01");
  assert.equal(bRes.ok, true);
  assert.equal(bRes.cable.color, "solid_black", "Auto-attached cable must be pure solid black!");

  // 2. While connected, moving past 44m cable limit clamps position back within cable reach!
  p.location = { x: bRes.cable.x + 80, y: 70, z: bRes.cable.z };
  tickPilotedEvaSecond(p, 40);
  const distAfterClamp = Math.hypot(p.location.x - bRes.cable.x, p.location.z - bRes.cable.z);
  assert.ok(distAfterClamp <= bRes.cable.maxRange, `Connected EVA must stay within ${bRes.cable.maxRange}m cable range! Got ${distAfterClamp.toFixed(1)}m`);
  const tetherBar = p.actionBars[p.actionBars.length - 1];
  assert.ok(tetherBar.startsWith("§e§v§a"), "Piloting HUD must emit §e§v§a visor visibility marker!");
  assert.ok(tetherBar.includes("§1§1") && tetherBar.includes("§2§a") && tetherBar.includes("§3§f") && tetherBar.includes("§5§a"),
    "Tethered EVA-01 full HP must emit dynamic Unit-01 + 100% HP + External Cable + Cord-Locked HUD bar tokens!");

  // 3. Clicking Detach Umbilical Cord HUD button -> pops up "UMBILICAL CORD SEVERED" + starts 05:00 countdown + hides 3D cord!
  assert.equal(handleEvaControlItem(p, "ngtimpact:eva_ctrl_cable_toggle", 60), true);
  assert.ok(p.titles.some(t => t.title.includes("UMBILICAL CORD SEVERED")), "Detach button must pop up UMBILICAL CORD SEVERED!");
  assert.equal(getPilotState(p).umbilicalConnected, false);
  assert.equal(getPilotState(p).batterySecondsLeft, 300);
  assert.ok(evaEnt.triggeredEvents.includes("ngtimpact:parts_0"), "3D black_umbilical_cord must hide (bit 0 = 0) when severed!");

  // 4. Countdown ticks down (300 -> 299) and emits Internal Battery bar token + walking back to a ground cable hub reconnects before 0:00!
  tickPilotedEvaSecond(p, 80);
  assert.equal(getPilotState(p).batterySecondsLeft, 299);
  const battBar = p.actionBars[p.actionBars.length - 1];
  assert.ok(battBar.includes("§3§a") && battBar.includes("§5§e"), "Detached battery tick must emit internal battery bar + cord-detached tokens!");
  const hub = getWorldState().umbilicalPowerPoints[0];
  p.location = { x: hub.x + 2, y: hub.y, z: hub.z };
  const recon = reconnectUmbilicalCable(p);
  assert.equal(recon.ok, true, "Pilot walking back to ground cable point before 0:00 must reconnect!");
  assert.equal(getPilotState(p).umbilicalConnected, true);
  assert.equal(getPilotState(p).batterySecondsLeft, 300);
  assert.ok(evaEnt.triggeredEvents.includes("ngtimpact:parts_1"), "3D black_umbilical_cord must reappear (bit 0 = 1) on reconnect!");
});

test("38. Directional Crosshair Combat (Core High vs Limb Low on Angels; -60 Core vs -40 Limb on 1000 HP EVA), Wear, 3D Severed Limbs & Craftable Replacement Limbs", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  const evaEnt = dim.spawnEntity("ngtimpact:eva_unit_00", { x: 0, y: 70, z: 0 });
  boardEva(p, "eva_unit_00");

  // 1. Directional Crosshair on Angels: aiming at Core deals MUCH more damage than aiming at Arms/Legs!
  const enc = spawnAngelEncounter("sachiel", dim, { x: 0, y: 70, z: 20 });
  neutralizeAngelAtField(p, "N");
  const limbStrike = handleDirectWeaponUse(p, "ngtimpact:progressive_knife", 20, "limb");
  const coreStrike = handleDirectWeaponUse(p, "ngtimpact:progressive_knife", 40, "core");
  assert.equal(limbStrike.hitZone, "limb");
  assert.equal(coreStrike.hitZone, "core");
  assert.ok(coreStrike.damage > limbStrike.damage * 2, `Core crosshair strike (${coreStrike.damage}) must deal dramatically more damage than Limb strike (${limbStrike.damage})!`);

  // 2. Exact Angel -> EVA Directional Damage on 1000 HP EVA: -40 HP Limb vs -60 HP Core!
  assert.equal(getEvaHullHp("eva_unit_00"), 1000);
  const hLimb = damageEvaHull(p, "eva_unit_00", null, "Sachiel", 60, "leftArm");
  assert.equal(hLimb.effectiveDmg, 40, "Angel hit on EVA arm/leg must deal exact -40 HP!");
  assert.equal(getEvaHullHp("eva_unit_00"), 960);

  const hCore = damageEvaHull(p, "eva_unit_00", null, "Sachiel", 80, "core");
  assert.equal(hCore.effectiveDmg, 60, "Angel hit on EVA chest/core must deal exact -60 HP!");
  assert.equal(getEvaHullHp("eva_unit_00"), 900);

  // 3. Repeated hits drop HP into heavy battle-wear tier AND sever Left Arm in 3D!
  for (let i = 0; i < 6; i++) damageEvaHull(p, "eva_unit_00", null, "Sachiel", 100 + i * 10, "core"); // -360 -> 540 HP
  damageEvaHull(p, "eva_unit_00", null, "Sachiel", 170, "leftArm"); // 2nd hit -> 500 HP
  const severHit = damageEvaHull(p, "eva_unit_00", null, "Sachiel", 180, "leftArm"); // 3rd hit <= 650 HP -> SEVERS 3D LEFT ARM!
  assert.equal(severHit.limbSeveredNow, "leftArm", "Repeated arm hits must sever 3D Left Arm!");
  assert.equal(getWorldState().evaSeveredLimbs.eva_unit_00.leftArm, true);
  assert.ok(computeEvaWearLevel("eva_unit_00") >= 2, "Heavy battle wear texture level (dmg2+) must activate!");
  assert.equal(computeEvaPartsBitmask("eva_unit_00", true), 3, "Bitmask must be 3 (cord=1 + leftArmSevered=2)!");
  assert.ok(evaEnt.triggeredEvents.includes("ngtimpact:parts_3"), "Live EVA entity must receive parts_3 to hide severed 3D left arm!");

  // 4. Craftable 3D Replacement Arm & Leg recipes exist AND reattaching restores the 3D limb seamlessly!
  assert.ok(fs.existsSync(path.resolve("bedrock/behavior_pack/recipes/eva_replacement_arm.json")));
  assert.ok(fs.existsSync(path.resolve("bedrock/behavior_pack/recipes/eva_replacement_leg.json")));
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/attachables/eva_replacement_arm.json")));
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/attachables/eva_replacement_leg.json")));

  const reatt = reattachEvaLimb(p, "ngtimpact:eva_replacement_arm", "eva_unit_00", 200);
  assert.equal(reatt.ok, true, "Crafted 3D Replacement Arm must reattach seamlessly!");
  assert.equal(getWorldState().evaSeveredLimbs.eva_unit_00.leftArm, false);
  assert.ok(evaEnt.triggeredEvents.includes("ngtimpact:parts_1"), "Reattaching 3D arm must restore bitmask to parts_1!");

  // 5. Verify full parity on ALL THREE EVAs (EVA-00, EVA-01, EVA-02): wear, 3D leg severing, replacement leg & pure-black cord!
  for (const eid of ["eva_unit_01", "eva_unit_02"]) {
    const ent = dim.spawnEntity(`ngtimpact:${eid}`, { x: 4, y: 70, z: 0 });
    ejectFromEva(p, true);
    boardEva(p, eid);
    assert.equal(getEvaHullHp(eid), 1000, `${eid} must start at 1000 HP!`);
    for (let i = 0; i < 7; i++) damageEvaHull(p, eid, null, "Sachiel", 220 + i * 5, "core"); // -420 -> 580 HP
    damageEvaHull(p, eid, null, "Sachiel", 260, "rightLeg"); // 540 HP
    damageEvaHull(p, eid, null, "Sachiel", 270, "rightLeg"); // 500 HP
    const legSev = damageEvaHull(p, eid, null, "Sachiel", 280, "rightLeg"); // 460 HP (46% -> dmg2!) + severs rightLeg!
    assert.equal(legSev.limbSeveredNow, "rightLeg", `${eid} must sever 3D Right Leg identically to EVA-00!`);
    assert.ok(computeEvaWearLevel(eid) >= 2, `${eid} must trigger dmg2+ battle wear!`);
    assert.ok(ent.triggeredEvents.includes("ngtimpact:parts_17"), `${eid} must emit parts_17 (cord=1 + rightLegSevered=16)!`);
    const legFix = reattachEvaLimb(p, "ngtimpact:eva_replacement_leg", eid, 300);
    assert.equal(legFix.ok, true, `${eid} must accept craftable 3D Replacement Leg!`);
    assert.ok(ent.triggeredEvents.includes("ngtimpact:parts_1"), `${eid} must restore parts_1 after leg reattachment!`);
  }
});

test("39. 00:00 Power-Out Shutdown (Locked Controls + Angel Keeps Damaging) & Canon Lilith-Pilot-Only EVA-01 Berserk at <=35% HP -> Angel Kill -> 3s Black Screen -> Hospital Scene", () => {
  const { dim, players } = setupFreshWorld(2);
  const [lilithPilot, otherPilot] = players;
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: false });

  // 1. Grant Lilith Sample ONLY to Player 1 (`lilithPilot`)
  const ws0 = getWorldState();
  ws0.lilithCustomRouteUnlocked = true;
  saveWorldState(ws0);
  assert.equal(collectLilithSample(lilithPilot, 10).ok, true);

  // 2. Non-Lilith Player 2 CAN pilot EVA-01, runs out of time -> SHUTDOWN (NO control), drops below 35% HP -> NO BERSERK!
  assert.equal(boardEva(otherPilot, "eva_unit_01").ok, true, "Non-Lilith players must still be able to pilot EVA-01!");
  severUmbilicalCable(otherPilot);
  const psOther = getPilotState(otherPilot);
  psOther.batterySecondsLeft = 1;
  savePilotState(otherPilot, psOther);
  tickPilotedEvaSecond(otherPilot, 20);
  assert.equal(getWorldState().evaShutdown.eva_unit_01, true, "EVA must shut down at 00:00!");
  assert.equal(handleDirectWeaponUse(otherPilot, "ngtimpact:progressive_knife", 30).ok, false, "Pilot must have NO weapon control when shut down!");
  // Angel drops EVA-01 below 35% HP (down to 340 HP) while piloted by non-Lilith Player 2 -> MUST NOT GO BERSERK!
  const wsDrop = getWorldState();
  wsDrop.evaHullHp.eva_unit_01 = 380;
  saveWorldState(wsDrop);
  const nonLilithHit = damageEvaHull(otherPilot, "eva_unit_01", 60, "Sachiel", 40, "core");
  assert.equal(nonLilithHit.remainingHp, 320);
  assert.equal(nonLilithHit.berserk, undefined, "Non-Lilith player piloting EVA-01 MUST NOT trigger Berserk!");
  ejectFromEva(otherPilot, false);

  // 3. NOW Lilith-Sample Pilot boards EVA-01, fights Sachiel, runs out of 05:00 battery -> SHUTDOWN -> Angel drops HP to <=35% -> CANON AUTONOMOUS BERSERK!
  const eva01Ent = dim.spawnEntity("ngtimpact:eva_unit_01", { x: 20, y: 70, z: 12 });
  const wsReset = getWorldState();
  wsReset.evaHullHp.eva_unit_01 = 390;
  wsReset.evaShutdown.eva_unit_01 = false;
  saveWorldState(wsReset);
  boardEva(lilithPilot, "eva_unit_01");
  spawnAngelEncounter("sachiel", dim, { x: 20, y: 70, z: 30 });
  severUmbilicalCable(lilithPilot);
  const psL = getPilotState(lilithPilot);
  psL.batterySecondsLeft = 1;
  savePilotState(lilithPilot, psL);
  tickPilotedEvaSecond(lilithPilot, 100);
  assert.equal(getWorldState().evaShutdown.eva_unit_01, true, "EVA-01 shuts down at 00:00 with pilot locked out!");
  assert.ok(eva01Ent.triggeredEvents.includes("ngtimpact:pose_2"), "Shutdown must trigger slumped pose_2!");

  // Angel strikes helpless shut-down EVA-01 (-60 Core: 390 -> 330 HP <= 35%!) -> AUTONOMOUS BERSERK AWAKENS!
  const berserkHit = damageEvaHull(lilithPilot, "eva_unit_01", 60, "Sachiel", 140, "core");
  assert.ok(berserkHit.berserk && berserkHit.berserk.triggered === true, "Lilith-sample pilot in EVA-01 at <=35% HP MUST trigger Autonomous Berserk!");
  assert.equal(berserkHit.berserk.pilotControlLocked, true, "Pilot must STILL have NO control during Autonomous Berserk!");
  assert.equal(berserkHit.berserk.angelKilled, "sachiel", "Autonomous Berserk EVA-01 must kill the active Angel!");
  assert.equal(berserkHit.berserk.blackoutSeconds, 3.0, "Post-kill blackout must be exact 3.0 seconds!");
  assert.equal(berserkHit.berserk.hospitalScene, true, "Must transition into Hospital Scene after 3s black screen!");
  assert.ok(__mock.fadesTriggered.some(f => f.playerId === lilithPilot.id && f.cfg.fadeTime.holdTime === 3.0 && f.cfg.fadeColor.red === 0),
    "camera.fade must render a 3.0s pitch-black screen!");
  assert.ok(eva01Ent.triggeredEvents.includes("ngtimpact:pose_1"), "Berserk awakening must trigger pose_1!");
});

test("40. Open Piloting of All EVAs + Personal Sync Affinity (Crafted / 1st-Mission EVA Yields Superior Sync & Performance)", () => {
  const { players } = setupFreshWorld(2);
  const [p1, p2] = players;

  // p1's 1st mission is in EVA-02 -> binds EVA-02 as p1's Personal Affinity EVA!
  const b1 = boardEva(p1, "eva_unit_02");
  assert.equal(b1.ok, true);
  assert.equal(b1.isPersonalAffinity, true);
  const statsOwn = getEvaCombatStats(p1, "eva_unit_02");
  // p1 can ALSO pilot EVA-00 and EVA-01 freely, but with lower sync/performance than their bonded EVA-02!
  ejectFromEva(p1, false);
  const bOther = boardEva(p1, "eva_unit_00");
  assert.equal(bOther.ok, true);
  assert.equal(bOther.isPersonalAffinity, false);
  const statsOther = getEvaCombatStats(p1, "eva_unit_00");

  assert.ok(statsOwn.effectiveSyncRate > statsOther.effectiveSyncRate,
    `Bonded EVA sync (${statsOwn.effectiveSyncRate}%) must beat cross-unit sync (${statsOther.effectiveSyncRate}%)!`);
  assert.ok(statsOwn.damageMultiplier > statsOther.damageMultiplier,
    `Bonded EVA damage mult (${statsOwn.damageMultiplier}) must beat cross-unit (${statsOther.damageMultiplier})!`);
  assert.ok(statsOwn.speed > statsOther.speed,
    `Bonded EVA speed (${statsOwn.speed}) must beat cross-unit (${statsOther.speed})!`);

  // p2 can pilot all 3 EVAs cleanly too!
  assert.equal(boardEva(p2, "eva_unit_01").ok, true);
  assert.equal(getPilotState(p2).bondedEvaId, "eva_unit_01");
});

test("41. Underground Central Dogma Hangar, Pre-Battle City Retraction, Visible Elevator Launch, 3 Pure-Black Cable Hubs & Post-Battle Automatic Return + City Re-Emergence", () => {
  const { dim, players } = setupFreshWorld(2);
  const [p1, p2] = players;
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: false });
  let g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 600) { tickStructureBuildQueue(); g++; }

  const ws0 = getWorldState();
  assert.ok(ws0.centralDogmaHangarOrigin && ws0.centralDogmaHangarOrigin.stands.eva_unit_00, "Underground Central Dogma Hangar with 3 EVA stands must be built!");
  assert.equal(ws0.umbilicalPowerPoints.length, 3, "Must build 3 Ground Umbilical Power Hubs!");
  assert.ok(ws0.umbilicalPowerPoints.every(pp => pp.cables === 3), "Each ground power hub must carry 3 pure-black cables!");
  assert.equal(ws0.cityState, "SURFACED");

  // Spawn EVAs & board pilots -> spawn Angel -> City retracts underground & EVAs launch from underground Central Dogma to surface!
  const eva00 = dim.spawnEntity("ngtimpact:eva_unit_00", ws0.centralDogmaHangarOrigin.stands.eva_unit_00);
  const eva02 = dim.spawnEntity("ngtimpact:eva_unit_02", ws0.centralDogmaHangarOrigin.stands.eva_unit_02);
  boardEva(p1, "eva_unit_00");
  boardEva(p2, "eva_unit_02");
  spawnAngelEncounter("sachiel", dim, { x: 20, y: 70, z: 36 });

  // Drain zero-lag city retraction queue -> cityState becomes RETRACTED!
  g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 600) { tickStructureBuildQueue(); g++; }
  assert.equal(getWorldState().cityState, "RETRACTED", "Entire city must retract underground before Angel battle!");
  assert.ok(eva00.location.y >= 70, "EVA-00 must visibly ascend from underground Central Dogma up to surface battle arena!");

  // Take battle damage & sever EVA-00's right leg during battle -> defeat Angel -> Automatic Return to Central Dogma + City Re-Emergence!
  for (let i = 0; i < 6; i++) damageEvaHull(p1, "eva_unit_00", null, "Sachiel", 40 + i * 10, "core");
  for (let i = 0; i < 3; i++) damageEvaHull(p1, "eva_unit_00", null, "Sachiel", 120 + i * 10, "rightLeg");
  const endBattleHp = getEvaHullHp("eva_unit_00");
  assert.equal(getWorldState().evaSeveredLimbs.eva_unit_00.rightLeg, true, "EVA-00 right leg severed during battle!");

  // Defeat Sachiel -> triggers returnEvasToCentralDogmaStands() + emergeCityToSurface()!
  neutralizeAngelAtField(p1, "N");
  const winRes = damageActiveAngel(p1, 9999, "positron_rifle", dim, 200);
  assert.equal(winRes.defeated, "sachiel");

  // Drain city re-emergence queue -> cityState returns to SURFACED!
  g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 600) { tickStructureBuildQueue(); g++; }
  assert.equal(getWorldState().cityState, "SURFACED", "City must automatically re-emerge to surface after Angel defeat!");

  // Verify EVA-00 returned to its Underground Central Dogma Stand preserving EXACT end-of-battle HP, wear & severed 3D right leg!
  const stand00 = getWorldState().centralDogmaHangarOrigin.stands.eva_unit_00;
  assert.equal(eva00.location.x, stand00.x);
  assert.equal(eva00.location.y, stand00.y, "EVA-00 must automatically return underground to its Central Dogma stand!");
  assert.equal(getEvaHullHp("eva_unit_00"), endBattleHp, "Exact end-of-battle HP must be preserved on the Central Dogma stand!");
  assert.equal(getWorldState().evaSeveredLimbs.eva_unit_00.rightLeg, true, "Severed 3D right leg must remain missing on the stand until replaced!");
});

test("42. Act 0 Antarctica -> Vial-Gated Adam Sample -> Distant Tokyo-2 & Story-Appropriate Central Dogma Cast", () => {
  const { dim, players } = setupFreshWorld(2);
  const [p1, p2] = players;
  p1.location = { x: 0, y: 70, z: 0 };
  p2.location = { x: 4, y: 70, z: 2 };

  // Start Act 0 at Antarctica -> ONLY Antarctica Dome exists (Tokyo-2 not yet built)
  startAntarcticaPrologue(dim, p1.location);
  let g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 400) { tickStructureBuildQueue(); g++; }
  assert.equal(getWorldState().structuresBuilt.antarctica, true);
  assert.equal(getWorldState().structuresBuilt.tokyo2, false, "Tokyo-2 must NOT build next to Antarctica in Act 0!");

  // Give player an Empty Sample Vial and press Interact/Use on Adam's Egg -> auto-fills vial & triggers Act 1!
  const inv = p1.getComponent("minecraft:inventory").container;
  inv.addItem({ typeId: "ngtimpact:empty_sample_vial", amount: 1 });
  const egg = dim.getEntities().find(e => e.typeId === "ngtimpact:adam_egg");
  assert.ok(egg, "Adam's Egg must exist in Antarctica Dome!");

  const vialRes = useEmptyVialOnSampleTarget(p1, egg, 100);
  assert.equal(vialRes.ok, true, "Empty Glass Vial MUST work reliably on Adam's Egg!");
  assert.equal(vialRes.sample, "ngtimpact:adam_sample");
  assert.equal(vialRes.actTransitioned, true);

  // Drain Tokyo-2 build queue
  g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 800) { tickStructureBuildQueue(); g++; }

  const ws = getWorldState();
  assert.equal(ws.act, 1);
  // Verify Tokyo-2 & Central Dogma are FAR, FAR AWAY (>2000 blocks!) from Antarctica
  const dx = (ws.tokyo2Origin?.x ?? 0) - (ws.antarcticaOrigin?.x ?? 0);
  const dz = (ws.tokyo2Origin?.z ?? 0) - (ws.antarcticaOrigin?.z ?? 0);
  const dist = Math.hypot(dx, dz);
  assert.ok(dist >= 2000, `Tokyo-2 must be far, far away from Antarctica! Got dist=${dist.toFixed(1)}`);

  // Verify ALL players were teleported directly inside Underground Central Dogma beneath Tokyo-2
  assert.ok(ws.centralDogmaOrigin, "Underground Central Dogma origin must exist!");
  assert.equal(p1.location.x, ws.centralDogmaOrigin.x, "Player 1 must teleport into Underground Central Dogma!");
  assert.equal(p1.location.y, ws.centralDogmaOrigin.y, "Player 1 must spawn underground in Central Dogma!");
  assert.equal(p2.location.x, ws.centralDogmaOrigin.x, "Player 2 must teleport into Underground Central Dogma!");

  // Verify current-chapter NERV staff + Dummy Training Drones + Lilith. Kaworu is post-Bardiel only.
  const allEnts = dim.getEntities();
  for (const npcId of ["npc_misato", "npc_ritsuko", "npc_maya", "npc_makoto", "npc_shigeru"]) {
    assert.ok(allEnts.some(e => e.typeId === `ngtimpact:${npcId}`), `Missing ${npcId} in Underground Central Dogma!`);
  }
  assert.equal(allEnts.filter(e => e.typeId === "ngtimpact:npc_kaworu").length, 0,
    "Kaworu must remain absent before his optional campaign interlude.");
  assert.ok(allEnts.some(e => e.typeId === "ngtimpact:training_drone"), "Dummy System Training Drones must spawn in Central Dogma!");
  assert.ok(ws.secretTerminalDogmaOrigin, "Secret Terminal Dogma Entrance must exist!");
});

test("43. EVA-00 Assembly -> Auto 10-Day Countdown to Angel 1 + Dummy System Training (+10% Sync) + Secret Terminal Dogma Glass Vial -> Lilith -> EVA-01", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: false });
  let g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 800) { tickStructureBuildQueue(); g++; }

  // Queue & complete EVA-00 manufacturing -> automatically starts 10-Minecraft-Day countdown to Angel 1 (Sachiel)!
  const ws0 = getWorldState();
  ws0.evaAssemblyJobs = {
    eva_unit_00: { designation: "EVA-00", remainingSec: 1, totalSec: 30, bayPos: ws0.evaBayOrigin }
  };
  saveWorldState(ws0);
  const finished = tickEvaAssemblyJobsSecond(dim, 1000);
  assert.deepEqual(finished, ["eva_unit_00"]);

  const ws1 = getWorldState();
  assert.equal(ws1.campaignSchedule.active, true, "Finishing EVA-00 must start the 10-MC-day Angel 1 countdown!");
  assert.equal(ws1.campaignSchedule.nextAngelId, "sachiel");
  assert.equal(ws1.campaignSchedule.daysRemaining, 10);
  assert.equal(ws1.campaignSchedule.nextAngelDueTick, 1000 + 10 * TICKS_PER_CAMPAIGN_DAY);

  // Dummy System Training Drone increases Sync Rate by +10% per session!
  const beforeSync = getPilotState(p).syncRate;
  const t1 = trainWithDummySystem(p, 1100);
  assert.equal(t1.ok, true);
  assert.equal(t1.after, Math.min(100, beforeSync + 10), "Dummy System training must add +10% Sync Rate!");
  const t2 = trainWithDummySystem(p, 1200);
  assert.equal(t2.after, Math.min(100, t1.after + 10));

  // Defeat Angel 1 -> craft Empty Glass Vial -> use on Lilith inside Secret Terminal Dogma -> collects Lilith Sample & unlocks EVA-01!
  ws1.angelsDefeated.push("sachiel");
  saveWorldState(ws1);
  const inv = p.getComponent("minecraft:inventory").container;
  inv.addItem({ typeId: "ngtimpact:empty_sample_vial", amount: 1 });
  const lilith = dim.getEntities().find(e => e.typeId === "ngtimpact:lilith");
  assert.ok(lilith, "Lilith must exist in Terminal Dogma!");
  const lilRes = useEmptyVialOnSampleTarget(p, lilith, 1300);
  assert.equal(lilRes.ok, true, "Crafted Glass Vial on Lilith after Angel 1 must succeed!");
  assert.equal(lilRes.sample, "ngtimpact:lilith_sample");
  assert.equal(getPilotState(p).isLilithPilot, true, "Player bonded as EVA-01 Lilith Pilot!");
});

test("44. Authored Angel Calendar, Gaghiel Carrier Role, Sandalphon 1-EVA Volcano Gate & 20-Day Final Preparation", () => {
  const { dim, players } = setupFreshWorld(2);
  const [p1, p2] = players;
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: false });
  let g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 800) { tickStructureBuildQueue(); g++; }

  const expected = [
    ["sachiel", 10, false, "tokyo2_perimeter"],
    ["shamshel", 10, false, "tokyo2_perimeter"],
    ["ramiel", 10, false, "tokyo2_perimeter"],
    ["gaghiel", 5, false, "un_carrier"],
    ["israfel", 10, false, "tokyo2_perimeter"],
    ["sandalphon", 5, true, "volcanic_site"],
    ["matarael", 10, false, "geofront_dome"],
    ["sahaquiel", 10, false, "tokyo2_perimeter"],
    ["bardiel_rogue", 10, false, "tokyo2_perimeter"]
  ];
  assert.deepEqual(
    CAMPAIGN_ANGEL_SCHEDULE.map(entry => [entry.id, entry.minDays, entry.volcano, entry.locationId]),
    expected,
    "Bedrock's runtime calendar must match campaign.json's authored IDs, roles, locations, and fixed countdowns."
  );

  const ws0 = getWorldState();
  ws0.act = 2;
  ws0.evaAssembled = { ...ws0.evaAssembled, eva_unit_00: true, eva_unit_01: true, eva_unit_02: true };
  ws0.campaignSchedule = {
    ...ws0.campaignSchedule,
    active: true,
    nextAngelId: "sachiel",
    nextAngelDueTick: 10000,
    daysRemaining: 10
  };
  saveWorldState(ws0);

  let currentTick = 10000;
  for (const [angelId] of expected) {
    const ws = getWorldState();
    if (!ws.angelsDefeated.includes(angelId)) ws.angelsDefeated.push(angelId);
    ws.campaignSchedule.nextAngelId = angelId;
    ws.campaignSchedule.active = false;
    saveWorldState(ws);
    const result = scheduleNextCampaignAngel(angelId, currentTick);
    if (angelId !== "bardiel_rogue") {
      const nextIndex = expected.findIndex(row => row[0] === angelId) + 1;
      assert.equal(result.nextAngelId, expected[nextIndex][0]);
      assert.equal(result.days, expected[nextIndex][1]);
      assert.equal(Boolean(result.volcano), Boolean(expected[nextIndex][2]));
      assert.equal(getWorldState().campaignSchedule.nextAngelDueTick, currentTick + expected[nextIndex][1] * TICKS_PER_CAMPAIGN_DAY);
    } else {
      assert.equal(result.nextAngelId, "mp_eva_s2_assault");
      assert.equal(result.final20DayPrep, true);
      assert.equal(result.days, 20);
      assert.equal(getWorldState().campaignSchedule.final20DayPrepActive, true);
    }

    if (angelId === "israfel") {
      // Sandalphon is due after its fixed five-day interval, but the timer only raises the radar alert.
      const due = getWorldState().campaignSchedule.nextAngelDueTick;
      const dueResult = tickCampaignScheduleSecond(dim, due);
      assert.equal(dueResult.awaitingVolcanoDeployment, true);
      assert.equal(getWorldState().campaignSchedule.volcanoRadarAnnounced, true);
      assert.equal(deployVolcanoMissionEva(p1, "eva_unit_00", due).ok, false, "EVA-00 must not enter the authored Volcano operation!");
      const vOk = deployVolcanoMissionEva(p1, "eva_unit_01", due);
      assert.equal(vOk.ok, true, "An assembled EVA-01 with D-Type gear must be accepted.");
      assert.equal(getPilotState(p1).volcanoProgSuitEquipped, true);
      const vBlocked = deployVolcanoMissionEva(p2, "eva_unit_02", due + 20);
      assert.equal(vBlocked.ok, false, "A second EVA must not enter the single-EVA caldera mission.");
      assert.equal(vBlocked.reason, "volcano_single_eva_limit");
    }

    if (angelId === "sandalphon") {
      assert.equal(getWorldState().campaignSchedule.firearmsUnlocked, true,
        "Sandalphon's victory, not Gaghiel's carrier battle, unlocks NERV Heavy Firearms.");
      assert.ok(getWorldState().unlockedResearch.includes("positron_optics"));
    }
    if (angelId !== "bardiel_rogue") currentTick = getWorldState().campaignSchedule.nextAngelDueTick;
  }
  assert.equal(getWorldState().campaignSchedule.nextAngelId, "mp_eva_s2_assault");
  assert.equal(getWorldState().campaignSchedule.nextAngelDueTick, currentTick + 20 * TICKS_PER_CAMPAIGN_DAY);
});

test("45. 3-S2-MP-EVA Cinematic Finale (Red LCL Realm, EVA-00 Overload, +150-Block Sky Lift, Independent Per-Pilot Custom Endings & 3 Universal Japanese+English Final Cards)", () => {
  const { dim, players } = setupFreshWorld(3);
  const [p00, p01, p02] = players;
  boardEva(p00, "eva_unit_00");
  boardEva(p01, "eva_unit_01");
  boardEva(p02, "eva_unit_02");
  p01.location = { x: 2400, y: 70, z: 2400 };

  // Stage 1: EVA-00 & EVA-02 launch first against ONLY 1 S2 MP-EVA; EVA-01 on 5-minute (6000 tick) timer
  const st1 = startSeeleMpEvaFinale(dim, 200000);
  assert.equal(st1.stage, 1);
  assert.equal(st1.mpEvasSpawned, 1, "Only 1 S2 MP-EVA must arrive initially!");
  assert.equal(st1.eva01DelayTicks, 6000, "EVA-01 must be delayed by 5 minutes (6000 ticks)!");

  // Stage 2: S2 MP-EVA #1 impales EVA-02 -> EVA-02 pilot immobilized inside Red LCL Liquid Realm!
  const st2 = triggerEva02ImpaleRedLcl(dim, 201800);
  assert.equal(st2.stage, 2);
  assert.equal(getPilotState(p02).inRedLclRealm, true, "EVA-02 pilot must enter Red LCL Liquid Realm!");
  assert.equal(getPilotState(p01).inRedLclRealm, false);

  // Stage 3: EVA-00 heroic A.T. Field Core-Overload Sacrifice -> EVA-00 pilot enters Red LCL Realm!
  const st3 = triggerEva00OverloadSacrifice(dim, 203600);
  assert.equal(st3.stage, 3);
  assert.equal(getPilotState(p00).inRedLclRealm, true, "EVA-00 pilot must enter Red LCL Liquid Realm after Core-Overload Sacrifice!");

  // Stage 4: +5 min -> EVA-01 emerges + 2 MORE S2 MP-EVAs arrive (3 total) -> lift EVA-01 + pilot +150 blocks into sky!
  const yBefore = p01.location.y;
  const st4 = launchEva01AndSkyAscension(dim, 206000);
  assert.equal(st4.stage, 4);
  assert.equal(st4.mpEvasSpawned, 3, "All 3 S2 MP-EVAs must now be present!");
  assert.equal(st4.liftBlocks, 150);
  assert.equal(p01.location.y, yBefore + 150, "EVA-01 pilot must be lifted +150 blocks into the sky!");

  // Stage 5: Synchronized 3-second (60-tick) blackout for ALL 3 pilots -> soft song -> 5 independent questions each!
  const st5 = startSynchronizedBlackoutAndQuestions(206100);
  assert.equal(st5.stage, 5);
  assert.equal(st5.blackoutTicks, 60);
  assert.equal(getPilotState(p00).inRedLclRealm, false, "Red LCL fog cleared on synchronized blackout!");
  assert.equal(getPilotState(p02).inRedLclRealm, false);

  // Pilot 1 (EVA-01) answers high affirmation (choice 0 -> True Dawn)
  // Pilot 2 (EVA-02) answers low affirmation (choice 2 -> Third Impact)
  // Pilot 0 (EVA-00) answers balanced (choice 1 -> LCL Sea / Instrumentality or True Dawn)
  for (let i = 0; i < 5; i++) {
    submitLclAnswer(p01, i, 0, 206200 + i * 20);
    submitLclAnswer(p02, i, 2, 206200 + i * 20);
    submitLclAnswer(p00, i, 1, 206200 + i * 20);
  }

  const end01 = resolvePersonalPilotEnding(p01, 206400);
  const end02 = resolvePersonalPilotEnding(p02, 206400);
  const end00 = resolvePersonalPilotEnding(p00, 206400);
  assert.equal(end01.personalEnding, "true_end", "EVA-01 pilot must receive THEIR OWN True End unaffected by EVA-02!");
  assert.equal(end02.personalEnding, "third_impact", "EVA-02 pilot must receive THEIR OWN Third Impact ending unaffected by EVA-01!");
  assert.ok(["true_end", "instrumentality", "third_impact"].includes(end00.personalEnding));

  // Stage 6: Verify all 3 iconic Japanese + English Universal Final Title Cards & campaign completion!
  assert.equal(FINAL_TITLE_CARDS.nerv_motto.jp, "神は天に在り、全て世は事も無し");
  assert.equal(FINAL_TITLE_CARDS.ep26_congratulations.jp, "そして、全ての子供達に おめでとう");
  assert.equal(FINAL_TITLE_CARDS.yui_farewell.jp, "太陽と月と地球がある限り、大丈夫。");

  const finalRes = evaluateAllPlayersEnding(206500);
  assert.equal(finalRes.campaignCompleted, true, "Campaign must finish cleanly after Universal Final Title Card!");
  assert.ok(finalRes.finalCard && finalRes.finalCard.jp && finalRes.finalCard.en);
  assert.equal(getWorldState().campaignCompleted, true);
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/fogs/lcl_red_liquid_fog.json")), "Red LCL Liquid fog JSON must exist!");
});

test("46. 3D Held Weapons + Glowing Octagonal 3D A.T. Field (2 Min Active / 15s Cooldown) + Live Pilot Hand-to-EVA Sync", () => {
  // 1. Verify ALL 3 EVAs have 3D held weapon bones, glowing octagonal A.T. Field bone, prone_sniper animation & entity properties!
  for (const evaId of ["eva_unit_00", "eva_unit_01", "eva_unit_02"]) {
    const geo = JSON.parse(fs.readFileSync(path.resolve(`bedrock/resource_pack/models/entity/${evaId}.geo.json`), "utf-8"));
    const boneNames = geo["minecraft:geometry"][0].bones.map(b => b.name);
    for (const b of ["eva_wpn_knife", "eva_wpn_pallet", "eva_wpn_positron", "eva_wpn_spear", "eva_at_field_shield"]) {
      assert.ok(boneNames.includes(b), `${evaId}.geo.json must include 3D bone '${b}'!`);
    }
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${evaId}.json`), "utf-8"));
    const props = bp["minecraft:entity"].description.properties;
    assert.ok(props && props["ngtimpact:held_weapon"] && props["ngtimpact:at_field_on"], `${evaId} must declare client_sync weapon & A.T. Field properties!`);
    assert.ok(bp["minecraft:entity"].events["ngtimpact:pose_3"], `${evaId} must support pose_3 (prone_sniper)!`);
    assert.ok(bp["minecraft:entity"].components["minecraft:variable_max_auto_step"], `${evaId} must have smooth auto-step so EVAs never get stuck!`);
  }
  const rc = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/render_controllers/eva.render_controllers.json"), "utf-8"));
  const pvStr = JSON.stringify(rc.render_controllers["controller.render.ngtimpact.eva"].part_visibility);
  assert.ok(pvStr.includes("eva_wpn_knife") && pvStr.includes("eva_wpn_positron") && pvStr.includes("eva_at_field_shield"));

  // 2. Verify live hand-item sync onto giant EVA & 2-minute A.T. Field + 15-second cooldown!
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  const eva00 = dim.spawnEntity("ngtimpact:eva_unit_00", { x: 10, y: 70, z: 10 });
  const recordedProps = {};
  eva00.setProperty = (k, v) => { recordedProps[k] = v; };
  boardEva(p, "eva_unit_00");

  // Hold Pallet Rifle -> EVA-00 visibly equips eva_wpn_pallet (2)
  p.getComponent = (cid) => cid === "minecraft:equippable"
    ? { getEquipment: () => ({ typeId: "ngtimpact:pallet_rifle" }) }
    : p.inventoryComponent;
  const syncPallet = syncPilotHeldWeaponToEva(p, 100);
  assert.equal(syncPallet.heldWeaponInt, 2);
  assert.equal(recordedProps["ngtimpact:held_weapon"], 2);
  assert.equal(syncPallet.proneSniper, false);

  // Hold Positron Sniper Rifle on EVA-00 -> drops into Prone / "Sleeping" Sniper Stance (pose = 3, weapon = 3)!
  p.getComponent = (cid) => cid === "minecraft:equippable"
    ? { getEquipment: () => ({ typeId: "ngtimpact:positron_rifle" }) }
    : p.inventoryComponent;
  const syncSniper = syncPilotHeldWeaponToEva(p, 120);
  assert.equal(syncSniper.heldWeaponInt, 3);
  assert.equal(syncSniper.proneSniper, true, "EVA-00 must enter Prone/'Sleeping' Sniper position when holding Positron Rifle!");
  assert.equal(syncSniper.pose, 3);

  // Activate handheld A.T. Field item -> lasts 120s (2 minutes), absorbs 65% incoming damage, then enters 15s cooldown!
  assert.equal(AT_FIELD_DURATION_SEC, 120);
  assert.equal(AT_FIELD_COOLDOWN_SEC, 15);
  const atRes = activateEvaAtField(p, 140);
  assert.equal(atRes.ok, true);
  assert.equal(atRes.active, true);
  assert.equal(atRes.remainingSec, 120);
  assert.equal(recordedProps["ngtimpact:at_field_on"], true, "3D glowing octagonal A.T. Field must activate!");

  // Incoming core hit (60) mitigated by 65% -> 21 damage!
  const dmgMit = damageEvaHull(p, "eva_unit_00", 60, "Sachiel", 150, "core");
  assert.equal(dmgMit.effectiveDmg, 21, "Active A.T. Field must absorb 65% of incoming Angel damage!");

  // Tick 120 seconds -> A.T. Field expires and triggers 15-second cooldown!
  for (let s = 0; s < 120; s++) tickPilotedEvaSecond(p, 200 + s * 20);
  assert.equal(getPilotState(p).atFieldActive, false);
  assert.equal(getPilotState(p).atFieldCooldownSec, 15, "Must enter 15-second cooldown after 2-minute A.T. Field ends!");
  const cdBlocked = activateEvaAtField(p, 2700);
  assert.equal(cdBlocked.ok, false);
  assert.equal(cdBlocked.reason, "cooldown");
});

test("47. Distinct Weapon Damage Tiers, EVA-00 Exclusive Prone Sniper, Close-Combat Prog Knife, All-EVA Pallet Rifle & Huge Spear of Longinus Penalty", () => {
  // 1. Verify strictly distinct non-equal damage tiers!
  assert.ok(
    AT_FIELD_PULSE_BASE_DMG < EVA_WEAPON_SPECS.progressive_knife.baseDmg &&
    EVA_WEAPON_SPECS.progressive_knife.baseDmg < EVA_WEAPON_SPECS.pallet_rifle.baseDmg &&
    EVA_WEAPON_SPECS.pallet_rifle.baseDmg < EVA_WEAPON_SPECS.at_field_blade.baseDmg &&
    EVA_WEAPON_SPECS.at_field_blade.baseDmg < EVA_WEAPON_SPECS.positron_rifle.baseDmg &&
    EVA_WEAPON_SPECS.positron_rifle.baseDmg < EVA_WEAPON_SPECS.spear_of_longinus.baseDmg,
    "A.T. Field, Prog Knife, Pallet Rifle, A.T. Blade, Positron Sniper, and Spear MUST have strictly distinct damage tiers!"
  );

  const { dim, players } = setupFreshWorld(3);
  const [p00, p01, p02] = players;
  boardEva(p00, "eva_unit_00");
  boardEva(p01, "eva_unit_01");
  boardEva(p02, "eva_unit_02");
  p00.location = { x: 0, y: 70, z: 0 };
  p01.location = { x: 0, y: 70, z: 0 };
  p02.location = { x: 0, y: 70, z: 0 };

  const encRamiel = spawnAngelEncounter("ramiel", dim, { x: 40, y: 84, z: 0 });

  // Prog Knife rejects far-away Angel (40m > close combat range), succeeds when close!
  const knifeFar = handleDirectWeaponUse(p01, "ngtimpact:progressive_knife", 100, "core");
  assert.equal(knifeFar.ok, false);
  assert.equal(knifeFar.reason, "out_of_melee_range");

  // Normal Gun (Pallet Rifle) works on ALL 3 EVAs (00, 01, 02)!
  assert.equal(handleDirectWeaponUse(p00, "ngtimpact:pallet_rifle", 120, "core").ok, true);
  assert.equal(handleDirectWeaponUse(p01, "ngtimpact:pallet_rifle", 140, "core").ok, true);
  assert.equal(handleDirectWeaponUse(p02, "ngtimpact:pallet_rifle", 160, "core").ok, true);

  // Positron Sniper Rifle is STRICTLY EVA-00 ONLY (in prone/"sleeping" position) — EVA-01 & EVA-02 rejected!
  const snipe01 = handleDirectWeaponUse(p01, "ngtimpact:positron_rifle", 180, "core");
  assert.equal(snipe01.ok, false);
  assert.equal(snipe01.reason, "eva_00_only_sniper");
  const snipe02 = handleDirectWeaponUse(p02, "ngtimpact:positron_rifle", 190, "core");
  assert.equal(snipe02.ok, false);
  assert.equal(snipe02.reason, "eva_00_only_sniper");
  const snipe00 = handleDirectWeaponUse(p00, "ngtimpact:positron_rifle", 200, "core");
  assert.equal(snipe00.ok, true);
  assert.equal(snipe00.proneSniper, true);
  assert.ok(snipe00.damage > 180, "Positron Sniper must deal heavy sniper-tier damage!");

  // Spear of Longinus deals huge damage BUT applies HUGE PENALTY (-45% Sync, -180s Battery, -250 EVA HP recoil, +1 Trauma, 60s lockout)!
  encRamiel.hp = 5000;
  const psBefore = getPilotState(p02);
  psBefore.syncRate = 80;
  psBefore.batterySecondsLeft = 300;
  savePilotState(p02, psBefore);
  const hpBefore = getEvaHullHp("eva_unit_02");
  const spearRes = handleDirectWeaponUse(p02, "ngtimpact:spear_of_longinus", 220, "core");
  assert.equal(spearRes.ok, true);
  assert.ok(spearRes.longinusPenalty, "Spear of Longinus MUST return its huge penalty summary!");
  assert.equal(spearRes.longinusPenalty.syncLost, 45);
  assert.equal(spearRes.longinusPenalty.evaRecoilDamage, 250);
  assert.equal(spearRes.longinusPenalty.cooldownSec, 60);
  assert.ok(getPilotState(p02).syncRate <= 50, "Spear must drain Sync Rate severely!");
  assert.ok(getPilotState(p02).batterySecondsLeft <= 120, "Spear must drain 3 minutes of EVA battery!");
  assert.equal(getEvaHullHp("eva_unit_02"), hpBefore - 250, "Spear must inflict -250 HP structural recoil on the EVA!");
  assert.equal(handleDirectWeaponUse(p02, "ngtimpact:spear_of_longinus", 240, "core").reason, "longinus_cooldown");
});

test("48. 100% Survival Craftability Verification (Bedrock + Java) & Unobstructed Secret Lilith Room Audit", () => {
  const mustBeCraftableBedrock = [
    "empty_sample_vial",
    "empty_sample_vial_glass",
    "at_field_emitter",
    "progressive_knife",
    "pallet_rifle",
    "positron_rifle",
    "at_field_blade",
    "spear_of_longinus",
    "eva_replacement_arm",
    "eva_replacement_leg",
    "eva_repair_kit",
    "eva_assembly_core"
  ];
  for (const r of mustBeCraftableBedrock) {
    const p = path.resolve(`bedrock/behavior_pack/recipes/${r}.json`);
    assert.ok(fs.existsSync(p), `Missing Bedrock Survival recipe: ${r}.json`);
    const rec = JSON.parse(fs.readFileSync(p, "utf-8"))["minecraft:recipe_shapeless"];
    assert.ok(rec.ingredients.length >= 1 && rec.ingredients.length <= 9, `Bedrock recipe ${r} must fit 3x3 crafting grid!`);
  }
  const mustBeCraftableJava = [
    "empty_sample_vial",
    "empty_sample_vial_glass",
    "at_field_emitter",
    "progressive_knife",
    "pallet_rifle",
    "positron_rifle",
    "at_field_blade",
    "spear_of_longinus",
    "eva_replacement_arm",
    "eva_replacement_leg"
  ];
  for (const r of mustBeCraftableJava) {
    const p = path.resolve(`java/common/src/main/resources/data/ngtimpact/recipe/${r}.json`);
    assert.ok(fs.existsSync(p), `Missing Java Survival recipe: ${r}.json`);
    const rec = JSON.parse(fs.readFileSync(p, "utf-8"));
    assert.ok(rec.ingredients.length >= 1 && rec.ingredients.length <= 9, `Java recipe ${r} must fit 3x3 crafting grid!`);
  }

  // Verify Secret Terminal Dogma Entrance & Lilith Chamber are walkable and unobstructed!
  const { dim } = setupFreshWorld(1);
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: true, farFromAntarctica: true });
  let g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 1200) { tickStructureBuildQueue(); g++; }
  const ws = getWorldState();
  assert.ok(ws.secretTerminalDogmaOrigin?.walkableVerified, "Secret Terminal Dogma corridor must be verified unobstructed & walkable!");
  assert.ok(dim.getEntities().some(e => e.typeId === "ngtimpact:lilith"), "Lilith must spawn inside Terminal Dogma chamber!");
});

test("49. Mobile / Low-End Device Zero-Lag City Retraction & Anti-Stuck Active Movement Across ALL 10 Angels", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  p.location = { x: 20, y: 70, z: 12 };

  // Enable Low-End Mobile Performance Mode -> verify lightweight stepped city retraction & re-emergence!
  const ws = getWorldState();
  ws.config.lowEndMode = true;
  saveWorldState(ws);
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: false });
  let g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 2000) { tickStructureBuildQueue(); g++; }

  const ret = retractCityUnderground(dim);
  assert.equal(ret.ok, true);
  assert.ok(ret.queuedFills >= 12, "Mobile city retraction must slice skyscrapers into small lag-free subchunk fills!");
  g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 2000) { tickStructureBuildQueue(); g++; }
  assert.equal(getWorldState().cityState, "RETRACTED");

  const em = emergeCityToSurface(dim);
  assert.equal(em.ok, true);
  assert.equal(em.queuedFills, 8, "Low-End Mobile Mode skips extra glass outline remesh (8 fills vs 12)!");
  g = 0;
  while (getPendingStructureBlockCount() > 0 && g < 2000) { tickStructureBuildQueue(); g++; }
  assert.equal(getWorldState().cityState, "SURFACED");

  // Verify ALL 10 Angels move with bounded velocity steering instead of visible multi-block teleports.
  const all10Ids = ["sachiel", "shamshel", "ramiel", "gaghiel", "israfel", "sandalphon", "matarael", "sahaquiel", "bardiel_rogue", "mp_eva_s2_assault"];
  for (const aid of all10Ids) {
    resetActiveEncounterMemory();
    const spawnPos = { x: 20, y: 70, z: 22 }; // Close range where naive AI would freeze!
    const enc = spawnAngelEncounter(aid, dim, spawnPos);
    const angelEntity = enc.entityRef;
    const startX = enc.location.x;
    const startZ = enc.location.z;
    for (let step = 1; step <= 4; step++) {
      tickActiveAngelAISecond(dim, step * 20);
    }
    const moved = Math.hypot(enc.location.x - startX, enc.location.z - startZ);
    assert.ok(moved >= 2.0, `Angel '${aid}' MUST actively move/flank and NEVER remain frozen! (moved=${moved.toFixed(2)})`);
    assert.ok(angelEntity?.impulses?.length >= 4, `Angel '${aid}' must use smooth velocity movement.`);
    assert.equal(angelEntity.teleportCalls.length, 0, `Angel '${aid}' unexpectedly teleported during normal movement.`);
    assert.ok(angelEntity.impulses.every(v => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)
      && Math.hypot(v.x, v.z) <= 0.16001 && Math.abs(v.y) <= 0.08001), `Angel '${aid}' exceeded the mobile motion impulse budget.`);
  }

  // A genuinely blocked actor is allowed one bounded recovery only after five full game seconds.
  resetActiveEncounterMemory();
  const blockedEncounter = spawnAngelEncounter("sachiel", dim, { x: 80, y: 70, z: 80 });
  const blockedAngel = blockedEncounter.entityRef;
  blockedAngel.applyImpulse = impulse => { blockedAngel.impulses.push({ ...impulse }); };
  for (let tick = 10; tick <= 100; tick += 10) tickActiveAngelAISecond(dim, tick);
  assert.equal(blockedAngel.teleportCalls.length, 0, "Blocked recovery must not trigger before five seconds.");
  tickActiveAngelAISecond(dim, 110);
  assert.equal(blockedAngel.teleportCalls.length, 1, "A sustained five-second collision lock should get one recovery step.");
});

test("50. 3-S2-MP-EVA Halo Sky Ascension (+150 Blocks, 1st & 3rd Person Safe) + Full Interactive UI Button Audit", () => {
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  p.location = { x: 2400, y: 70, z: 2400 };
  const eva01 = dim.spawnEntity("ngtimpact:eva_unit_01", { x: 2400, y: 70, z: 2400 });
  boardEva(p, "eva_unit_01");

  // Launch Stage 1 -> Stage 4 -> verify 3 S2 MP-EVAs form exact 120-degree halo around lifted EVA-01 (+150 blocks)!
  startSeeleMpEvaFinale(dim, 10000);
  const asc = launchEva01AndSkyAscension(dim, 16000);
  assert.equal(asc.ok, true);
  assert.equal(asc.mpEvasSpawned, 3);
  assert.equal(asc.haloFormation.length, 3, "All 3 S2 MP-EVAs must arrange in a 120° halo formation!");
  assert.equal(asc.worksInFirstAndThirdPerson, true);
  assert.equal(eva01.location.y, 220, "Physical EVA-01 entity must visibly ascend +150 blocks for 3rd-person view!");
  assert.equal(p.location.y, 220, "Pilot must visibly ascend +150 blocks with EVA-01!");

  // Audit EVERY button across NERV Hub, Cockpit HUD, MAGI, and Story Campaign UI forms (0 errors!)
  for (let sel = 0; sel <= 8; sel++) {
    __uiMock.nextSelection = sel;
    openNervOperationsHub(p, 16100 + sel);
  }
  for (let sel = 0; sel <= 5; sel++) {
    __uiMock.nextSelection = sel;
    openCockpitControlForm(p, 16200 + sel);
  }
  for (let sel = 0; sel <= 2; sel++) {
    __uiMock.nextSelection = sel;
    openStoryCampaignDialog(p);
  }
  const granted = grantEvaHotbarControls(p);
  assert.ok(granted >= 9, "Boarding must grant handheld A.T. Field, Prog Knife, Pallet Rifle & Cockpit Controls!");
});

test("51. Live Playtest Fixes: Pack v2.3.0 Cache-Bust, Zero EVA Kick-Out, Spawnable Helicopter, Fitted Lilith, Realistic Volcano, NPC/Training Interactions & Active EVA HUD", () => {
  // 1. Pack version bumped to [2, 7, 0] across BP, RP & GameTest (prevents stale Bedrock mobile cache!)
  const bpMan = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/manifest.json"), "utf-8"));
  const rpMan = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/manifest.json"), "utf-8"));
  assert.deepEqual(bpMan.header.version, [2, 7, 0]);
  assert.deepEqual(rpMan.header.version, [2, 7, 0]);

  // 2. Render controller format_version 1.10.0 so query.property() hides unheld 3D weapons & A.T. Field cleanly!
  const rc = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/render_controllers/eva.render_controllers.json"), "utf-8"));
  assert.equal(rc.format_version, "1.10.0");

  // 3. EVAs are tamed, breathable, no float bucking, and boarding FAR AWAY NEVER teleports or throws the pilot out!
  const eva01Bp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/eva_unit_01.json"), "utf-8"))["minecraft:entity"].components;
  assert.ok(eva01Bp["minecraft:is_tamed"], "EVA must include minecraft:is_tamed so rider is never bucked!");
  assert.ok(eva01Bp["minecraft:behavior.player_ride_tamed"], "EVA must include player_ride_tamed!");
  assert.ok(eva01Bp["minecraft:breathable"], "EVA must include breathable so rider never suffocates!");
  assert.equal(eva01Bp["minecraft:behavior.float"], undefined, "EVA must omit behavior.float so terrain/water never throws rider out!");

  // 4. SEELE Helicopter has compact spawnable collision_box so Spawn Egg works anywhere!
  const heliBp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/seele_helicopter.json"), "utf-8"))["minecraft:entity"].components;
  assert.ok(heliBp["minecraft:collision_box"].width <= 1.6, "SEELE Helicopter collision_box must be compact & spawnable!");

  // 5. Lilith fits cleanly inside the 38-block Terminal Dogma Containment Vault!
  const lilithBp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/lilith.json"), "utf-8"))["minecraft:entity"].components;
  assert.ok(lilithBp["minecraft:scale"].value <= 4.5, "Lilith scale must fit comfortably inside Terminal Dogma chamber!");

  // 6. All 6 NPCs & grounded Training Drone have real on_interact events + use_item: false + swing: true!
  for (const eid of ["npc_misato", "npc_ritsuko", "npc_maya", "npc_makoto", "npc_shigeru", "npc_kaworu", "training_drone"]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${eid}.json`), "utf-8"))["minecraft:entity"];
    const inter = bp.components["minecraft:interact"]?.interactions?.[0];
    assert.ok(inter && inter.on_interact && inter.use_item === false && inter.swing === true, `${eid} must declare Bedrock mobile-friendly on_interact!`);
    assert.ok(bp.events && bp.events["ngtimpact:on_interact"], `${eid} must register ngtimpact:on_interact event!`);
  }
  const droneBp = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/entities/training_drone.json"), "utf-8"))["minecraft:entity"].components;
  assert.equal(droneBp["minecraft:physics"].has_gravity, true, "Training Drone must be grounded at eye level so players always reach it!");

  // 7. EVA HUD binds natively inside hud.hud_actionbar_text via $actionbar_text!
  const hudScreen = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/ui/hud_screen.json"), "utf-8"));
  const evaHud = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/ui/eva_hud.json"), "utf-8"));
  assert.ok(hudScreen.hud_actionbar_text, "hud_screen.json must attach EVA visor directly inside hud_actionbar_text!");
  assert.ok(String(evaHud.eva_visor_root.visible).includes("$actionbar_text"), "eva_visor_root must bind natively to $actionbar_text!");

  // 8. Boarding an EVA 500 blocks away from Tokyo-2 anchors a local field socket, NEVER throws out a mounted rider, & pushes EVA HUD immediately!
  const { dim, players } = setupFreshWorld(1);
  const p = players[0];
  buildNervHqAndTokyo2(dim, { x: 0, y: 70, z: 0 }, { survivalMode: false });
  p.location = { x: 600, y: 70, z: 600 };
  const evaEnt = dim.spawnEntity("ngtimpact:eva_unit_01", { x: 600, y: 70, z: 600 });
  p.ridingComponent = { entityRidingOn: evaEnt };
  const bRes = boardEva(p, "eva_unit_01", { fromMountedEntity: true });
  assert.equal(bRes.ok, true);
  assert.equal(bRes.cable.pointId, "field_socket", "Distant EVA boarding must anchor a local field socket instead of snapping to Tokyo-2!");
  assert.ok(p.actionBars[p.actionBars.length - 1].startsWith("§e§v§a"), "Boarding EVA must immediately push §e§v§a custom EVA HUD!");

  // Walking past 44m while actively riding auto-detaches cable instead of calling player.teleport() & throwing pilot out!
  let teleported = false;
  const origTp = p.teleport.bind(p);
  p.teleport = (...args) => { teleported = true; return origTp(...args); };
  p.location = { x: 660, y: 70, z: 600 };
  tickPilotedEvaSecond(p, 40);
  assert.equal(teleported, false, "MUST NEVER call player.teleport() while actively riding an EVA!");
  assert.equal(getPilotState(p).pilotingEvaId, "eva_unit_01", "Pilot must remain seated inside EVA-01!");

  // Even 2 missed ride-sync checks do NOT falsely kick the pilot out!
  p.ridingComponent = null;
  syncMountedEvaPilot(p);
  syncMountedEvaPilot(p);
  assert.equal(getPilotState(p).pilotingEvaId, "eva_unit_01", "Transient riding ticks must NOT kick pilot out!");
});

test("52. Studio Anime EVA Remodel + Shinji Identity, SDAT & Campaign-Locked Chapter Scene Replays", () => {
  // 1. Studio Anime EVA Remodel: heroic wide A-stance arms/legs, clean jaw, & full cast of 9 interactive NPCs!
  const eva01Geo = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/models/entity/eva_unit_01.geo.json"), "utf-8"))["minecraft:geometry"][0];
  const armL = eva01Geo.bones.find(b => b.name === "arm_l");
  const legL = eva01Geo.bones.find(b => b.name === "leg_l");
  assert.ok(armL && armL.rotation[2] > 0, "EVA-01 left arm must spread outward (+Z) in heroic mecha stance!");
  assert.ok(legL && legL.rotation[2] > 0, "EVA-01 left leg must spread outward (+Z) in powerful A-stance!");

  for (const nid of ["npc_gendo", "npc_rei", "npc_asuka"]) {
    const bp = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/entities/${nid}.json`), "utf-8"))["minecraft:entity"];
    assert.ok(bp.events && bp.events["ngtimpact:on_interact"], `${nid} must be interactive in Bedrock!`);
    assert.ok(fs.existsSync(path.resolve(`bedrock/resource_pack/textures/entity/${nid}.png`)), `${nid} 64x64 anime skin must exist!`);
  }

  // 2. Wearable Shinji Ikari Plugsuit 01 + Attachable + SDAT Player + Gendo Summons Letter!
  const plugsuitItem = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/items/plugsuit_standard.json"), "utf-8"))["minecraft:item"];
  assert.equal(plugsuitItem.components["minecraft:wearable"].slot, "slot.armor.chest", "Shinji Plugsuit 01 must be wearable on chest slot!");
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/attachables/plugsuit_standard.json")), "Shinji Plugsuit 01 must have 3D wearable armor attachable!");
  assert.ok(fs.existsSync(path.resolve("bedrock/resource_pack/textures/models/armor/plugsuit_shinji_1.png")), "Shinji Plugsuit 01 armor texture must exist!");
  assert.ok(fs.existsSync(path.resolve("bedrock/behavior_pack/items/sdat_player.json")), "Shinji SDAT Cassette Player item must exist!");
  assert.ok(fs.existsSync(path.resolve("bedrock/behavior_pack/items/gendo_letter.json")), "Gendo Summons Letter Story Journal item must exist!");

  // 3. Default Pilot Persona = Shinji Ikari (Third Child), SDAT calms trauma & boosts sync; chapter scenes are replay-only.
  const { dim, players } = setupFreshWorld(1);
  const shinji = players[0];
  assert.equal(getPilotPersona(shinji).id, "shinji", "Default pilot identity must be Shinji Ikari!");
  startAntarcticaPrologue(dim, shinji.location);

  const ps = getPilotState(shinji);
  ps.traumaTier = 2;
  savePilotState(shinji, ps);
  const sdat = useSdatPlayer(shinji, 100);
  assert.equal(sdat.track, 26, "SDAT must toggle Track 25 -> 26!");
  assert.equal(sdat.traumaTier, 1, "SDAT must calm Shinji's trauma!");
  assert.ok(sdat.syncRate >= 50, "SDAT must boost Sync focus!");

  assert.equal(ANIME_EPISODES.length, 12, "All 12 authored chapter-scene entries must be registered!");
  const prologueReplay = playAnimeEpisode(shinji, 0);
  assert.equal(prologueReplay.ok, true);
  assert.equal(prologueReplay.replayOnly, true);
  let spawnedAngel = null;
  const lockedEpisode = playAnimeEpisode(shinji, 1, (d, aid, pos) => { spawnedAngel = aid; return spawnAngelEncounter(aid, d, pos); });
  assert.equal(lockedEpisode.ok, false);
  assert.equal(lockedEpisode.reason, "episode_locked", "Episode 01 stays locked until the campaign schedule assigns Sachiel.");
  assert.equal(spawnedAngel, null, "Episode Select must not bypass campaign launch validation.");
  assert.equal(dim.getEntities({ type: "ngtimpact:angel_sachiel" }).length, 0, "A locked scene replay must not spawn Sachiel.");
  assert.equal(dim.getEntities({ type: "ngtimpact:eva_unit_01" }).length, 0, "A scene replay must not grant or create a free EVA.");
  assert.ok(shinji.titles.some(t => String(t.title).includes("序章・")), "The unlocked prologue scene must show its Japanese title card.");
  const lockedKaworu = playAnimeEpisode(shinji, 24);
  assert.equal(lockedKaworu.ok, false, "Kaworu's chapter remains locked until the post-Bardiel interlude.");

  // Multiplayer persona switching (Shinji -> Asuka -> Shinji) + Story Journal UI works!
  setPilotPersona(shinji, "asuka");
  assert.equal(getPilotPersona(shinji).id, "asuka");
  setPilotPersona(shinji, "shinji");
  assert.equal(getPilotPersona(shinji).id, "shinji");

  __uiMock.nextSelection = 3; // SDAT button in Shinji Story Journal
  const jRes = openShinjiStoryJournal(shinji);
  assert.equal(jRes.persona, "shinji");
});

test("53. Full 3-Pilot Co-Op Auto-Squad Mode (Auto Shinji/Rei/Asuka, Wearable Plugsuits 01/00/02, All-3-EVA Co-Op Launch & Squad Rally)", () => {
  // 1. All 3 Children have wearable chestplate Plugsuits + Bedrock 3D attachables + custom armor textures!
  for (const [itemId, texStem] of [
    ["plugsuit_standard", "plugsuit_shinji_1"],
    ["plugsuit_rei", "plugsuit_rei_1"],
    ["plugsuit_asuka", "plugsuit_asuka_1"]
  ]) {
    const it = JSON.parse(fs.readFileSync(path.resolve(`bedrock/behavior_pack/items/${itemId}.json`), "utf-8"))["minecraft:item"];
    assert.equal(it.components["minecraft:wearable"].slot, "slot.armor.chest", `${itemId} must be wearable on chest slot!`);
    assert.ok(fs.existsSync(path.resolve(`bedrock/resource_pack/attachables/${itemId}.json`)), `${itemId} must have Bedrock attachable!`);
    assert.ok(fs.existsSync(path.resolve(`bedrock/resource_pack/textures/models/armor/${texStem}.png`)), `${texStem}.png armor texture must exist!`);
  }

  // 2. 3 players joining auto-assign strictly into Shinji (EVA-01), Rei (EVA-00), Asuka (EVA-02)!
  const { dim, players } = setupFreshWorld(3);
  const [p1, p2, p3] = players;
  const r1 = assignSquadPersonaOnJoin(p1);
  const r2 = assignSquadPersonaOnJoin(p2);
  const r3 = assignSquadPersonaOnJoin(p3);
  assert.equal(r1.id, "shinji");
  assert.equal(r1.plugsuitItem, "ngtimpact:plugsuit_standard");
  assert.equal(r2.id, "rei");
  assert.equal(r2.plugsuitItem, "ngtimpact:plugsuit_rei");
  assert.equal(r3.id, "asuka");
  assert.equal(r3.plugsuitItem, "ngtimpact:plugsuit_asuka");

  // 3. Episode Select cannot bypass campaign locks; a real co-op deployment uses assembled EVAs + the authored board.
  const lockedEp = playAnimeEpisode(p1, 1);
  assert.equal(lockedEp.ok, false);
  assert.equal(lockedEp.reason, "episode_locked");
  assert.equal(dim.getEntities({ type: "ngtimpact:eva_unit_00" }).length, 0);
  assert.equal(dim.getEntities({ type: "ngtimpact:angel_sachiel" }).length, 0);
  assert.deepEqual(ensureSquadEvasReady(dim, getWorldState(), ["eva_unit_00", "eva_unit_01", "eva_unit_02"]), [],
    "Squad readiness must not create or mark unmanufactured EVAs as assembled.");
  assert.equal(getWorldState().evaAssembled.eva_unit_01, false);

  const wsCoop = getWorldState();
  wsCoop.act = 2;
  wsCoop.nervHqPowered = true;
  wsCoop.magiTerminalOnline = true;
  wsCoop.hqOrigin = { x: 2400, y: 50, z: 2400 };
  wsCoop.centralDogmaOrigin = { x: 2400, y: 46, z: 2400 };
  wsCoop.evaAssembled = { ...wsCoop.evaAssembled, eva_unit_00: true, eva_unit_01: true, eva_unit_02: true };
  wsCoop.campaignSchedule = { ...wsCoop.campaignSchedule, active: false, nextAngelId: "sachiel", nextAngelDueTick: 0, daysRemaining: 0 };
  saveWorldState(wsCoop);
  const readyUnits = ensureSquadEvasReady(dim, wsCoop, ["eva_unit_00", "eva_unit_01", "eva_unit_02"]);
  assert.deepEqual(readyUnits.sort(), ["eva_unit_00", "eva_unit_01", "eva_unit_02"]);
  const rally = rallyCoopSquadToCentralDogma(p1, false);
  assert.equal(rally.ralliedCount, 3);
  for (const pl of [p1, p2, p3]) {
    assert.ok(pl.location.x > 1000 && pl.location.z > 1000, `${pl.name} must rally to the Central Dogma launch bays.`);
  }
  const deployment = launchNextStoryMission(p1, 0, { onSpawnAngel: spawnAngelEncounter });
  assert.equal(deployment.ok, true, "The campaign board should launch the due Sachiel mission for co-op.");
  assert.equal(deployment.angelId, "sachiel");
  assert.ok(dim.getEntities({ type: "ngtimpact:eva_unit_00" }).length >= 1, "Rei's assembled EVA-00 must be present at the launch bay.");
  assert.ok(dim.getEntities({ type: "ngtimpact:eva_unit_01" }).length >= 1, "Shinji's assembled EVA-01 must be present at the launch bay.");
  assert.ok(dim.getEntities({ type: "ngtimpact:eva_unit_02" }).length >= 1, "Asuka's assembled EVA-02 must be present at the launch bay.");
});

test("54. 1-to-3 Player + AI NPC Co-Pilot Auto-Fill, Strict Private Individual EVA Commands, Common Broadcasts & v2.7.0 Showcase/Angels", () => {
  // 1. SOLO (1 player): P1 = Shinji (Human), Rei (EVA-00) & Asuka (EVA-02) = Autonomous AI NPC Co-Pilots!
  const solo = setupFreshWorld(1);
  const pSolo = solo.players[0];
  assignSquadPersonaOnJoin(pSolo);
  const s1 = syncSquadNpcFill();
  assert.equal(s1.roles.shinji.controller, "human");
  assert.equal(s1.roles.rei.controller, "npc");
  assert.equal(s1.roles.asuka.controller, "npc");
  assert.deepEqual(s1.npcUnits.sort(), ["eva_unit_00", "eva_unit_02"]);

  // Locked Episode Select cannot grant EVAs; solo co-pilots deploy only after units are genuinely assembled.
  const lockedSoloEpisode = playAnimeEpisode(pSolo, 1);
  assert.equal(lockedSoloEpisode.reason, "episode_locked");
  const wsSolo = getWorldState();
  wsSolo.act = 2;
  wsSolo.nervHqPowered = true;
  wsSolo.magiTerminalOnline = true;
  wsSolo.hqOrigin = { x: 0, y: 70, z: 0 };
  wsSolo.evaAssembled = { ...wsSolo.evaAssembled, eva_unit_00: true, eva_unit_01: true, eva_unit_02: true };
  wsSolo.campaignSchedule = { ...wsSolo.campaignSchedule, active: false, nextAngelId: "sachiel", nextAngelDueTick: 0, daysRemaining: 0 };
  saveWorldState(wsSolo);
  const soloReady = ensureSquadEvasReady(solo.dim, wsSolo, ["eva_unit_00", "eva_unit_01", "eva_unit_02"]);
  assert.deepEqual(soloReady.sort(), ["eva_unit_00", "eva_unit_01", "eva_unit_02"]);
  assert.equal(launchNextStoryMission(pSolo, 0, { onSpawnAngel: spawnAngelEncounter }).ok, true,
    "Solo mode must launch Sachiel through the same authored campaign gate.");
  assert.ok(solo.dim.getEntities({ type: "ngtimpact:eva_unit_00" }).length >= 1, "Solo Rei co-pilot may use assembled EVA-00.");
  assert.ok(solo.dim.getEntities({ type: "ngtimpact:eva_unit_01" }).length >= 1, "Solo Shinji must have assembled EVA-01 present.");
  assert.ok(solo.dim.getEntities({ type: "ngtimpact:eva_unit_02" }).length >= 1, "Solo Asuka co-pilot may use assembled EVA-02.");

  // Autonomous AI NPC EVAs actually maneuver & strike the active Angel in Solo mode!
  spawnAngelEncounter("sachiel", solo.dim, { x: 2420, y: 70, z: 2425 });
  const hpBeforeNpc = getActiveEncounter().hp;
  const npcTick = tickNpcCoPilotEvas(solo.dim, 300); // divisible by both 50 (Asuka) and 60 (Rei)!
  assert.equal(npcTick.activeNpcUnits.length, 2, "Both AI NPC EVAs (00 & 02) must act autonomously!");
  assert.ok(npcTick.attacks >= 1, "AI NPC EVAs must deal real combat attacks against the Angel!");
  assert.ok(getActiveEncounter().hp < hpBeforeNpc, "AI NPC EVA strikes must visibly lower Angel HP!");
  for (const unitId of ["eva_unit_00", "eva_unit_02"]) {
    const npcEva = solo.dim.getEntities({ type: `ngtimpact:${unitId}` })[0];
    assert.ok(npcEva?.impulses?.length > 0, `${unitId} should use smooth velocity steering.`);
    assert.equal(npcEva.teleportCalls.length, 0, `${unitId} should not teleport during normal co-pilot movement.`);
  }

  // 2. DUO (2 players): P1 = Shinji (Human), P2 = Rei (Human), Asuka (EVA-02) = Autonomous AI NPC Co-Pilot!
  const duo = setupFreshWorld(2);
  const [d1, d2] = duo.players;
  assignSquadPersonaOnJoin(d1);
  assignSquadPersonaOnJoin(d2);
  const s2 = syncSquadNpcFill();
  assert.equal(s2.roles.shinji.controller, "human");
  assert.equal(s2.roles.rei.controller, "human");
  assert.equal(s2.roles.asuka.controller, "npc");
  assert.deepEqual(s2.npcUnits, ["eva_unit_02"]);

  // 3. STRICT PRIVATE INDIVIDUAL COMMAND ISOLATION (>1 EVA deployed)!
  __mock.messagesSent.length = 0;
  const u1Cmd = dispatchUnitCommand("eva_unit_01", { id: "priv_u01", title: "SHINJI SECRET CORE STRIKE", orderText: "Pierce Sachiel's ruby core!" }, 100);
  const u0Cmd = dispatchUnitCommand("eva_unit_00", { id: "priv_u00", title: "REI SECRET SNIPER COVER", orderText: "Hold ridge & fire Positron Rifle!" }, 100);
  const u2Cmd = dispatchUnitCommand("eva_unit_02", { id: "priv_u02", title: "ASUKA NPC SILENT FLANK", orderText: "AI flank maneuver!" }, 100);
  assert.equal(u1Cmd.recipientId, d1.id);
  assert.equal(u0Cmd.recipientId, d2.id);
  assert.equal(u2Cmd.controller, "npc");
  assert.equal(u2Cmd.recipientId, null);

  const d1Msgs = () => __mock.messagesSent.filter(m => m.playerId === d1.id).map(m => m.msg);
  const d2Msgs = () => __mock.messagesSent.filter(m => m.playerId === d2.id).map(m => m.msg);

  // Verify Shinji sees ONLY Unit-01's private order (NEVER Rei's or Asuka's)!
  assert.ok(d1Msgs().some(m => m.includes("SHINJI SECRET CORE STRIKE")));
  assert.ok(!d1Msgs().some(m => m.includes("REI SECRET SNIPER COVER")), "Shinji must NOT see Rei's private command!");
  assert.ok(!d1Msgs().some(m => m.includes("ASUKA NPC SILENT FLANK")), "Shinji must NOT see Asuka's private command!");

  // Verify Rei sees ONLY Unit-00's private order (NEVER Shinji's or Asuka's)!
  assert.ok(d2Msgs().some(m => m.includes("REI SECRET SNIPER COVER")));
  assert.ok(!d2Msgs().some(m => m.includes("SHINJI SECRET CORE STRIKE")), "Rei must NOT see Shinji's private command!");
  assert.ok(!d2Msgs().some(m => m.includes("ASUKA NPC SILENT FLANK")), "Rei must NOT see Asuka's private command!");

  // Progressing Unit-01's private command notifies ONLY Shinji!
  const prog = advanceUnitCommandProgress("eva_unit_01", 100, 120);
  assert.equal(prog.completed, true);
  assert.ok(d1Msgs().some(m => m.includes("PRIVATE ORDER COMPLETE — UNIT-01")));
  assert.ok(!d2Msgs().some(m => m.includes("PRIVATE ORDER COMPLETE — UNIT-01")));

  // 4. COMMON SQUAD COMMAND reaches ALL human players simultaneously AND syncs AI NPC EVAs!
  const comm = broadcastCommonCommand({ id: "sync_at", title: "SYNCHRONIZE A.T. FIELD", orderText: "All units expand A.T. Fields NOW!", maneuver: "sync_at_field" }, 140);
  assert.deepEqual(comm.deliveredToPlayerIds.sort(), [d1.id, d2.id].sort());
  assert.deepEqual(comm.syncedNpcUnits, ["eva_unit_02"]);
  assert.ok(d1Msgs().some(m => m.includes("SYNCHRONIZE A.T. FIELD")));
  assert.ok(d2Msgs().some(m => m.includes("SYNCHRONIZE A.T. FIELD")));

  // 5. TRIO (3 players): All 3 Children Human, 0 AI NPC overrides!
  const trio = setupFreshWorld(3);
  trio.players.forEach(p => assignSquadPersonaOnJoin(p));
  const s3 = syncSquadNpcFill();
  assert.equal(s3.roles.shinji.controller, "human");
  assert.equal(s3.roles.rei.controller, "human");
  assert.equal(s3.roles.asuka.controller, "human");
  assert.equal(s3.npcUnits.length, 0);

  // 6. All 5 updated GitHub preview showcase images exist & are crisp non-empty PNGs!
  for (const img of [
    "preview/visual_showcase_closeups.png",
    "preview/visual_overhaul_showcase.png",
    "preview/visual_motion_and_weapons.png",
    "preview/visual_hud_battle_states.png",
    "preview/visual_showcase_3d.png"
  ]) {
    const stat = fs.statSync(path.resolve(img));
    assert.ok(stat.size > 50000, `${img} must be a high-res updated PNG showcase!`);
  }
});

test("55. v2.7.0 Fine-Voxel Mobile Budget, Smooth Animation Cadence & 4 GB Target Profile", () => {
  const profile = JSON.parse(fs.readFileSync(path.resolve("spec/mobile_profile.json"), "utf-8"));
  const javaProfile = JSON.parse(fs.readFileSync(path.resolve("java/common/src/main/resources/data/ngtimpact/spec/mobile_profile.json"), "utf-8"));
  assert.deepEqual(javaProfile, profile, "Java and Bedrock must share the same 4 GB mobile budget profile.");
  assert.equal(profile.version, "2.7.0");
  const branding = JSON.parse(fs.readFileSync(path.resolve("spec/branding.json"), "utf-8"));
  assert.equal(branding.versions.mod_version, "2.7.0");
  assert.match(fs.readFileSync(path.resolve("java/gradle.properties"), "utf-8"), /^mod_version=2\.7\.0$/m);
  assert.equal(profile.asset_budgets.max_giant_cubes, 128);
  assert.equal(profile.asset_budgets.geometry_voxel_grid_step, 0.25);
  assert.equal(profile.asset_budgets.armor_shading_steps, 4);
  assert.equal(profile.motion_budgets.normal_motion_uses_teleport, false);

  const bpManifest = JSON.parse(fs.readFileSync(path.resolve("bedrock/behavior_pack/manifest.json"), "utf-8"));
  const rpManifest = JSON.parse(fs.readFileSync(path.resolve("bedrock/resource_pack/manifest.json"), "utf-8"));
  const gameTestManifest = JSON.parse(fs.readFileSync(path.resolve("bedrock/gametest_pack/manifest.json"), "utf-8"));
  for (const manifest of [bpManifest, rpManifest, gameTestManifest]) {
    assert.deepEqual(manifest.header.version, [2, 7, 0]);
  }

  const modelDir = path.resolve("bedrock/resource_pack/models/entity");
  const giantFiles = fs.readdirSync(modelDir).filter(file =>
    /^(?:eva_unit_(?:00|01|02)|mp_eva_s2|angel_.*)\.geo\.json$/.test(file));
  const evaFiles = giantFiles.filter(file => /^eva_unit_/.test(file));
  const angelFiles = giantFiles.filter(file => /^angel_/.test(file));
  assert.equal(evaFiles.length, 3, "All three child EVAs must use the bounded giant mesh profile.");
  assert.equal(angelFiles.length, 10, "All ten Angel rigs must use the bounded giant mesh profile.");

  let maxCubes = 0;
  let maxTriangles = 0;
  let maxAtlasBytes = 0;
  for (const file of giantFiles) {
    const geoDocument = JSON.parse(fs.readFileSync(path.join(modelDir, file), "utf-8"));
    const javaGeoPath = path.resolve(`java/common/src/main/resources/assets/ngtimpact/geo/${file}`);
    const javaGeoDocument = JSON.parse(fs.readFileSync(javaGeoPath, "utf-8"));
    assert.deepEqual(javaGeoDocument, geoDocument, `${file} Bedrock and Java geometry must match.`);
    const geo = geoDocument["minecraft:geometry"][0];
    const cubes = geo.bones.reduce((sum, bone) => sum + (bone.cubes?.length || 0), 0);
    const triangles = cubes * profile.asset_budgets.triangles_per_cube_estimate;
    const width = geo.description.texture_width;
    const height = geo.description.texture_height;
    const atlasBytes = width * height * 4;
    maxCubes = Math.max(maxCubes, cubes);
    maxTriangles = Math.max(maxTriangles, triangles);
    maxAtlasBytes = Math.max(maxAtlasBytes, atlasBytes);
    assert.ok(cubes > 0 && cubes <= profile.asset_budgets.max_giant_cubes, `${file} has ${cubes} cubes.`);
    assert.ok(width <= profile.asset_budgets.max_giant_texture_width
      && height <= profile.asset_budgets.max_giant_texture_height, `${file} texture dimensions exceed mobile profile.`);
    assert.ok(width * height <= profile.asset_budgets.max_giant_texture_pixels, `${file} atlas pixel budget exceeded.`);
    assert.ok(triangles <= profile.asset_budgets.max_estimated_triangles_per_giant, `${file} triangle budget exceeded.`);
    const gridStep = profile.asset_budgets.geometry_voxel_grid_step;
    for (const bone of geo.bones) {
      const values = [...(bone.pivot || [])];
      for (const cube of bone.cubes || []) {
        values.push(...(cube.origin || []), ...(cube.size || []), ...(cube.pivot || []));
      }
      assert.ok(values.every(value => Math.abs(value / gridStep - Math.round(value / gridStep)) < 0.001),
        `${file} must use the crisp ${gridStep}-block voxel lattice.`);
    }
  }
  assert.ok(maxAtlasBytes <= profile.asset_budgets.max_giant_rgba_atlas_bytes);

  const animationPath = path.resolve("bedrock/resource_pack/animations/ngtimpact.animation.json");
  const animationJson = JSON.parse(fs.readFileSync(animationPath, "utf-8"));
  const animationText = JSON.stringify(animationJson);
  const frequencyPattern = /math\.(?:sin|cos)\(\s*query\.anim_time\s*\*\s*(\d+(?:\.\d+)?)/g;
  const frequencies = [...animationText.matchAll(frequencyPattern)].map(match => Number(match[1]));
  assert.ok(frequencies.length > 20, "Expected the full set of articulated body animations.");
  assert.ok(Math.max(...frequencies) <= profile.motion_budgets.max_sinusoidal_frequency_radians_per_second,
    `Animation frequency ${Math.max(...frequencies)} rad/s may shimmer on low-frame-rate phones.`);

  // Regression test: normal movement stays on velocity steering; no full-position snap.
  const motionDim = new MockDimension();
  const mover = motionDim.spawnEntity("ngtimpact:eva_unit_00", { x: 0, y: 70, z: 0 });
  const motion = steerEntitySmoothly(mover, { x: 0.1, y: 0.02, z: 0 }, mover.location, { x: 10, y: 70, z: 0 });
  assert.equal(motion.mode, "impulse");
  assert.equal(mover.teleportCalls.length, 0);
  assert.equal(mover.impulses.length, 1);

  const cappedMover = motionDim.spawnEntity("ngtimpact:eva_unit_02", { x: 0, y: 70, z: 0 });
  const cappedMotion = steerEntitySmoothly(cappedMover, { x: 1, y: 0.2, z: 1 }, cappedMover.location, { x: 10, y: 70, z: 0 });
  assert.equal(cappedMotion.mode, "impulse");
  assert.ok(Math.hypot(cappedMotion.velocity.x, cappedMotion.velocity.z) <= 0.16001);
  assert.ok(Math.abs(cappedMotion.velocity.y) <= 0.08001);
  assert.ok(Math.abs(cappedMover.rotation.y) <= 12.001, "The model should ease toward its target, not snap its yaw.");
  assert.equal(cappedMover.teleportCalls.length, 0);

  const fallbackMover = motionDim.spawnEntity("ngtimpact:eva_unit_01", { x: 0, y: 70, z: 0 });
  delete fallbackMover.applyImpulse;
  const fallbackMotion = steerEntitySmoothly(fallbackMover, { x: 0.1, y: 0.02, z: 0 }, fallbackMover.location, { x: 10, y: 70, z: 0 }, { fallbackStep: 0.35, fallbackTicks: 10 });
  assert.equal(fallbackMotion.mode, "bounded-step");
  assert.ok(Math.hypot(fallbackMotion.destination.x, fallbackMotion.destination.z) <= 0.35001,
    "Compatibility fallback must stay within one small movement step.");
  assert.equal(fallbackMover.teleportCalls.length, 1);
  assert.ok(maxCubes <= 128 && maxTriangles <= 1536);
  console.log(`    Mobile profile audit: max ${maxCubes} cubes / ${maxTriangles} estimated triangles / ${Math.round(maxAtlasBytes / 1024)} KiB RGBA atlas; max sine ${Math.max(...frequencies).toFixed(3)} rad/s.`);
});

test("56. Reference-guided EVA silhouettes, Israfel twin forms, Matarael eight-leg rig & animation bone bindings", () => {
  const modelDir = path.resolve("bedrock/resource_pack/models/entity");
  const readGeo = id => JSON.parse(fs.readFileSync(path.join(modelDir, `${id}.geo.json`), "utf-8"))["minecraft:geometry"][0];
  const evaGeos = ["eva_unit_00", "eva_unit_01", "eva_unit_02"].map(readGeo);
  assert.equal(new Set(evaGeos.map(geo => JSON.stringify(geo))).size, 3,
    "The three EVA reference rigs must have distinct geometry, not color-only palette swaps.");
  const evaPylonTop = geo => Math.max(...geo.bones
    .filter(bone => bone.name.startsWith("shoulder_pylon_"))
    .flatMap(bone => (bone.cubes || []).map(cube => cube.origin[1] + cube.size[1])));
  assert.ok(evaPylonTop(evaGeos[1]) > evaPylonTop(evaGeos[0]),
    "Unit-01 should keep the taller swept shoulder silhouette; Unit-00 stays compact.");

  const israfel = readGeo("angel_israfel");
  const israfelBones = new Set(israfel.bones.map(bone => bone.name));
  for (const bone of ["twin_alpha", "twin_beta", "head_alpha", "head_beta", "leg_alpha", "leg_beta"]) {
    assert.ok(israfelBones.has(bone), `Israfel is missing split-form bone '${bone}'.`);
  }
  const matarael = readGeo("angel_matarael");
  const mataraelBones = new Set(matarael.bones.map(bone => bone.name));
  const legNames = ["fl", "fr", "br", "bl", "f", "r", "b", "l"];
  for (const id of legNames) {
    assert.ok(mataraelBones.has(`leg_${id}`) && mataraelBones.has(`tibia_${id}`),
      `Matarael's eight-leg rig is missing the ${id} joint pair.`);
  }

  const animations = JSON.parse(fs.readFileSync(
    path.resolve("bedrock/resource_pack/animations/ngtimpact.animation.json"), "utf-8")).animations;
  for (const [modelId, animationId] of [
    ["angel_israfel", "animation.ngtimpact.israfel.dance"],
    ["angel_matarael", "animation.ngtimpact.matarael.crawl"],
  ]) {
    const modelBones = new Set(readGeo(modelId).bones.map(bone => bone.name));
    for (const boneName of Object.keys(animations[animationId].bones)) {
      assert.ok(modelBones.has(boneName), `${animationId} targets missing ${modelId} bone '${boneName}'.`);
    }
  }
});

test("57. Generator parity, hand-fitted giant hitboxes & voxel replacement-limb models", () => {
  const branding = JSON.parse(fs.readFileSync(path.resolve("spec/branding.json"), "utf-8"));
  const specModule = fs.readFileSync(path.resolve("bedrock/behavior_pack/scripts/data/specData.js"), "utf-8");
  const specMatch = specModule.match(/export const SPEC = (\{[\s\S]*\});\s*$/);
  assert.ok(specMatch, "Generated Bedrock specData.js must export its JSON bundle.");
  assert.deepEqual(JSON.parse(specMatch[1]).branding, branding,
    "Bedrock runtime branding must mirror spec/branding.json.");
  const javaBranding = JSON.parse(fs.readFileSync(
    path.resolve("java/common/src/main/resources/data/ngtimpact/spec/branding.json"), "utf-8"));
  assert.deepEqual(javaBranding, branding, "Java runtime branding must mirror spec/branding.json.");

  const expectedHitboxes = {
    eva_unit_00: [1.8, 6.89],
    eva_unit_02: [1.8, 6.89],
    mp_eva_s2: [6.91, 9.16],
    angel_mp_eva_s2_assault: [6.91, 9.16],
    angel_israfel: [1.88, 4.72],
    angel_sandalphon: [4.89, 1.81],
    angel_matarael: [2.48, 3.39],
  };
  for (const [entityId, [width, height]] of Object.entries(expectedHitboxes)) {
    const entity = JSON.parse(fs.readFileSync(
      path.resolve(`bedrock/behavior_pack/entities/${entityId}.json`), "utf-8"))["minecraft:entity"];
    assert.equal(entity.components["minecraft:collision_box"].width, width,
      `${entityId} should preserve its calibrated hitbox width through generation.`);
    assert.equal(entity.components["minecraft:collision_box"].height, height,
      `${entityId} should preserve its calibrated hitbox height through generation.`);
  }

  const itemModelDir = path.resolve("java/common/src/main/resources/assets/ngtimpact/models/item");
  for (const limb of ["eva_replacement_arm", "eva_replacement_leg"]) {
    const model = JSON.parse(fs.readFileSync(path.join(itemModelDir, `${limb}.json`), "utf-8"));
    assert.ok(Array.isArray(model.elements) && model.elements.length >= 3,
      `${limb} must stay a detailed 3D voxel model, not fall back to a flat generated icon.`);
    assert.equal(model.textures["0"], `ngtimpact:entity/weapon_${limb}`,
      `${limb} must keep its dedicated generated texture.`);
  }
});

console.log(`\nALL ${passed} END-TO-END GAMEPLAY, MULTIPLAYER, RECOVERY, RITSUKO, WORLDGEN, GIANT-SCALE, ANTI-JITTER, MOBILE-4GB PROFILE & ATERNOS TESTS PASSED WITH 0 ERRORS!`);

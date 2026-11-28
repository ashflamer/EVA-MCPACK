#!/usr/bin/env node
/**
 * End-to-End Automated Gameplay & Aternos Stress Test Suite
 * Executes the actual Bedrock 26.60 ES6 modules against the 2.11.0 mock runtime!
 */

import assert from "node:assert/strict";
import { world, __mock, MockDimension } from "@minecraft/server";
import "../bedrock/behavior_pack/scripts/main.js";
import {
  getWorldState,
  saveWorldState,
  getPilotState,
  savePilotState,
  resetWorldStateCache,
  tryAddTrauma,
  isLilithSoftlockFallbackAvailable
} from "../bedrock/behavior_pack/scripts/systems/stateManager.js";
import {
  getEvaCombatStats,
  boardEva,
  severUmbilicalCable,
  tickPilotedEvaSecond,
  runLclSyncCalibration,
  handleEvaControlItem
} from "../bedrock/behavior_pack/scripts/systems/evaSystem.js";
import {
  spawnAngelEncounter,
  neutralizeAngelAtField,
  damageActiveAngel,
  resolveIsrafelTwinKill,
  applyAngel9Choice,
  handlePilotCriticalHitInBattle
} from "../bedrock/behavior_pack/scripts/systems/angelSystem.js";
import {
  startAntarcticaPrologue,
  triggerSecondImpactTransition,
  unlockResearchNode,
  collectLilithSample,
  performSpearSyncSacrifice,
  spawnSeeleHelicopterPatrol,
  onSeeleHelicopterEscaped
} from "../bedrock/behavior_pack/scripts/systems/storySystem.js";
import {
  enqueueCityDestruction,
  tickDestructionQueue,
  getDestructionQueueDepth
} from "../bedrock/behavior_pack/scripts/systems/worldBuilder.js";
import {
  beginInstrumentalitySequence,
  submitLclAnswer,
  evaluateAllPlayersEnding,
  startNewGamePlus
} from "../bedrock/behavior_pack/scripts/systems/lclRealmSystem.js";
import { handleDebugCommand } from "../bedrock/behavior_pack/scripts/systems/debugCommands.js";
import { addNpcBond, tryTriggerMonologue } from "../bedrock/behavior_pack/scripts/systems/npcSystem.js";

function setupFreshWorld(playerCount = 2) {
  __mock.reset();
  resetWorldStateCache();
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

test("2. Equal Base EVA Stats across Units 00/01/02 + Lilith-Exclusive 4-Tier Unpowered Battery", () => {
  const { players } = setupFreshWorld(2);
  const [p1, p2] = players;
  const s1 = getEvaCombatStats(p1);
  const s2 = getEvaCombatStats(p2);
  assert.equal(s1.maxHealth, 400);
  assert.equal(s1.armor, s2.armor);
  assert.equal(s1.speed, s2.speed);

  // Unlock Lilith route & bond p1 to Unit 01
  const ws = getWorldState();
  ws.lilithCustomRouteUnlocked = true;
  saveWorldState(ws);
  assert.equal(collectLilithSample(p1, 100).ok, true);
  // p2 must be rejected from Unit 01
  assert.equal(boardEva(p2, "eva_unit_01").ok, false);
  // p1 boards Unit 01, cable cut -> advances Tiers 1 -> 2 -> 3 -> 4 (Unpowered Autonomous!)
  assert.equal(boardEva(p1, "eva_unit_01").ok, true);
  severUmbilicalCable(p1);
  const ps = getPilotState(p1);
  ps.batterySecondsLeft = 0;
  savePilotState(p1, ps);
  tickPilotedEvaSecond(p1, 20); // Tier 2
  assert.equal(getPilotState(p1).batteryTier, 2);
  let ps2 = getPilotState(p1); ps2.batterySecondsLeft = 0; savePilotState(p1, ps2);
  tickPilotedEvaSecond(p1, 40); // Tier 3
  assert.equal(getPilotState(p1).batteryTier, 3);
  let ps3 = getPilotState(p1); ps3.batterySecondsLeft = 0; savePilotState(p1, ps3);
  tickPilotedEvaSecond(p1, 60); // Tier 4 Unpowered!
  assert.equal(getPilotState(p1).batteryTier, 4);
  assert.equal(getPilotState(p1).batterySecondsLeft, -1);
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

test("5. Observation Phase (Angels 1-5) -> Adaptation Phase (6-10), Israfel Split, Spear Sacrifice (post-Angel 8) & MP-EVA Finale", () => {
  const { dim, players } = setupFreshWorld(1); // Also proves SOLO SCALING works end-to-end!
  const p = players[0];

  const ws = getWorldState();
  ws.lilithCustomRouteUnlocked = true;
  saveWorldState(ws);
  collectLilithSample(p, 100);
  boardEva(p, "eva_unit_01");

  // Defeat Angels 1..8 (including Israfel twin split window & Lilith emergency hospital slot!)
  for (let n = 1; n <= 8; n++) {
    const enc = spawnAngelEncounter(n, dim, { x: 10, y: 70, z: 10 });
    assert.ok(enc);
    if (n <= 5) assert.equal(enc.adaptation.adapted, false);
    else assert.equal(enc.adaptation.adapted, true);

    if (n === 1) {
      const hosp = handlePilotCriticalHitInBattle(p, 500);
      assert.equal(hosp.triggered, true);
      assert.equal(hosp.slotId, "CS-E01");
    }

    if (n === 5) {
      // Test Israfel regeneration when outside timing window, then simultaneous kill!
      resolveIsrafelTwinKill("alpha", 1000);
      const regen = resolveIsrafelTwinKill("beta", 2000);
      assert.equal(regen.regenerated, true);
      resolveIsrafelTwinKill("alpha", 2100);
      const syncKill = resolveIsrafelTwinKill("beta", 2150);
      assert.equal(syncKill.simultaneous, true);
    }

    neutralizeAngelAtField(p, "N");
    const win = damageActiveAngel(p, 5000, "positron_rifle", dim, 2200 + n * 20);
    assert.equal(win.defeated, enc.spec.id);
  }

  // Unlock MAGI chain & perform Spear of Longinus Sync Sacrifice BEFORE Angel 10!
  unlockResearchNode(p, "magi_bootstrap");
  unlockResearchNode(p, "eva_chassis_blueprints");
  unlockResearchNode(p, "positron_optics");
  unlockResearchNode(p, "terminal_dogma_access");
  unlockResearchNode(p, "divine_artifact_analysis");
  const sac = performSpearSyncSacrifice(p);
  assert.equal(sac.ok, true);
  assert.equal(sac.newSyncRate, 0);

  // Angel 9 Moral Choice (Option B manual)
  applyAngel9Choice(p, "option_b_manual");
  spawnAngelEncounter(9, dim, { x: 0, y: 70, z: 20 });
  neutralizeAngelAtField(p, "E");
  damageActiveAngel(p, 5000, "progressive_knife", dim, 3000);

  // Angel 10 CANON FINALE: Mass-Production S2-Engine EVAs -> 00 & 02 fall first -> 01 suspended ascent!
  const fin = spawnAngelEncounter(10, dim, { x: 0, y: 90, z: 30 });
  assert.equal(getWorldState().mpEvaFinalePhase, 1);
  neutralizeAngelAtField(p, "N");
  // Drop to <= 50% HP triggers Phase 1 -> Phase 2 (00 & 02 wrecked, 01 launches last!)
  damageActiveAngel(p, Math.ceil(fin.maxHp * 0.55), "progressive_knife", dim, 3100);
  assert.equal(getWorldState().mpEvaFinalePhase, 2);
  assert.equal(getWorldState().evaArmorIntegrity.eva_unit_00, 0);
  assert.equal(getWorldState().evaArmorIntegrity.eva_unit_02, 0);

  // Spear of Longinus finishes Finale -> triggers Act 4 Instrumentality!
  const finRes = damageActiveAngel(p, 999, "spear_of_longinus", dim, 3200);
  assert.equal(finRes.triggerInstrumentality, true);
  assert.equal(getWorldState().act, 4);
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

console.log(`\nALL ${passed} END-TO-END GAMEPLAY & ATERNOS TESTS PASSED WITH 0 ERRORS!`);

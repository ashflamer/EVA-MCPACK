/**
 * Native Bedrock GameTest Verification Suite (@minecraft/server-gametest)
 * Usage in a flat test world or Docker BDS: /gametest runset ngtimpact
 */

import * as gametest from "@minecraft/server-gametest";

gametest.register("ngtimpact", "spawn_eva_units_equal_health", (test) => {
  const eva00 = test.spawn("ngtimpact:eva_unit_00", { x: 2, y: 2, z: 2 });
  const eva01 = test.spawn("ngtimpact:eva_unit_01", { x: 6, y: 2, z: 2 });
  const eva02 = test.spawn("ngtimpact:eva_unit_02", { x: 10, y: 2, z: 2 });

  const h0 = eva00.getComponent("minecraft:health")?.effectiveMax;
  const h1 = eva01.getComponent("minecraft:health")?.effectiveMax;
  const h2 = eva02.getComponent("minecraft:health")?.effectiveMax;

  test.assert(h0 === 400 && h1 === 400 && h2 === 400, `Expected identical 400 HP on all EVAs, got ${h0}/${h1}/${h2}`);
  test.succeed();
}).structureName("ngtimpact:empty_arena").tag("ngtimpact");

gametest.register("ngtimpact", "spawn_angels_and_mp_eva_finale", (test) => {
  const sachiel = test.spawn("ngtimpact:angel_sachiel", { x: 4, y: 2, z: 4 });
  const mpEva = test.spawn("ngtimpact:mp_eva_s2", { x: 8, y: 4, z: 4 });
  test.assert(sachiel.isValid(), "Sachiel entity failed to spawn");
  test.assert(mpEva.isValid(), "MP-EVA S2 entity failed to spawn");
  test.succeed();
}).structureName("ngtimpact:empty_arena").tag("ngtimpact");

gametest.register("ngtimpact", "blocks_magi_and_passable_lcl", (test) => {
  test.setBlockType("ngtimpact:magi_terminal", { x: 2, y: 2, z: 2 });
  test.setBlockType("ngtimpact:lcl_pool_block", { x: 3, y: 2, z: 2 });
  test.assertBlockPresent("ngtimpact:magi_terminal", { x: 2, y: 2, z: 2 }, true);
  test.assertBlockPresent("ngtimpact:lcl_pool_block", { x: 3, y: 2, z: 2 }, true);
  test.succeed();
}).structureName("ngtimpact:empty_arena").tag("ngtimpact");

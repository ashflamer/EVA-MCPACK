import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { Vec3 } from "vec3";
import { MinecraftSession } from "../src/session.js";

class FakeBot extends EventEmitter {
  constructor() {
    super();
    this.entity = { id: 1, position: new Vec3(0, 64, 0), type: "player", name: "EVAExplorer" };
    this.entities = {
      1: this.entity,
      2: { id: 2, position: new Vec3(2, 64, 0), type: "mob", name: "zombie" },
      3: { id: 3, position: new Vec3(2, 64, 1), type: "player", name: "OtherPilot" }
    };
    this.game = { dimension: "overworld", gameMode: "survival" };
    this.inventory = { items: () => [{ name: "bread", count: 3, slot: 36 }] };
    this.health = 20;
    this.food = 18;
    this.time = { timeOfDay: 6000 };
    this.controls = new Set();
    this.pathfinder = {
      setMovements: () => {},
      setGoal: () => {},
      goto: () => Promise.resolve()
    };
    this.heldItem = { name: "stone", count: 4 };
  }

  loadPlugin() {}
  clearControlStates() { this.controls.clear(); }
  setControlState(control, value) { value ? this.controls.add(control) : this.controls.delete(control); }
  async look() {}
  chat(message) { this.lastChat = message; }
  async attack(entity) { this.lastAttack = entity; }
  blockAt(position) { return { name: "stone", position, boundingBox: "block" }; }
  async dig(block) { this.lastDig = block; }
  async placeBlock(block, face) { this.lastPlace = { block, face }; }
  quit(reason) { this.emit("end", reason); }
}

function makeSession({ worldEdits = false } = {}) {
  let fakeBot;
  const session = new MinecraftSession({
    createBot: () => {
      fakeBot = new FakeBot();
      setImmediate(() => fakeBot.emit("spawn"));
      return fakeBot;
    },
    createMovements: () => ({ canDig: false, allow1by1towers: false }),
    env: { MINECRAFT_ALLOW_WORLD_EDITS: worldEdits ? "true" : "false" }
  });
  return { session, get bot() { return fakeBot; } };
}

async function connect(session) {
  await session.connect({
    host: "localhost",
    port: 25565,
    username: "EVAExplorer",
    auth: "offline",
    timeoutMs: 1000
  });
}

test("synchronous connection setup failure restores disconnected state", async () => {
  const session = new MinecraftSession({
    createBot: () => { throw new Error("unsupported protocol"); },
    env: {}
  });
  await assert.rejects(session.connect({
    host: "localhost",
    port: 25565,
    username: "EVAExplorer",
    auth: "offline",
    timeoutMs: 1000
  }), /unsupported protocol/);
  assert.equal(session.status, "disconnected");
  assert.equal(session.bot, null);
});

test("session observes status and inventory after spawn", async () => {
  const { session } = makeSession();
  await connect(session);
  const state = session.observe();
  assert.equal(state.connected, true);
  assert.equal(state.dimension, "overworld");
  assert.deepEqual(state.inventory[0], { name: "bread", count: 3, slot: 36 });
  assert.equal(state.nearbyEntities.find(entity => entity.id === 2).name, "zombie");
  await session.disconnect();
});

test("movement controls are always released after a bounded move", async () => {
  const fixture = makeSession();
  const { session } = fixture;
  await connect(session);
  const bot = fixture.bot;
  const moving = session.move(["forward", "jump"], 10);
  assert.deepEqual([...bot.controls].sort(), ["forward", "jump"]);
  await moving;
  assert.equal(bot.controls.size, 0);
  await session.disconnect();
});

test("combat allows listed hostile mobs but blocks players and unknown entities", async () => {
  const { session } = makeSession();
  await connect(session);
  assert.deepEqual(await session.attack(2), { attackedEntityId: 2, target: "zombie" });
  await assert.rejects(session.attack(3), /Attacking players is disabled/);
  await assert.rejects(session.attack(999), /not currently loaded/);
  await session.disconnect();
});

test("world edits require explicit local opt-in", async () => {
  const denied = makeSession();
  await connect(denied.session);
  await assert.rejects(denied.session.dig(1, 64, 0), /World edits are disabled/);
  await denied.session.disconnect();

  const allowed = makeSession({ worldEdits: true });
  await connect(allowed.session);
  const result = await allowed.session.dig(1, 64, 0);
  assert.equal(result.dug, true);
  await allowed.session.disconnect();
});

test("chat rejects command injection and multiline messages", async () => {
  const { session } = makeSession();
  await connect(session);
  assert.deepEqual(session.chat("Hello from EVAExplorer"), { sent: true, message: "Hello from EVAExplorer" });
  assert.throws(() => session.chat("/op EVAExplorer"), /Slash commands are disabled/);
  assert.throws(() => session.chat("one\ntwo"), /single line/);
  await session.disconnect();
});

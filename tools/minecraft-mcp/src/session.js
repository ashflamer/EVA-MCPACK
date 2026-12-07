import mineflayer from "mineflayer";
import pathfinderPackage from "mineflayer-pathfinder";
import { Vec3 } from "vec3";

const { pathfinder, Movements, goals } = pathfinderPackage;
const HOSTILE_MOBS = new Set([
  "blaze", "bogged", "breeze", "cave_spider", "creeper", "drowned", "elder_guardian", "zombie",
  "endermite", "enderman", "evoker", "ghast", "guardian", "hoglin", "husk", "magma_cube",
  "phantom", "piglin_brute", "pillager", "ravager", "shulker", "silverfish", "skeleton",
  "slime", "spider", "stray", "vex", "vindicator", "warden", "witch", "wither_skeleton",
  "zoglin"
]);

const BLOCKED_DIG_TARGETS = new Set(["air", "bedrock", "barrier", "end_portal", "end_portal_frame"]);
const FACE_VECTORS = Object.freeze({
  up: new Vec3(0, 1, 0),
  down: new Vec3(0, -1, 0),
  north: new Vec3(0, 0, -1),
  south: new Vec3(0, 0, 1),
  east: new Vec3(1, 0, 0),
  west: new Vec3(-1, 0, 0)
});

const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const round = value => Number(Number(value).toFixed(2));

function waitForSpawn(bot, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      bot.removeListener("spawn", onSpawn);
      bot.removeListener("error", onError);
      bot.removeListener("end", onEnd);
      callback(value);
    };
    const onSpawn = () => finish(resolve);
    const onError = error => finish(reject, error);
    const onEnd = reason => finish(reject, new Error(`Connection ended before spawn${reason ? `: ${reason}` : "."}`));
    const timer = setTimeout(() => finish(reject, new Error(`Timed out waiting for Minecraft spawn after ${timeoutMs} ms.`)), timeoutMs);
    bot.once("spawn", onSpawn);
    bot.once("error", onError);
    bot.once("end", onEnd);
  });
}

export class MinecraftSession {
  constructor({
    createBot = mineflayer.createBot,
    loadPathfinderPlugin = pathfinder,
    createMovements = bot => new Movements(bot),
    env = process.env
  } = {}) {
    this.createBot = createBot;
    this.loadPathfinderPlugin = loadPathfinderPlugin;
    this.createMovements = createMovements;
    this.env = env;
    this.bot = null;
    this.status = "disconnected";
    this.host = null;
    this.port = null;
    this.lastError = null;
  }

  async connect({ host, port, username, auth, version, timeoutMs }) {
    if (this.bot) throw new Error("A Minecraft bot session is already active. Disconnect it before reconnecting.");
    this.status = "connecting";
    this.host = host;
    this.port = port;
    this.lastError = null;

    const options = { host, port, username, auth };
    if (version) options.version = version;
    let bot;
    try {
      bot = this.createBot(options);
    } catch (error) {
      this.status = "disconnected";
      this.host = null;
      this.port = null;
      this.lastError = String(error?.message || error).slice(0, 300);
      throw error;
    }
    this.bot = bot;
    bot.on("error", error => {
      this.lastError = String(error?.message || error).slice(0, 300);
    });
    bot.once("end", () => {
      if (this.bot === bot) {
        this.bot = null;
        this.status = "disconnected";
      }
    });

    try {
      bot.loadPlugin(this.loadPathfinderPlugin);
      await waitForSpawn(bot, timeoutMs);
      const movements = this.createMovements(bot);
      movements.canDig = false;
      movements.allow1by1towers = false;
      bot.pathfinder.setMovements(movements);
      this.status = "connected";
      return this.observe(16);
    } catch (error) {
      try { bot.quit("MCP connection failed"); } catch {}
      if (this.bot === bot) this.bot = null;
      this.status = "disconnected";
      throw error;
    }
  }

  requireBot() {
    if (!this.bot || this.status !== "connected" || !this.bot.entity) {
      throw new Error("No spawned Minecraft bot is connected. Call minecraft_connect first.");
    }
    return this.bot;
  }

  observe(radius = 16) {
    const bot = this.requireBot();
    const position = bot.entity.position;
    const nearbyEntities = Object.values(bot.entities || {})
      .filter(entity => entity.id !== bot.entity.id && entity.position && position.distanceTo(entity.position) <= radius)
      .sort((a, b) => position.distanceTo(a.position) - position.distanceTo(b.position))
      .slice(0, 32)
      .map(entity => ({
        id: entity.id,
        name: entity.name || "unknown",
        type: entity.type || "unknown",
        position: { x: round(entity.position.x), y: round(entity.position.y), z: round(entity.position.z) },
        distance: round(position.distanceTo(entity.position))
      }));

    return {
      connected: true,
      status: this.status,
      username: bot.username,
      host: this.host,
      port: this.port,
      dimension: bot.game?.dimension || "unknown",
      gameMode: bot.game?.gameMode ?? null,
      position: { x: round(position.x), y: round(position.y), z: round(position.z) },
      health: bot.health ?? null,
      food: bot.food ?? null,
      oxygen: bot.oxygenLevel ?? null,
      experienceLevel: bot.experience?.level ?? null,
      timeOfDay: bot.time?.timeOfDay ?? null,
      heldItem: bot.heldItem ? { name: bot.heldItem.name, count: bot.heldItem.count } : null,
      inventory: (bot.inventory?.items?.() || []).map(item => ({ name: item.name, count: item.count, slot: item.slot })),
      nearbyEntities
    };
  }

  async move(controls, durationMs) {
    const bot = this.requireBot();
    const controlSet = new Set(controls);
    if ((controlSet.has("forward") && controlSet.has("back")) || (controlSet.has("left") && controlSet.has("right"))) {
      throw new Error("Opposing movement controls cannot be active at the same time.");
    }
    bot.pathfinder?.setGoal(null);
    bot.clearControlStates();
    try {
      for (const control of controlSet) bot.setControlState(control, true);
      await sleep(durationMs);
    } finally {
      bot.clearControlStates();
    }
    return this.observe(12);
  }

  async look(yawDegrees, pitchDegrees) {
    const bot = this.requireBot();
    await bot.look(yawDegrees * Math.PI / 180, pitchDegrees * Math.PI / 180, true);
    return {
      yawDegrees,
      pitchDegrees,
      position: { x: round(bot.entity.position.x), y: round(bot.entity.position.y), z: round(bot.entity.position.z) }
    };
  }

  async goTo(x, y, z, timeoutMs) {
    const bot = this.requireBot();
    const destination = new Vec3(x, y, z);
    if (bot.entity.position.distanceTo(destination) > 128) {
      throw new Error("Destination is more than 128 blocks away; choose a nearer waypoint.");
    }
    let timeout;
    try {
      const reached = bot.pathfinder.goto(new goals.GoalNear(x, y, z, 1));
      await Promise.race([
        reached,
        new Promise((_, reject) => {
          timeout = setTimeout(() => {
            bot.pathfinder.setGoal(null);
            reject(new Error(`Navigation timed out after ${timeoutMs} ms.`));
          }, timeoutMs);
        })
      ]);
    } finally {
      clearTimeout(timeout);
    }
    return this.observe(16);
  }

  chat(message) {
    const bot = this.requireBot();
    if (message.startsWith("/")) throw new Error("Slash commands are disabled; this bridge only sends ordinary chat.");
    if (/[\r\n\u0000-\u001f]/.test(message)) throw new Error("Chat must be a single line of printable text.");
    bot.chat(message);
    return { sent: true, message };
  }

  async attack(entityId) {
    const bot = this.requireBot();
    const target = bot.entities?.[entityId];
    if (!target || !target.position) throw new Error("Target entity is not currently loaded; observe the area and choose a visible entity ID.");
    if (target.type === "player") throw new Error("Attacking players is disabled by this MCP server.");
    if (!HOSTILE_MOBS.has(target.name)) throw new Error(`Target '${target.name || "unknown"}' is not on the safe hostile-mob allowlist.`);
    if (bot.entity.position.distanceTo(target.position) > 4.5) throw new Error("Target is farther than 4.5 blocks; move closer first.");
    await bot.attack(target);
    return { attackedEntityId: target.id, target: target.name };
  }

  async dig(x, y, z) {
    this.requireWorldEdits();
    const bot = this.requireBot();
    const block = bot.blockAt(new Vec3(x, y, z));
    if (!block || BLOCKED_DIG_TARGETS.has(block.name) || block.boundingBox === "empty") {
      throw new Error("That block is absent, non-solid, or protected by the bridge.");
    }
    if (bot.entity.position.distanceTo(block.position) > 5) throw new Error("Block is more than 5 blocks away.");
    await bot.dig(block);
    return { dug: true, block: block.name, position: { x, y, z } };
  }

  async place(x, y, z, face) {
    this.requireWorldEdits();
    const bot = this.requireBot();
    const referenceBlock = bot.blockAt(new Vec3(x, y, z));
    const faceVector = FACE_VECTORS[face];
    if (!referenceBlock || referenceBlock.boundingBox === "empty" || !faceVector) {
      throw new Error("Choose a solid reference block and a valid face.");
    }
    if (bot.entity.position.distanceTo(referenceBlock.position) > 5) throw new Error("Reference block is more than 5 blocks away.");
    if (!bot.heldItem) throw new Error("Hold a placeable block before placing.");
    await bot.placeBlock(referenceBlock, faceVector);
    return { placed: true, heldItem: bot.heldItem?.name || "block", adjacentTo: { x, y, z }, face };
  }

  requireWorldEdits() {
    if (this.env.MINECRAFT_ALLOW_WORLD_EDITS !== "true") {
      throw new Error("World edits are disabled. Set MINECRAFT_ALLOW_WORLD_EDITS=true in the MCP host environment to enable digging and placing.");
    }
  }

  stop() {
    const bot = this.requireBot();
    bot.pathfinder?.setGoal(null);
    bot.clearControlStates();
    try { bot.deactivateItem?.(); } catch {}
    const position = bot.entity.position;
    return { stopped: true, position: { x: round(position.x), y: round(position.y), z: round(position.z) } };
  }

  async disconnect() {
    const bot = this.bot;
    this.bot = null;
    this.status = "disconnected";
    this.host = null;
    this.port = null;
    if (bot) {
      try { bot.pathfinder?.setGoal(null); } catch {}
      try { bot.clearControlStates(); } catch {}
      try { bot.quit("MCP client requested disconnect"); } catch {}
    }
    return { disconnected: Boolean(bot) };
  }
}

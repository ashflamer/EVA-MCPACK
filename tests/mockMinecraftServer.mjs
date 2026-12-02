// In-memory mock of @minecraft/server 2.11.0 for deterministic automated end-to-end tests.

const worldProps = new Map();
const mockPlayers = [];
const mockBlocks = new Map();
const soundsPlayed = [];
const messagesSent = [];
const fadesTriggered = [];

function blockKey(loc) {
  return `${Math.floor(loc.x)},${Math.floor(loc.y)},${Math.floor(loc.z)}`;
}

export class MockDimension {
  constructor(id = "minecraft:overworld") {
    this.id = id;
    this.spawnedEntities = [];
  }
  getBlock(loc) {
    const k = blockKey(loc);
    const typeId = mockBlocks.get(k) ?? "ngtimpact:nerv_plating";
    return {
      location: loc,
      typeId,
      setType(newType) {
        mockBlocks.set(k, newType);
      }
    };
  }
  spawnEntity(typeId, loc) {
    const e = {
      typeId,
      location: { ...(loc || { x: 0, y: 70, z: 0 }) },
      removed: false,
      triggeredEvents: [],
      teleportCalls: [],
      impulses: [],
      velocity: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0 },
      triggerEvent: (ev) => { e.triggeredEvents.push(ev); },
      teleport: (newLoc, opts = {}) => {
        e.teleportCalls.push({ location: { ...newLoc }, options: opts });
        e.location = { ...newLoc };
      },
      clearVelocity: () => { e.velocity = { x: 0, y: 0, z: 0 }; },
      applyImpulse: (impulse) => {
        e.impulses.push({ ...impulse });
        e.velocity = { ...impulse };
        // Deterministic displacement projection for tests exercising server-side impulse steering.
        e.location = {
          x: e.location.x + impulse.x * 20,
          y: e.location.y + impulse.y * 20,
          z: e.location.z + impulse.z * 20
        };
      },
      getRotation: () => ({ ...e.rotation }),
      setRotation: (rotation) => { e.rotation = { ...rotation }; },
      remove: () => {
        e.removed = true;
        const idx = this.spawnedEntities.indexOf(e);
        if (idx >= 0) this.spawnedEntities.splice(idx, 1);
      }
    };
    this.spawnedEntities.push(e);
    world.afterEvents.entitySpawn.fire({ entity: e });
    return e;
  }
  getEntities(opts = null) {
    let list = [...this.spawnedEntities];
    if (!opts) return list;
    if (opts.type) list = list.filter(e => e.typeId === opts.type);
    if (Array.isArray(opts.excludeTypes)) {
      list = list.filter(e => !opts.excludeTypes.includes(e.typeId));
    }
    if (opts.location && typeof opts.maxDistance === "number") {
      list = list.filter(e => {
        const l = e.location || { x: 0, y: 0, z: 0 };
        const d = Math.hypot(l.x - opts.location.x, l.y - opts.location.y, l.z - opts.location.z);
        return d <= opts.maxDistance;
      });
    }
    return list;
  }
}

export class MockPlayer {
  constructor(id, name, dim) {
    this.id = id;
    this.name = name;
    this.dimension = dim;
    this.location = { x: 0, y: 70, z: 0 };
    this.props = new Map();
    this.effects = [];
    this.actionBars = [];
    this.titles = [];
    this.commands = [];
    this.onScreenDisplay = {
      setActionBar: (txt) => this.actionBars.push(txt),
      setTitle: (title, opts) => this.titles.push({ title, opts })
    };
    this.cameraPreset = null;
    this.viewDirection = { x: 0, y: 0, z: 1 };
    this.camera = {
      fade: (cfg) => fadesTriggered.push({ playerId: this.id, cfg }),
      setCamera: (preset) => { this.cameraPreset = preset; },
      clear: () => { this.cameraPreset = null; }
    };
  }
  getViewDirection() { return this.viewDirection; }
  teleport(newLoc) { this.location = { ...newLoc }; }
  getDynamicProperty(k) { return this.props.get(k); }
  setDynamicProperty(k, v) { this.props.set(k, v); }
  sendMessage(msg) { messagesSent.push({ playerId: this.id, msg }); }
  playSound(soundId, opts) { soundsPlayed.push({ playerId: this.id, soundId, opts }); }
  addEffect(effect, dur, opts) { this.effects.push({ effect, dur, opts }); }
  removeEffect(effect) { this.effects = this.effects.filter(e => e.effect !== effect); }
  getComponent(id) {
    if (id === "minecraft:riding") return this.ridingComponent || null;
    if (id === "minecraft:inventory") return this.inventoryComponent || null;
    if (id === "minecraft:equippable") return this.equippableComponent || null;
    return null;
  }
  runCommand(cmd) { this.commands.push(cmd); }
}

function makeEvent() {
  const subs = [];
  return {
    subscribe(fn) { subs.push(fn); },
    fire(ev) { for (const fn of subs) fn(ev); }
  };
}

export const world = {
  getDynamicProperty: (k) => worldProps.get(k),
  setDynamicProperty: (k, v) => worldProps.set(k, v),
  getAllPlayers: () => mockPlayers,
  afterEvents: {
    playerSpawn: makeEvent(),
    playerLeave: makeEvent(),
    itemUse: makeEvent(),
    entitySpawn: makeEvent(),
    playerInteractWithBlock: makeEvent(),
    playerInteractWithEntity: makeEvent(),
    playerPlaceBlock: makeEvent()
  },
  beforeEvents: {
    chatSend: makeEvent()
  }
};

export class ItemStack {
  constructor(typeId, amount = 1) {
    this.typeId = typeId;
    this.amount = amount;
  }
}

export const CommandPermissionLevel = { Any: 0, GameDirectors: 1, Admin: 2, Host: 3, Owner: 4 };
export const CustomCommandParamType = { Boolean: "Boolean", Integer: "Integer", Float: "Float", String: "String", Enum: "Enum" };
export const CustomCommandStatus = { Success: 0, Failure: 1 };

const registeredCustomCommands = [];

export const system = {
  run: (fn) => fn(),
  runTimeout: (fn) => fn(),
  runInterval: () => 1,
  beforeEvents: {
    startup: {
      subscribe(fn) {
        fn({
          customCommandRegistry: {
            registerCommand(def, cb) {
              registeredCustomCommands.push({ def, cb });
            }
          }
        });
      }
    }
  }
};

export const __mock = {
  reset() {
    worldProps.clear();
    mockPlayers.length = 0;
    mockBlocks.clear();
    soundsPlayed.length = 0;
    messagesSent.length = 0;
    fadesTriggered.length = 0;
  },
  addPlayer(id, name, dim) {
    const p = new MockPlayer(id, name, dim);
    p.inventoryItems = [];
    p.inventoryComponent = { container: { addItem: (item) => p.inventoryItems.push(item) } };
    mockPlayers.push(p);
    return p;
  },
  removePlayer(id) {
    const idx = mockPlayers.findIndex(p => p.id === id);
    if (idx >= 0) return mockPlayers.splice(idx, 1)[0];
    return null;
  },
  reattachPlayer(player) {
    if (!mockPlayers.some(p => p.id === player.id)) mockPlayers.push(player);
    return player;
  },
  soundsPlayed,
  messagesSent,
  fadesTriggered,
  registeredCustomCommands
};

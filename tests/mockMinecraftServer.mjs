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
    const e = { typeId, location: loc };
    this.spawnedEntities.push(e);
    return e;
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
    this.camera = {
      fade: (cfg) => fadesTriggered.push({ playerId: this.id, cfg })
    };
  }
  getDynamicProperty(k) { return this.props.get(k); }
  setDynamicProperty(k, v) { this.props.set(k, v); }
  sendMessage(msg) { messagesSent.push({ playerId: this.id, msg }); }
  playSound(soundId, opts) { soundsPlayed.push({ playerId: this.id, soundId, opts }); }
  addEffect(effect, dur, opts) { this.effects.push({ effect, dur, opts }); }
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
    itemUse: makeEvent(),
    playerInteractWithBlock: makeEvent(),
    playerInteractWithEntity: makeEvent(),
    playerPlaceBlock: makeEvent()
  },
  beforeEvents: {
    chatSend: makeEvent()
  }
};

export const system = {
  run: (fn) => fn(),
  runTimeout: (fn) => fn(),
  runInterval: () => 1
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
    mockPlayers.push(p);
    return p;
  },
  soundsPlayed,
  messagesSent,
  fadesTriggered
};

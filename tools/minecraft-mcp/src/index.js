#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { isHostAllowed, normalizeHost, parseAllowedHosts } from "./host-policy.js";
import { MinecraftSession } from "./session.js";
import { assertSupportedJavaVersion, LATEST_SUPPORTED_JAVA_VERSION, SUPPORTED_JAVA_VERSIONS } from "./version-support.js";

const server = new McpServer({
  name: "eva-minecraft-java-player",
  version: "0.1.0"
});
const session = new MinecraftSession();

function jsonResult(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function errorResult(error) {
  const message = String(error?.message || error || "Unknown Minecraft MCP error").slice(0, 500);
  return { isError: true, content: [{ type: "text", text: message }] };
}

function tool(handler) {
  return async args => {
    try {
      return jsonResult(await handler(args));
    } catch (error) {
      return errorResult(error);
    }
  };
}

server.registerTool("minecraft_connect", {
  title: "Connect Minecraft Java bot",
  description: "Connect one Mineflayer player to an explicitly allowlisted Java Edition server. Defaults to loopback only; Microsoft authentication stays on the local machine.",
  inputSchema: {
    host: z.string().min(1).max(253).default("127.0.0.1"),
    port: z.number().int().min(1).max(65535).default(25565),
    username: z.string().regex(/^[A-Za-z0-9_]{3,16}$/).default("EVAExplorer"),
    auth: z.enum(["offline", "microsoft"]).default("offline"),
    version: z.string().min(1).max(32).optional(),
    timeoutMs: z.number().int().min(5000).max(60000).default(30000)
  }
}, tool(async ({ host, port, username, auth, version, timeoutMs }) => {
  const allowlist = parseAllowedHosts(process.env.MINECRAFT_ALLOWED_HOSTS);
  const normalizedHost = normalizeHost(host);
  if (!normalizedHost || !isHostAllowed(normalizedHost, allowlist)) {
    throw new Error(`Host '${host}' is not in MINECRAFT_ALLOWED_HOSTS. The default allowlist is localhost/loopback only.`);
  }
  if (version) assertSupportedJavaVersion(version);
  return session.connect({ host: normalizedHost, port, username, auth, version, timeoutMs });
}));

server.registerTool("minecraft_supported_versions", {
  title: "List Mineflayer Java versions",
  description: "Show Java protocol versions supported by the installed Mineflayer data, including the newest supported version.",
  inputSchema: {}
}, tool(() => ({ latestSupported: LATEST_SUPPORTED_JAVA_VERSION, versions: SUPPORTED_JAVA_VERSIONS })));

server.registerTool("minecraft_disconnect", {
  title: "Disconnect Minecraft bot",
  description: "Stop navigation and disconnect the current bot from its server.",
  inputSchema: {}
}, tool(() => session.disconnect()));

server.registerTool("minecraft_observe", {
  title: "Observe Minecraft world",
  description: "Read the bot's status, inventory, position, and nearby entities without changing the world.",
  inputSchema: { radius: z.number().min(4).max(32).default(16) }
}, tool(({ radius }) => session.observe(radius)));

server.registerTool("minecraft_move", {
  title: "Move Minecraft bot",
  description: "Apply a short set of movement controls, then release every key. One move is limited to 3 seconds.",
  inputSchema: {
    controls: z.array(z.enum(["forward", "back", "left", "right", "jump", "sprint", "sneak"])).max(7),
    durationMs: z.number().int().min(50).max(3000)
  }
}, tool(({ controls, durationMs }) => session.move(controls, durationMs)));

server.registerTool("minecraft_look", {
  title: "Look around Minecraft",
  description: "Set the bot's yaw and pitch in degrees.",
  inputSchema: {
    yawDegrees: z.number().min(-180).max(180),
    pitchDegrees: z.number().min(-90).max(90)
  }
}, tool(({ yawDegrees, pitchDegrees }) => session.look(yawDegrees, pitchDegrees)));

server.registerTool("minecraft_goto", {
  title: "Navigate to waypoint",
  description: "Pathfind to a nearby waypoint using non-destructive movement (pathfinding is configured not to dig or tower).",
  inputSchema: {
    x: z.number().int(),
    y: z.number().int(),
    z: z.number().int(),
    timeoutMs: z.number().int().min(1000).max(60000).default(20000)
  }
}, tool(({ x, y, z, timeoutMs }) => session.goTo(x, y, z, timeoutMs)));

server.registerTool("minecraft_chat", {
  title: "Send Minecraft chat",
  description: "Send one line of ordinary chat. Slash commands and control characters are blocked.",
  inputSchema: { message: z.string().min(1).max(256) }
}, tool(({ message }) => session.chat(message)));

server.registerTool("minecraft_attack_hostile", {
  title: "Attack nearby hostile mob",
  description: "Attack a visible, allowlisted hostile mob within 4.5 blocks. Player-vs-player attacks are disabled.",
  inputSchema: { entityId: z.number().int().positive() }
}, tool(({ entityId }) => session.attack(entityId)));

server.registerTool("minecraft_dig", {
  title: "Dig a block",
  description: "Dig one nearby block. Disabled unless MINECRAFT_ALLOW_WORLD_EDITS=true is set in the local MCP host environment.",
  inputSchema: { x: z.number().int(), y: z.number().int(), z: z.number().int() }
}, tool(({ x, y, z }) => session.dig(x, y, z)));

server.registerTool("minecraft_place", {
  title: "Place a block",
  description: "Place the held block against a nearby reference block. Disabled unless MINECRAFT_ALLOW_WORLD_EDITS=true is set locally.",
  inputSchema: {
    x: z.number().int(),
    y: z.number().int(),
    z: z.number().int(),
    face: z.enum(["up", "down", "north", "south", "east", "west"])
  }
}, tool(({ x, y, z, face }) => session.place(x, y, z, face)));

server.registerTool("minecraft_stop", {
  title: "Stop Minecraft bot actions",
  description: "Cancel pathfinding and release all movement controls immediately.",
  inputSchema: {}
}, tool(() => session.stop()));

async function main() {
  const transport = new StdioServerTransport();
  transport.onclose = () => { void session.disconnect(); };
  await server.connect(transport);
  const shutdown = async () => {
    await session.disconnect();
    await server.close();
  };
  process.once("SIGINT", () => { void shutdown().catch(error => process.stderr.write(`${error.message}\n`)); });
  process.once("SIGTERM", () => { void shutdown().catch(error => process.stderr.write(`${error.message}\n`)); });
}

main().catch(error => {
  process.stderr.write(`Minecraft MCP startup failed: ${String(error?.message || error)}\n`);
  process.exitCode = 1;
});

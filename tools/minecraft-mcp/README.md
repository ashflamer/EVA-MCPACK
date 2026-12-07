# Minecraft Java MCP player bridge

A local stdio **Model Context Protocol (MCP) server** that exposes a Mineflayer Java Edition bot as a controllable player. This is separate from the EVA add-on/mod and does not launch Minecraft by itself.

## Requirements

- Node.js 22 or newer
- A Java Edition server reachable from the machine running this MCP server
- An MCP-compatible host that can spawn stdio servers

## Setup

From this directory:

```bash
npm ci
npm test
```

Add the server to your MCP host configuration (use an absolute path):

```json
{
  "mcpServers": {
    "minecraft-java": {
      "command": "node",
      "args": ["/absolute/path/to/EVA-MCPACK/tools/minecraft-mcp/src/index.js"],
      "env": {
        "MINECRAFT_ALLOWED_HOSTS": "localhost,127.0.0.1",
        "MINECRAFT_ALLOW_WORLD_EDITS": "false"
      }
    }
  }
}
```

The server speaks MCP over stdio and deliberately writes no normal logs to stdout. It starts without connecting to a game; call `minecraft_connect` after the MCP host has launched it.

## Connection and safety

- The default host allowlist is loopback only (`localhost`, `127.0.0.1`, `::1`). For a remote server, add its exact hostname/IP to `MINECRAFT_ALLOWED_HOSTS` in the local MCP host config. Wildcards are rejected.
- `minecraft_connect` defaults to offline authentication for local/offline servers. Use the `microsoft` auth option only for a server that requires Microsoft authentication; Mineflayer handles its local authentication flow. **Do not paste account credentials or tokens into chat.**
- Digging and placing are disabled unless `MINECRAFT_ALLOW_WORLD_EDITS=true` is explicitly set in the MCP process environment.
- Slash commands are blocked; chat is limited to a single line. Attacking players is blocked, and combat only targets a small allowlist of common hostile mobs.
- Movement calls are time-bounded; pathfinding is configured not to dig or tower automatically. The bot can still be harmed or affect the world through ordinary gameplay, so connect only to a server where you have permission to use a bot.

## Tools

- `minecraft_supported_versions` — protocol support in the installed Mineflayer data
- `minecraft_connect` / `minecraft_disconnect`
- `minecraft_observe` — health, food, inventory, location, and nearby entities
- `minecraft_move`, `minecraft_look`, `minecraft_goto`, `minecraft_stop`
- `minecraft_chat`
- `minecraft_attack_hostile`
- `minecraft_dig` / `minecraft_place` (explicitly opt-in)

`minecraft_supported_versions` reports the exact protocol versions bundled with Mineflayer. With the pinned `minecraft-data` 3.119.0 dependency, the newest listed version is Java **26.1**; the repository's Java **26.3** target is not currently supported by this bridge. `minecraft_connect` rejects an explicitly requested unsupported version, and a server version that Mineflayer cannot negotiate will fail to connect. This bridge has not been validated against a live Minecraft server in this environment.

## Arena limitation

This repository contains the MCP server source, but Arena Agent Mode cannot dynamically register a new stdio MCP server as one of its tools. This workspace also has no attached Minecraft client/server and cannot join an arbitrary game host. To use the bot in a real world, install this package in an MCP host on a machine that can reach your Minecraft server, then connect through that host. The MCP protocol and safety behavior are covered by local tests; those tests do not constitute a live in-game playtest.

import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const serverPath = resolve(import.meta.dirname, "../src/index.js");

test("stdio MCP handshake lists gameplay tools and enforces host allowlisting", { timeout: 20000 }, async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath],
    env: { ...process.env, MINECRAFT_ALLOWED_HOSTS: "localhost" }
  });
  const client = new Client({ name: "minecraft-mcp-smoke-test", version: "0.1.0" });

  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const names = tools.map(tool => tool.name).sort();
    assert.deepEqual(names, [
      "minecraft_attack_hostile",
      "minecraft_chat",
      "minecraft_connect",
      "minecraft_dig",
      "minecraft_disconnect",
      "minecraft_goto",
      "minecraft_look",
      "minecraft_move",
      "minecraft_observe",
      "minecraft_place",
      "minecraft_stop",
      "minecraft_supported_versions"
    ]);

    const denied = await client.callTool({
      name: "minecraft_connect",
      arguments: { host: "game.example", username: "EVAExplorer" }
    });
    assert.equal(denied.isError, true);
    assert.match(denied.content[0].text, /not in MINECRAFT_ALLOWED_HOSTS/);

    const unsupportedVersion = await client.callTool({
      name: "minecraft_connect",
      arguments: { host: "localhost", username: "EVAExplorer", version: "99.99" }
    });
    assert.equal(unsupportedVersion.isError, true);
    assert.match(unsupportedVersion.content[0].text, /latest bundled support is/);

    const supported = await client.callTool({ name: "minecraft_supported_versions", arguments: {} });
    const versionData = JSON.parse(supported.content[0].text);
    assert.equal(versionData.latestSupported, versionData.versions.at(-1));
    assert.ok(versionData.latestSupported);

    const disconnectedStatus = await client.callTool({ name: "minecraft_observe", arguments: {} });
    assert.equal(disconnectedStatus.isError, true);
    assert.match(disconnectedStatus.content[0].text, /No spawned Minecraft bot is connected/);
  } finally {
    await client.close();
  }
});

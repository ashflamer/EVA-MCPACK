import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_ALLOWED_HOSTS, isHostAllowed, normalizeHost, parseAllowedHosts } from "../src/host-policy.js";

test("default server allowlist is loopback-only", () => {
  const hosts = parseAllowedHosts();
  assert.deepEqual([...hosts].sort(), [...DEFAULT_ALLOWED_HOSTS].sort());
  assert.equal(isHostAllowed("localhost", hosts), true);
  assert.equal(isHostAllowed("127.0.0.1", hosts), true);
  assert.equal(isHostAllowed("game.example", hosts), false);
});

test("explicit allowlists are exact matches and normalize case", () => {
  const hosts = parseAllowedHosts("Game.Example, [::1]");
  assert.equal(isHostAllowed("game.example", hosts), true);
  assert.equal(isHostAllowed("sub.game.example", hosts), false);
  assert.equal(isHostAllowed("::1", hosts), true);
});

test("empty and malformed allowlist entries fail closed", () => {
  assert.equal(parseAllowedHosts("").size, 0);
  assert.equal(normalizeHost("https://game.example"), null);
  assert.equal(normalizeHost("*.example"), null);
  assert.equal(isHostAllowed("game.example", parseAllowedHosts("")), false);
});

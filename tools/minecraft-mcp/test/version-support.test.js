import assert from "node:assert/strict";
import test from "node:test";
import { assertSupportedJavaVersion, isSupportedJavaVersion, LATEST_SUPPORTED_JAVA_VERSION } from "../src/version-support.js";

test("bundled protocol data exposes supported Java versions", () => {
  assert.equal(typeof LATEST_SUPPORTED_JAVA_VERSION, "string");
  assert.equal(isSupportedJavaVersion(LATEST_SUPPORTED_JAVA_VERSION), true);
  assert.doesNotThrow(() => assertSupportedJavaVersion(LATEST_SUPPORTED_JAVA_VERSION));
});

test("unsupported explicit Java versions fail with the bundled maximum", () => {
  assert.throws(() => assertSupportedJavaVersion("99.99"), new RegExp(`latest bundled support is ${LATEST_SUPPORTED_JAVA_VERSION}`));
});

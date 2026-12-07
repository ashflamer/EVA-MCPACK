import minecraftData from "minecraft-data";

export const SUPPORTED_JAVA_VERSIONS = Object.freeze([...(minecraftData.supportedVersions?.pc || [])]);
export const LATEST_SUPPORTED_JAVA_VERSION = SUPPORTED_JAVA_VERSIONS.at(-1) || null;

export function isSupportedJavaVersion(version) {
  return typeof version === "string" && SUPPORTED_JAVA_VERSIONS.includes(version);
}

export function assertSupportedJavaVersion(version) {
  if (!version || isSupportedJavaVersion(version)) return;
  const latest = LATEST_SUPPORTED_JAVA_VERSION || "unknown";
  throw new Error(`Mineflayer protocol data does not include Java ${version}; latest bundled support is ${latest}.`);
}

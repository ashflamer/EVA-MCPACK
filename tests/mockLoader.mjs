// Node 22 ESM loader hook mapping @minecraft/server & @minecraft/server-ui to our faithful in-memory 26.60 test mock.
import { pathToFileURL } from "node:url";
import path from "node:path";

const MOCK_SERVER = pathToFileURL(path.resolve("tests/mockMinecraftServer.mjs")).href;
const MOCK_UI = pathToFileURL(path.resolve("tests/mockMinecraftServerUi.mjs")).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "@minecraft/server") return { url: MOCK_SERVER, shortCircuit: true };
  if (specifier === "@minecraft/server-ui") return { url: MOCK_UI, shortCircuit: true };
  return nextResolve(specifier, context);
}

/**
 * Small, shared motion helpers for giant EVA and Angel actors.
 * Prefer server-side velocity steering; only use a short, bounded teleport as a
 * compatibility fallback when the runtime does not expose Entity.applyImpulse.
 */

const MAX_HORIZONTAL_IMPULSE = 0.16;
const MAX_VERTICAL_IMPULSE = 0.08;

function finiteNumber(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function wrapDegrees(value) {
  return ((value + 180) % 360 + 360) % 360 - 180;
}

/** Turn toward a target by a bounded amount rather than snapping the rig. */
export function turnEntityToward(entity, from, target, maxTurnDegrees = 12) {
  if (!entity || typeof entity.getRotation !== "function" || typeof entity.setRotation !== "function") return false;
  const dx = finiteNumber(target?.x) - finiteNumber(from?.x);
  const dz = finiteNumber(target?.z) - finiteNumber(from?.z);
  if (!Number.isFinite(dx) || !Number.isFinite(dz) || Math.hypot(dx, dz) < 0.001) return false;

  try {
    const rotation = entity.getRotation();
    const currentPitch = finiteNumber(rotation?.x);
    const currentYaw = finiteNumber(rotation?.y);
    const targetYaw = Math.atan2(-dx, dz) * (180 / Math.PI);
    const delta = wrapDegrees(targetYaw - currentYaw);
    const turnLimit = clamp(finiteNumber(maxTurnDegrees, 12), 1, 45);
    entity.setRotation({ x: currentPitch, y: currentYaw + clamp(delta, -turnLimit, turnLimit) });
    return true;
  } catch {
    return false;
  }
}

/**
 * Drive an entity with a bounded per-tick velocity. `velocity` is in blocks per
 * tick. Clearing the previous velocity before applying the new one prevents
 * acceleration stacking and oscillation when a target changes direction.
 */
export function steerEntitySmoothly(entity, velocity, current, target, options = {}) {
  if (!entity || !velocity || !current) return { mode: "none" };

  const vx = finiteNumber(velocity.x);
  const vy = finiteNumber(velocity.y);
  const vz = finiteNumber(velocity.z);
  const horizontalSpeed = Math.hypot(vx, vz);
  const horizontalScale = horizontalSpeed > MAX_HORIZONTAL_IMPULSE
    ? MAX_HORIZONTAL_IMPULSE / horizontalSpeed
    : 1;
  const safeVelocity = {
    x: vx * horizontalScale,
    y: clamp(vy, -MAX_VERTICAL_IMPULSE, MAX_VERTICAL_IMPULSE),
    z: vz * horizontalScale
  };

  turnEntityToward(entity, current, target || current, options.maxTurnDegrees ?? 12);

  if (typeof entity.applyImpulse === "function") {
    try {
      if (typeof entity.clearVelocity === "function") entity.clearVelocity();
      entity.applyImpulse(safeVelocity);
      return { mode: "impulse", velocity: safeVelocity };
    } catch {
      // Continue to the small-step compatibility path below.
    }
  }

  // Old/limited mocks and unsupported runtimes fall back to a tiny position
  // correction, never the multi-block jumps that caused visible rubber-banding.
  const horizontalDistance = Math.hypot(safeVelocity.x, safeVelocity.z);
  if (horizontalDistance < 0.001 || typeof entity.teleport !== "function") return { mode: "none" };
  const maxStep = clamp(finiteNumber(options.fallbackStep, 0.45), 0.1, 0.75);
  const intendedDistance = horizontalDistance * clamp(finiteNumber(options.fallbackTicks, 10), 1, 20);
  const step = Math.min(maxStep, intendedDistance);
  const scale = step / horizontalDistance;
  const destination = {
    x: finiteNumber(current.x) + safeVelocity.x * scale,
    y: clamp(finiteNumber(current.y) + safeVelocity.y * scale, -58, 290),
    z: finiteNumber(current.z) + safeVelocity.z * scale
  };
  try {
    entity.teleport(destination, target ? { facingLocation: target } : undefined);
    return { mode: "bounded-step", destination };
  } catch {
    return { mode: "none" };
  }
}

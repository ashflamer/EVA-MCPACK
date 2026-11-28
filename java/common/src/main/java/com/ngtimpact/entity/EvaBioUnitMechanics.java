package com.ngtimpact.entity;

import com.ngtimpact.config.ThirdImpactConfig;
import com.ngtimpact.data.PlayerPilotData;
import net.minecraft.world.phys.AABB;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Giant Entity Multi-Part Hitbox & Identical EVA Stats Controller.
 * - All 3 EVAs (Unit 00, Unit 01, Unit 02) share IDENTICAL base stats (HP 400, Armor 20, Speed 0.42).
 * - Only Eva Unit 01's Lilith Pilot receives special perks (activates when unpowered, 4-tier battery,
 *   per-Angel emergency hospital cutscene slots).
 * - Multi-part hitboxes (feet, legs, torso, arms, head/cockpit) + extended render culling AABB prevent
 *   giant entity clipping, vanishing at screen edges, or broken melee reach.
 */
public final class EvaBioUnitMechanics {
    public static final double BASE_MAX_HEALTH = 400.0;
    public static final double BASE_ARMOR = 20.0;
    public static final double BASE_SPEED = 0.42;

    public record MultiPartBounds(Map<String, AABB> partBoxes, AABB extendedRenderCullBox) {}

    private EvaBioUnitMechanics() {}

    public static MultiPartBounds computeMultiPartHitboxes(double cx, double cy, double cz) {
        double h = ThirdImpactConfig.get().getEvaVisualHeightBlocks();
        double w = h * 0.24;

        Map<String, AABB> parts = new LinkedHashMap<>();
        parts.put("feet_left", new AABB(cx + 0.5, cy, cz - 1.8, cx + w * 0.6, cy + h * 0.08, cz + 1.8));
        parts.put("feet_right", new AABB(cx - w * 0.6, cy, cz - 1.8, cx - 0.5, cy + h * 0.08, cz + 1.8));
        parts.put("legs", new AABB(cx - w * 0.6, cy + h * 0.08, cz - 2.0, cx + w * 0.6, cy + h * 0.45, cz + 2.0));
        parts.put("torso", new AABB(cx - w * 0.85, cy + h * 0.45, cz - 2.6, cx + w * 0.85, cy + h * 0.82, cz + 2.6));
        parts.put("arm_left", new AABB(cx + w * 0.85, cy + h * 0.42, cz - 1.8, cx + w * 1.35, cy + h * 0.80, cz + 1.8));
        parts.put("arm_right", new AABB(cx - w * 1.35, cy + h * 0.42, cz - 1.8, cx - w * 0.85, cy + h * 0.80, cz + 1.8));
        parts.put("head_cockpit", new AABB(cx - 2.2, cy + h * 0.82, cz - 2.4, cx + 2.2, cy + h, cz + 2.4));

        // Inflated culling AABB prevents giant EVAs from popping out of view near frustum borders
        AABB renderBox = new AABB(cx - h, cy - 8.0, cz - h, cx + h, cy + h + 16.0, cz + h);
        return new MultiPartBounds(parts, renderBox);
    }

    /**
     * Advances internal battery by 1 second, executing Lilith's 4-tier Emergency Reserve & Unpowered Activation.
     */
    public static String tickBatterySecond(PlayerPilotData pilot) {
        if (pilot.pilotingEvaId == null || pilot.umbilicalConnected) return "UMBILICAL";
        if (pilot.batterySecondsLeft > 0) {
            pilot.batterySecondsLeft--;
            return "INTERNAL_T" + pilot.batteryTier;
        }
        if (pilot.isLilithPilot && "eva_unit_01".equals(pilot.pilotingEvaId)) {
            if (pilot.batteryTier == 1) {
                pilot.batteryTier = 2;
                pilot.batterySecondsLeft = 120;
                return "LILITH_TIER2_RESERVE";
            } else if (pilot.batteryTier == 2) {
                pilot.batteryTier = 3;
                pilot.batterySecondsLeft = 45;
                return "LILITH_TIER3_OVERDRIVE";
            } else if (pilot.batteryTier == 3) {
                pilot.batteryTier = 4;
                pilot.batterySecondsLeft = -1;
                return "LILITH_TIER4_UNPOWERED_AUTONOMOUS";
            }
            return "LILITH_TIER4_UNPOWERED_AUTONOMOUS";
        }
        pilot.pilotingEvaId = null;
        return "SHUTDOWN_EJECT";
    }
}
